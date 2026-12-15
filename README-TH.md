# Chiangmai Vinyl — โครงสร้าง HTML สำหรับ VS Code

ต้นแบบร้าน Vinyl & Tape เน้นสมาร์ทโฟน สไตล์ Glassmorphism สีดำ–ทองแดง พร้อม Sidebar ไม่มีเมนู RANDOM และไม่ต้องติดตั้งแพ็กเกจใดเพื่อเปิดหน้าเว็บ

## เริ่มใช้งาน
1. แตก ZIP แล้วเปิดโฟลเดอร์ vinyl-store ใน VS Code
2. เปิด index.html ในเบราว์เซอร์ได้ทันที หรือใช้ส่วนขยาย Live Server ใน VS Code
3. หากติดตั้ง Node.js ในเครื่องอยู่แล้ว เปิด Terminal ในโฟลเดอร์นี้แล้วพิมพ์ `npm start` จากนั้นเปิด http://localhost:3000
4. ไม่ต้องใช้ `npm install` เพราะไม่มี dependency

Node.js เป็น runtime ไม่ใช่สคริปต์ที่ใส่ CDN ลงใน HTML ได้ หากอยากใช้ Node.js ออนไลน์ ต้องนำโค้ด server ไปทำงานบนบริการ hosting ที่รองรับ Node.js แล้วให้หน้าเว็บเรียก API ตัวอย่างนี้เป็น HTML/CSS/JavaScript ปกติ ไม่จำเป็นต้องใช้ Node.js และไม่มี CDN ที่ต้องเชื่อมต่ออินเทอร์เน็ต

## โครงสร้าง
- index.html — โครงหน้า, Sidebar, Header, Footer และ dialog
- assets/css/style.css — สี, Glassmorphism, responsive, background และ font
- assets/js/data.js — ข้อมูลร้าน 12 ร้าน สินค้า 72 รายการ กิจกรรม 3 แบบ และตำแหน่งภาพ
- assets/js/app.js — เปลี่ยนหน้า, ตัวกรอง, popup, ตะกร้า, checkout, กระทู้และความคิดเห็น
- assets/images/ — ใส่รูปตามตาราง ASSETS-TH.md
- assets/fonts/ — ใส่ฟอนต์ .woff2
- assets/icons/ — ใส่ไอคอน SVG/PNG
- server.cjs — Node.js static server สำหรับพัฒนาในเครื่องเท่านั้น ไม่ใช่ backend ร้านค้า
- package.json — คำสั่ง npm start

หน้าเว็บใช้ hash routing เพื่อให้เปิดผ่าน index.html ได้โดยไม่ต้องตั้งค่าเซิร์ฟเวอร์:
`#home`, `#about`, `#stores`, `#store/1` ถึง `#store/12`, `#events`, `#board`, `#contact`
หน้าแยกเป็นฟังก์ชันใน app.js ไม่ใช่ไฟล์ HTML แยกหน้า ทุกหน้ามี Sidebar และ Header ชุดเดียวกัน

## ฟังก์ชันที่ทดลองได้
- Home: ปกโฆษณา ตามด้วยร้านแนะนำและ Events โดยใช้ข้อมูลร่วมกับหน้าหลักของแต่ละหมวด
- About: ร่างประวัติเกี่ยวกับแหล่งรวมแผ่นเสียงและเทปเก่า
- Record Store: 12 ร้าน แต่ละร้านมี 6 รายการ แบ่งเป็น Vinyl 3 และ Tape 3
- กรอง Vinyl/Tape, แนวเพลง และค้นหาอัลบั้มหรือศิลปิน
- แนวเพลง: Jazz, Rock, Pop, Soul / Funk, City Pop และเพลงไทยเก่า
- Popup รายละเอียดสินค้า, เพิ่มตะกร้า, ซื้อรายการนี้ (เพิ่มสินค้านี้และเปิดตะกร้าปัจจุบัน)
- เพิ่ม/ลด/ลบจำนวน จำกัดไม่เกินสต็อกตัวอย่าง ค่าส่งตัวอย่างร้านละ 50 บาท
- Checkout: ตรวจฟอร์มและแสดงเลขคำสั่งซื้อ DEMO ไม่มีการเรียกเก็บเงิน
- Events: กิจกรรมฟังแผ่นโปรด แลกเปลี่ยนเทป และเวิร์กช็อปดูแลแผ่นเสียง
- Dashboard: ตั้งกระทู้และตอบความคิดเห็น เก็บเฉพาะเบราว์เซอร์เดียว
- Contact Us: ที่อยู่สมมติและแบบฟอร์มทดลอง ไม่มีการส่งข้อความจริง
- รองรับคีย์บอร์ด, ปุ่มปิด dialog, Escape, focus เมนูมือถือ และลด motion ตามการตั้งค่าระบบ

