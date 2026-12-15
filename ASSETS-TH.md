# ใส่ Image / Font / Icon ภายหลัง

ทุก path อ้างอิงภายในโครงการ ไม่ดึงรูปหรือฟอนต์จากเว็บภายนอก ใช้ชื่ออังกฤษตัวเล็กและหลีกเลี่ยงเว้นวรรค

| ใช้ที่ไหน | ชื่อไฟล์ / ตำแหน่ง | จำนวน | ขนาดแนะนำ |
|---|---|---:|---|
| พื้นหลังทั้งเว็บ | assets/images/background.jpg | 1 | 1920 × 2560 px |
| ปกโฆษณา Home | assets/images/hero.jpg | 1 | 1800 × 1000 px |
| ร้าน 12 ร้าน | assets/images/stores/store-01.jpg ถึง store-12.jpg | 12 | 1000 × 750 px |
| ปกสินค้า | assets/images/products/s01-p01.jpg ถึง s12-p06.jpg | 72 | 800 × 800 px |
| กิจกรรม | assets/images/events/event-01.jpg ถึง event-03.jpg | 3 | 1200 × 700 px |
| ฟอนต์หลัก | assets/fonts/BrandSans.woff2 | 1+ | .woff2 รองรับภาษาไทย |
| โลโก้ (ถ้ามี) | assets/images/logo.png | 1 | 512 × 512 px พื้นโปร่งใส |
| ไอคอน (ถ้ามี) | assets/icons/menu.svg, cart.svg, close.svg ฯลฯ | ตามต้องการ | SVG viewBox 24 × 24 หรือ PNG 96 × 96 |

ภาพหลักรวม 89 ภาพ ไม่รวมโลโก้และไอคอน: 1 background + 1 hero + 12 stores + 72 products + 3 events สามารถลดจำนวนสินค้าได้โดยแก้ data.js ไม่มีข้อบังคับว่าต้องมีครบ 72 รายการ

เลขชื่อสินค้า: s01 = ร้านที่ 1, p01 = สินค้าลำดับที่ 1 เช่น ร้าน 3 สินค้า 2 คือ s03-p02.jpg ชื่อภาพนี้ไม่ใช่ id สินค้าในระบบ (id ใช้ s3-p2)

## ภาพ
วางไฟล์ตามตารางได้เลย รูปสินค้า ร้าน และกิจกรรมใช้ object-fit: cover อาจถูกตัดขอบ ควรวางเนื้อหาสำคัญบริเวณกลางภาพ ปกโฆษณามีข้อความ HTML ทับทางซ้าย บนมือถือมีพื้นที่ข้อความมาก ควรใช้ภาพที่ไม่มีตัวหนังสือซ้ำ และปรับ background-position ใน .hero ของ style.css ได้

หากเปลี่ยนนามสกุลเป็น .webp หรือ .png ให้แก้ path ใน data.js ส่วน hero/background แก้ใน style.css

## ฟอนต์
1. วาง BrandSans.woff2 ใน assets/fonts/
2. เปิด assets/css/style.css แล้วนำเครื่องหมาย comment รอบ @font-face ออก
3. ชื่อ font-family คือ BrandSans ซึ่งตั้งไว้เป็นลำดับแรกแล้ว
4. หากมีหลาย weight ให้เพิ่ม @font-face แยกตามไฟล์และ font-weight
5. ใช้ฟอนต์ที่คุณมีสิทธิ์ใช้บนเว็บไซต์

## โลโก้
ใน index.html หา `<span class="brand-mark">` แล้วแทนทั้ง span ด้วย `<img src="assets/images/logo.png" width="45" height="45" alt="Chiangmai Vinyl">` ปัจจุบันใช้ตัวอักษร CV เป็นโลโก้ชั่วคราว

## ไอคอน
ปัจจุบันใช้ข้อความและสัญลักษณ์พื้นฐานโดยไม่พึ่งไลบรารี สามารถแทน ☰ และ ✕ ภายใน button ใน index.html / app.js ด้วย `<img src="assets/icons/menu.svg" width="24" height="24" alt="">` และคง aria-label ของปุ่มเดิมไว้

อย่าเปลี่ยน id หรือ data-* ของปุ่ม เพราะ JavaScript ใช้เชื่อมการทำงาน หากเปลี่ยนไอคอนใน dialog ต้องแก้ฟังก์ชัน header() ใน app.js
