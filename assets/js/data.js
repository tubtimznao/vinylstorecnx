/* Catalog data. Store names come from stores/1.png–12.png.
   Product images: 6 per store, store 1 = 1–6 … store 12 = 67–72.
   Album titles, artists, prices and formats are still sample data.

   TASTE VECTORS (used for the "pick your favourite songs" recommender)
   Every song, store and product lives in the same 8-dimensional space:
   [Jazz, Rock, Pop, Soul/Funk/Reggae, Disco/Dance, Hip-hop, Electronic/Synth, Thai classics]
   The home page averages the songs a visitor picks into one vector u and ranks stores and
   records by cosine similarity  cos(u,v) = (u·v) / (|u||v|).
   Admin can edit every vector in Admin › Taste. */
window.CATALOG = (() => {
 const dims = ['Jazz','Rock','Pop','Soul / Funk','Disco / Dance','Hip-hop','Electronic / Synth','Thai classics'];
 const genres = ['Jazz','Rock','Pop','Soul / Funk','City Pop','Thai Classics'];
 const titles = ['Midnight in the City','Golden Sunday','Letters from Yesterday','Northern Soul Sessions','Neon Memories','Chiang Mai Yesterday'];
 const artists = ['The Evening Quartet','Sunday People','The Paper Hearts','Northside Collective','Harbor Lights','Wan Wan Band'];
 const storeProfiles = [
  {name:'Deaf Shop',area:'Chiang Mai Gate',tag:'Synth Wave / Reggae',vec:[0,.1,.3,.6,.3,0,1,0],
   description:'Deaf Shop is a tiny record store inside a reggae-style bar. It sells only second-hand vinyl and opens at night. A resident DJ plays from 9 pm until closing, spinning a niche mix of synth wave, synth pop, reggae and funk that is especially popular with travellers.'},
  {name:'Next Studio Vinyl Record Store',area:'Fa Ham',tag:'Vinyl / HiFi',vec:[.6,.5,.5,.4,.3,.1,.2,.2],
   description:'Next Studio Vinyl Record Store has been open for more than five years. Owner Kaew loves collecting records and runs the Next Studio recording studio, so the shop lives right inside it. It sells both records and turntables to Thai and international customers.'},
  {name:'Franc Haus',area:'Nimman',tag:'Pop / Rock',vec:[0,.9,1,.1,.1,.1,.1,0],
   description:'Franc Haus sits on the second floor above Potto Shabu on Sirimangkalajarn Road in the Nimmanhaemin area. It is a small, records-only shop (no café) focused on brand-new pressings of 90s–Y2K international pop and rock, with a few Thai artists. Owner Franc is a DJ who wanted a little shop at home where record lovers can browse and listen.'},
  {name:'Noom Tao Fire',area:'Chang Moi',tag:'Disco / Hip-hop',vec:[.1,.1,.3,.6,1,.8,.2,0],
   description:'Noom Tao Fire ("the fire-footed guy") is run by Burin and Noom. The small shop specialises in disco and hip-hop by both famous and underground international artists, new and used. Its signature is a 100-baht mystery record — a lucky dip of song and artist — while regular records start around 500–1,000 baht.'},
  {name:'Thirty Records',area:'Airport Junction',tag:'Vinyl / Matcha',vec:[.5,.2,.7,.5,.6,0,.3,0],
   description:'Thirty Records is inspired by vintage Japanese interiors. Owner Mu Munee Meeboon named it after the roughly 30 cm diameter of an LP. She used to run a Japanese restaurant where she played records, kept collecting, and finally turned the ground floor of her home into a record shop and café with just 2–3 tables and a matcha bar.'},
  {name:'PTN HIFI',area:'Chang Phueak',tag:'Jazz / Disco',vec:[1,.1,.1,.6,.7,0,0,0],
   description:'PTN HiFi is named after owner Korn Praetanom\'s family name, plus the HiFi turntables he loves. The shop focuses on jazz and disco from the 50s–70s, mostly long-loved second-hand pressings. It is a small space next to the family hardware business, selling vintage records and turntables — not a café, so seating is limited.'},
  {name:'Anglo Siam Chiangmai',area:'Loi Kroh',tag:'Luk Thung / Luk Krung',vec:[.1,0,.1,.1,0,0,0,1],
   description:'Anglo Siam Records is a small shop on Loi Kroh Road specialising in classic Thai records — luk thung, luk krung, traditional Thai music and mor lam from the 50s–90s. Many customers are middle-aged Thais buying gifts for elders, plus Baby Boomers and Gen X buying for themselves. There is a place to sit and browse, but it is not a café.'},
  {name:'Thipanet Enterprise',area:'Thipanet Road',tag:'Thai Pop / Luk Thung',vec:[0,.4,.6,0,0,0,0,.9],
   description:'Thipanet Enterprise has sold records, cassettes and CDs in Chiang Mai for more than 45 years — it was registered on 16 October 1975 and is run by Hia Songsan Bowornpatnon. Locals have known it for decades. Today it focuses on classic Thai music, pop and luk thung; rare albums by artists such as Bodyslam, Big Ass and Yokee Playboy may take some digging.'},
  {name:'Gloot',area:'Chang Khlan',tag:'Pop / Hip-hop',vec:[0,.1,1,.2,.1,.9,.2,0],
   description:'Gloot is a new, quiet and private-feeling shop that welcomes everyone. It sells records and turntables and has a place to hang out (not a café). Most stock is brand-new pop and hip-hop — Taylor Swift, Eminem, Jennie — focusing on big releases from the last 4–5 years.'},
  {name:'Wualai Sidewalk',area:'Wualai Road',tag:'Rock / Alternative',vec:[.1,1,.5,.1,0,0,.1,.4],
   description:'Wualai Sidewalk was founded by Ong, a collector of music from the 60s–70s to today, mostly rock and alternative. The shop carries vinyl, cassettes and CDs — international and classic Thai artists, including Kamikaze-label pop and Y2K teen idols. A trading-only shop and a go-to archive of rare albums for Thai and foreign collectors.'},
  {name:'Vinyl Records Turtle',area:'Pa Tan',tag:'Thai Rock / Alternative',vec:[0,1,.2,0,0,0,0,.5],
   description:'Vinyl Records Turtle is run by Chaiyaporn, who grew up on rock and alternative on cassette and vinyl. When those formats faded he collected donated tapes from friends and opened a shop in his own style: mostly Thai artists and 90s rock such as Silly Fools and Asanee–Wasan, plus bands like Metallica. The twist: a café with turtles, snakes, lizards and other reptiles.'},
  {name:'Rabbit Bar 8',area:'Nimman',tag:'Vinyl / Tape / Bar',vec:[.1,.5,.6,.3,.5,.2,.6,0],
   description:'By day Rabbit Bar 8 sells records and little things — clothes, key rings and handmade hats. In the evening the upstairs becomes a laid-back bar with DJs from 9 pm. Most records are by new bands, plus international cassettes, both new and used, from a few hundred to a few thousand baht.'}
 ];
 const stores = storeProfiles.map((s,i)=>({...s,id:i+1,image:`assets/images/stores/${i+1}.png`}));
 const products = stores.flatMap(s=>genres.map((genre,i)=>({id:`s${s.id}-p${i+1}`,storeId:s.id,title:titles[i],artist:artists[i],genre,format:(i+s.id)%2?'Vinyl':'Tape',year:1978+i*3,price:((i+s.id)%2?650:250)+i*120,stock:2+(i%3),image:`assets/images/products/${(s.id-1)*6+i+1}.png`,audio:'',note:(i+s.id)%2?'Give yourself time to listen one side at a time — the charm of vinyl and its sleeve art. Keep it in your collection or spin it on a slow afternoon.':'Relive the cassette era: a compact format with an A side and a B side, perfect for collecting and playing on a tape deck.'})));
 const events=[
  {id:1,title:'Chiangmai Vinyl Weekend 2026',type:'VINYL WEEKEND',when:'25 – 26 Apr 2026',text:'Make Chiang Mai\'s summer more stylish than ever. A kingdom of records and cool lifestyle finds no music lover should miss — listen, taste and shop all in one place, with crates of vinyl to dig through.',place:'4th floor, Central Chiangmai Airport',fee:'',image:'assets/images/events/event 1.png'},
  {id:2,title:'Chiangmai Record Store Day',type:'RECORD STORE DAY',when:'Date to be announced',text:'Celebrate record culture the music-lover way in a classic atmosphere packed with highlights: Chiang Mai\'s best record shops, live DJ sets for true crate-diggers, a radio corner, workshops and talks, and the return of the classics on vintage players.',place:'Chiang Mai',fee:'',image:'assets/images/events/event 2.png'},
  {id:3,title:'Chiangmai Vinyl Secondhand',type:'SECONDHAND VINYL',when:'Date to be announced',text:'A second-hand record market where many shops release records at friendly prices. Browse at your own pace and test the sound before you buy, at the Ratchawong warehouse.',place:'Ratchawong Warehouse',fee:'',image:'assets/images/events/event 3.png'}
 ];
 /* Song posters for the taste quiz (admin can replace images, add/remove songs and edit vectors). */
 const songs=[
  {id:'take-five',title:'Take Five',artist:'Dave Brubeck',image:'assets/images/products/31.png',vec:[1,0,0,.2,0,0,0,0]},
  {id:'so-what',title:'So What',artist:'Miles Davis',image:'assets/images/products/1.png',vec:[1,0,0,.1,0,0,0,0]},
  {id:'teen-spirit',title:'Smells Like Teen Spirit',artist:'Nirvana',image:'assets/images/products/56.png',vec:[0,1,.2,0,0,0,0,0]},
  {id:'wonderwall',title:'Wonderwall',artist:'Oasis',image:'assets/images/products/14.png',vec:[0,.8,.6,0,0,0,0,0]},
  {id:'shake-it-off',title:'Shake It Off',artist:'Taylor Swift',image:'assets/images/products/51.png',vec:[0,.1,1,0,.3,0,.1,0]},
  {id:'september',title:'September',artist:'Earth, Wind & Fire',image:'assets/images/products/22.png',vec:[.1,0,.3,1,.8,0,0,0]},
  {id:'stayin-alive',title:'Stayin\' Alive',artist:'Bee Gees',image:'assets/images/products/34.png',vec:[0,0,.4,.5,1,0,.1,0]},
  {id:'lose-yourself',title:'Lose Yourself',artist:'Eminem',image:'assets/images/products/52.png',vec:[0,.2,.2,.1,0,1,0,0]},
  {id:'take-on-me',title:'Take On Me',artist:'a-ha',image:'assets/images/products/5.png',vec:[0,.2,.6,0,.3,0,1,0]},
  {id:'plastic-love',title:'Plastic Love',artist:'Mariya Takeuchi',image:'assets/images/products/29.png',vec:[.2,0,.7,.6,.7,0,.3,0]},
  {id:'is-this-love',title:'Is This Love',artist:'Bob Marley',image:'assets/images/products/4.png',vec:[0,.1,.3,.8,.2,0,.3,0]},
  {id:'blue-monday',title:'Blue Monday',artist:'New Order',image:'assets/images/products/70.png',vec:[0,.2,.3,0,.6,0,1,0]},
  {id:'mon-rak',title:'Mon Rak Luk Thung',artist:'Classic Thai soundtrack',image:'assets/images/products/42.png',vec:[0,0,.1,0,0,0,0,1]},
  {id:'ngao',title:'Ngao',artist:'Silly Fools',image:'assets/images/products/64.png',vec:[0,1,.2,0,0,0,0,.6]}
 ];
 return {stores,products,genres,events,songs,dims};
})();
