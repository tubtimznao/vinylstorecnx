-- Chiangmai Vinyl — database schema
-- Everything the static site stores lives here. Row Level Security protects every table:
-- visitors may read and post to the community and send submissions; only admins edit the site.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- admins
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

create or replace function public.admin_exists() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins)
$$;

-- The first signed-in user to call this becomes the (only) admin. Later callers just get their status.
create or replace function public.claim_admin() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.admins) then
    insert into public.admins(user_id) values (auth.uid());
  end if;
  return exists (select 1 from public.admins where user_id = auth.uid());
end $$;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------- site config (admin edits)
create table if not exists public.site_config (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.site_config enable row level security;
insert into public.site_config(id) values (1) on conflict do nothing;

drop policy if exists "config readable" on public.site_config;
create policy "config readable" on public.site_config for select using (true);
drop policy if exists "config admin insert" on public.site_config;
create policy "config admin insert" on public.site_config for insert to authenticated with check (public.is_admin());
drop policy if exists "config admin update" on public.site_config;
create policy "config admin update" on public.site_config for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- community
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  category text not null default 'Talk' check (char_length(category) <= 40),
  title text not null check (char_length(title) between 1 and 140),
  body text not null default '' check (char_length(body) <= 4000),
  images text[] not null default '{}' check (cardinality(images) <= 3),
  like_count int not null default 0,
  comment_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts(created_at desc);
alter table public.posts enable row level security;

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  body text not null check (char_length(body) between 1 and 1000),
  like_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments(post_id, created_at);
alter table public.comments enable row level security;

create table if not exists public.likes (
  target_type text not null check (target_type in ('post','comment')),
  target_id uuid not null,
  device text not null check (char_length(device) between 8 and 64),
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, device)
);
alter table public.likes enable row level security;  -- no policies: only reachable through toggle_like()

drop policy if exists "posts readable" on public.posts;
create policy "posts readable" on public.posts for select using (true);
drop policy if exists "posts insert" on public.posts;
create policy "posts insert" on public.posts for insert with check (like_count = 0 and comment_count = 0);
drop policy if exists "posts admin delete" on public.posts;
create policy "posts admin delete" on public.posts for delete to authenticated using (public.is_admin());

drop policy if exists "comments readable" on public.comments;
create policy "comments readable" on public.comments for select using (true);
drop policy if exists "comments insert" on public.comments;
create policy "comments insert" on public.comments for insert with check (like_count = 0);
drop policy if exists "comments admin delete" on public.comments;
create policy "comments admin delete" on public.comments for delete to authenticated using (public.is_admin());

create or replace function public.bump_comment_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update public.posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;
drop trigger if exists comments_count on public.comments;
create trigger comments_count after insert or delete on public.comments
  for each row execute function public.bump_comment_count();

-- A reply must belong to the same post as its parent.
create or replace function public.check_reply_parent() returns trigger
language plpgsql as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.comments c where c.id = new.parent_id and c.post_id = new.post_id) then
    raise exception 'Reply parent must be on the same post';
  end if;
  return new;
end $$;
drop trigger if exists comments_parent on public.comments;
create trigger comments_parent before insert on public.comments
  for each row execute function public.check_reply_parent();

-- Like / unlike a post or comment from one device. Returns the new state and count.
create or replace function public.toggle_like(p_type text, p_id uuid, p_device text) returns json
language plpgsql security definer set search_path = public as $$
declare liked boolean; n int;
begin
  if p_type not in ('post','comment') then raise exception 'bad type'; end if;
  if char_length(coalesce(p_device,'')) not between 8 and 64 then raise exception 'bad device'; end if;
  delete from public.likes where target_type = p_type and target_id = p_id and device = p_device;
  if found then liked := false;
  else
    insert into public.likes(target_type, target_id, device) values (p_type, p_id, p_device);
    liked := true;
  end if;
  select count(*) into n from public.likes where target_type = p_type and target_id = p_id;
  if p_type = 'post' then update public.posts set like_count = n where id = p_id;
  else update public.comments set like_count = n where id = p_id; end if;
  return json_build_object('liked', liked, 'count', n);
end $$;

-- Which of these targets has this device liked (to paint hearts on load)?
create or replace function public.my_likes(p_device text, p_ids uuid[]) returns setof uuid
language sql stable security definer set search_path = public as $$
  select target_id from public.likes where device = p_device and target_id = any(p_ids)
$$;

-- ---------------------------------------------------------------- "Create your own" submissions
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('store','event')),
  payload jsonb not null check (pg_column_size(payload) < 200000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.submissions enable row level security;
drop policy if exists "submissions insert" on public.submissions;
create policy "submissions insert" on public.submissions for insert with check (status = 'pending');
drop policy if exists "submissions admin read" on public.submissions;
create policy "submissions admin read" on public.submissions for select to authenticated using (public.is_admin());
drop policy if exists "submissions admin update" on public.submissions;
create policy "submissions admin update" on public.submissions for update to authenticated using (public.is_admin());
drop policy if exists "submissions admin delete" on public.submissions;
create policy "submissions admin delete" on public.submissions for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- storage buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 15728640, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml','audio/mpeg','audio/mp3','audio/wav','audio/x-wav','audio/ogg','audio/mp4','audio/aac','audio/x-m4a','audio/webm']),
  ('community', 'community', true, 3145728, array['image/png','image/jpeg','image/webp','image/gif']),
  ('submissions', 'submissions', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media admin write" on storage.objects;
create policy "media admin write" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin update" on storage.objects;
create policy "media admin update" on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "community upload" on storage.objects;
create policy "community upload" on storage.objects for insert with check (bucket_id = 'community');
drop policy if exists "submissions upload" on storage.objects;
create policy "submissions upload" on storage.objects for insert with check (bucket_id = 'submissions');

-- ---------------------------------------------------------------- starter community threads
insert into public.posts (name, category, title, body)
select * from (values
  ('Community member','Talk','Which record shops in Chiang Mai turn into a bar at night so I can chill?',''),
  ('Community member','Talk','Looking for Silly Fools on vinyl — any shops with fair prices?',''),
  ('Community member','Talk','Anyone selling a second-hand Taylor Swift record? Happy to pay a fair price.','')
) v(name, category, title, body)
where not exists (select 1 from public.posts);

insert into public.comments (post_id, name, body)
select p.id, 'Friend from the community', r.body
from public.posts p
join (values
  ('Which record shops in Chiang Mai turn into a bar at night so I can chill?','Deaf Shop! It''s right around the Chiang Mai Gate area.'),
  ('Looking for Silly Fools on vinyl — any shops with fair prices?','Try Wualai Sidewalk on Wualai Road — lots of rare records there.'),
  ('Anyone selling a second-hand Taylor Swift record? Happy to pay a fair price.','I have one! Message me on LINE @line1234')
) r(title, body) on r.title = p.title
where not exists (select 1 from public.comments);

-- ---------------------------------------------------------------- grants (RLS policies above still decide every row)
grant usage on schema public to anon, authenticated;
grant select on public.site_config, public.posts, public.comments to anon, authenticated;
grant insert on public.posts, public.comments, public.submissions to anon, authenticated;
grant update on public.site_config, public.submissions to authenticated;
grant insert on public.site_config to authenticated;
grant select on public.submissions, public.admins to authenticated;
grant delete on public.posts, public.comments, public.submissions to authenticated;
grant execute on function public.toggle_like(text, uuid, text), public.my_likes(text, uuid[]), public.admin_exists() to anon, authenticated;
grant execute on function public.claim_admin(), public.is_admin() to authenticated;
revoke execute on function public.claim_admin() from anon;
