# ห้องร้องเพลง

เว็บคาราโอเกะส่วนตัว เล่นจาก YouTube หรือไฟล์ในเครื่อง มีคิวเพลง ไมค์พร้อมเอคโค่ และเนื้อเพลงไล่สี

## เริ่มใช้งาน

ต้องมี Node.js 22 ขึ้นไป

```bash
npm install
npm run dev
```

เปิด http://localhost:3000

## แหล่งเพลง

| แบบ | ต้องเตรียม | เปลี่ยนคีย์ / ลดเสียงร้อง |
| --- | --- | --- |
| วางลิงก์ YouTube | ไม่ต้องเตรียมอะไร | ไม่ได้ |
| ค้นหา YouTube ในหน้าเว็บ | YouTube API key | ไม่ได้ |
| ไฟล์ MP3, MP4 ฯลฯ ในเครื่อง | ไฟล์เพลง และ `.lrc` ถ้าต้องการเนื้อเพลง | ได้ |

- YouTube เล่นผ่านตัวเล่นทางการ เบราว์เซอร์ไม่ให้เว็บเข้าถึงเสียงข้างใน จึงปรับคีย์ไม่ได้ และบางคลิปเจ้าของไม่อนุญาตให้เล่นนอก YouTube
- ไฟล์ในเครื่องเก็บใน IndexedDB ของเบราว์เซอร์นั้น ไม่ได้อัปโหลดขึ้นเซิร์ฟเวอร์ จึงไม่ข้ามไปเครื่องอื่น
- เลือกไฟล์เพลงกับ `.lrc` ชื่อเดียวกันพร้อมกัน เช่น `เพลง.mp3` กับ `เพลง.lrc`
- การลดเสียงร้องได้ผลกับเพลงสเตอริโอที่เสียงร้องอยู่ตรงกลาง

## YouTube API key

1. สร้างโปรเจกต์ที่ [Google Cloud Console](https://console.cloud.google.com/)
2. เปิดใช้ **YouTube Data API v3**
3. สร้าง API key ที่หน้า Credentials แล้วจำกัดให้ใช้ได้เฉพาะ YouTube Data API v3
4. คัดลอก `.env.example` เป็น `.env.local` ใส่คีย์ แล้วเปิด `npm run dev` ใหม่

คีย์อยู่ฝั่งเซิร์ฟเวอร์เท่านั้น โควตาเริ่มต้นค้นหาได้ราว 100 ครั้งต่อวัน คำค้นซ้ำใช้ผลที่จำไว้ 6 ชั่วโมง ใครที่เปิดเว็บได้ก็ใช้โควตานี้ร่วมกัน

## ขึ้น Git และ Vercel

สร้าง repository เปล่าบน GitHub แล้วรัน

```bash
git add .
git commit -m "Karaoke app"
git remote add origin https://github.com/USERNAME/karaoke.git
git push -u origin main
```

จากนั้นที่ [vercel.com/new](https://vercel.com/new) เลือก repository นี้ เพิ่ม Environment Variable ชื่อ `YOUTUBE_API_KEY` แล้วกด Deploy ไม่ต้องแก้ค่าอื่น

## คำสั่งตรวจ

```bash
npm test
npm run typecheck
npm run build
```