## เปลี่ยนเนื้อหา
แก้ชื่อร้านในอาร์เรย์ names และรายละเอียดใน stores ที่ data.js ข้อมูลสินค้าในเวอร์ชันนี้สร้างจากสูตรเพื่อให้ทดสอบทั้ง 12 ร้านได้ ถ้าต้องการสินค้าจริงให้เปลี่ยน products เป็นอาร์เรย์ object โดยรักษาคีย์ id, storeId, title, artist, genre, format, year, condition, price, stock, image, note

id สินค้าต้องไม่ซ้ำ และ storeId ต้องตรงกับ id ของร้าน รูปแบบ format ใช้ Vinyl หรือ Tape ส่วน price เป็นตัวเลขหน่วยบาท และ stock เป็นจำนวนเต็ม

ชื่อแบรนด์แก้ใน index.html และ app.js ประวัติแก้ในฟังก์ชัน about() ที่อยู่แก้ใน contact() กิจกรรมแก้ events ใน data.js

สภาพตัวอย่าง: EX = Excellent, VG+ = Very Good Plus ควรอธิบายและระบุสภาพปก/สื่อแยกกันเมื่อใช้ขายจริง

## สิ่งที่ยังต้องทำก่อนใช้ขายจริง
ต้นแบบนี้ไม่ได้มีระบบซื้อขายจริงบนเซิร์ฟเวอร์: ไม่มีบัญชีผู้ใช้ ฐานข้อมูล การสำรองสต็อก การชำระเงิน การส่งอีเมล หรือระบบกลั่นกรองชุมชน ข้อมูลร้าน สินค้า ศิลปิน ราคา กิจกรรม และที่อยู่ทั้งหมดเป็นตัวอย่าง

ลำดับพัฒนาต่อ:
1. สร้าง Node.js API และฐานข้อมูลสำหรับ stores, products, inventory, orders, order_items, users, posts, comments
2. ให้เซิร์ฟเวอร์คำนวณราคากับค่าส่งใหม่จากฐานข้อมูล และจอง/ลดสต็อกใน transaction ห้ามเชื่อราคาหรือสต็อกที่ส่งจากเบราว์เซอร์
3. เชื่อม payment gateway ผ่าน backend เก็บ secret keys ฝั่ง server เท่านั้น ใช้ hosted checkout และตรวจลายเซ็น webhook พร้อมป้องกันรายการซ้ำก่อนยืนยันว่าชำระแล้ว
4. สร้างสถานะ pending / paid / cancelled / refunded และระบบติดตามจัดส่ง
5. เพิ่ม login, การกำหนดสิทธิ์, validation, rate limit, การรายงาน/ดูแลกระทู้ และการปกป้องข้อมูลลูกค้า
6. เปลี่ยน contact form เป็น endpoint ส่งอีเมล พร้อมป้องกันสแปม
7. นำ frontend ขึ้น static hosting และ backend ขึ้นบริการที่รองรับ Node.js พร้อม HTTPS และกำหนด API URL

## ข้อมูลในเบราว์เซอร์
ใช้ localStorage คีย์ cv-cart และ cv-posts สามารถล้างผ่าน Developer Tools > Application > Local Storage หรือคำสั่ง `localStorage.removeItem('cv-cart')` และ `localStorage.removeItem('cv-posts')` แล้วรีเฟรช

ไม่บันทึกชื่อ ที่อยู่ เบอร์โทร หรือข้อมูลบัตรใน checkout การเปิดแบบ file:// อาจมีพฤติกรรม localStorage แตกต่างกันตามเบราว์เซอร์ หากต้องการทดสอบการบันทึกสม่ำเสมอให้ใช้ Live Server หรือ npm start

ภาพยังไม่ได้ใส่ตามที่ขอ: ถ้าไม่พบไฟล์ภาพ ระบบแสดงพื้นสีและตัวอักษรแทน ภาพพื้นหลังและปกโฆษณามี gradient สำรอง เมื่อใส่ไฟล์ถูกชื่อจะเปลี่ยนเป็นรูปทันที
