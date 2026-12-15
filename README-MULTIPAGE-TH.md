# Chiangmai Vinyl — แยกตามเมนู

- index.html: Home
- about.html: About
- stores.html: รวมร้าน
- store.html?id=1 ถึง 12: หน้าร้าน
- events.html: Events
- dashboard.html: ชุมชนและเปิดกระทู้ใหม่
- contact.html: Contact

แก้เนื้อหาแต่ละหน้าที่ HTML ของหน้านั้น ข้อมูลร้าน สินค้า และกิจกรรมใช้ร่วมกันจาก assets/js/data.js ส่วนรายการเหล่านี้ใน HTML จะได้รับการอัปเดตจากข้อมูลเมื่อเปิดหน้า

CSS ใช้ assets/css/style.css และ layout.css ร่วมกัน JavaScript ใช้ data.js, app.js และ ui.js ร่วมกัน

เปิดโฟลเดอร์ใน VS Code แล้วใช้ Live Server หรือรัน node server.cjs และเปิด http://localhost:3000 เพื่อให้ตะกร้าและกระทู้ใช้ localStorage ร่วมกันบน origin เดียว หลีกเลี่ยงเปิดด้วย file:// เพราะพฤติกรรมการแชร์ localStorage แตกต่างกันตามเบราว์เซอร์

Netlify: อัปโหลดเนื้อหาทั้งโฟลเดอร์ให้ index.html อยู่ที่รากของเว็บไซต์ รูปภาพอยู่ตำแหน่งเดิมทั้งหมด
