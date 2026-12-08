# ☁️ คู่มือการตั้งค่า Firebase Cloud Firestore สำหรับ PC Builder Academy LMS

เอกสารนี้แนะนำวิธีเชื่อมต่อฐานข้อมูลกลาง **Firebase Cloud Firestore (ฟรี Spark Plan)** เพื่อให้นักศึกษาทุกคนในห้องปฏิบัติการสามารถส่งควิซ ส่งใบงาน และอัปเดตตารางอันดับห้องเรียน (Live Leaderboard) แบบเรียลไทม์ข้ามเครื่องได้ทันที

> 💡 **หมายเหตุ:** หากยังไม่เชื่อมต่อ Firebase ระบบยังคงใช้งานได้ครบทุกฟีเจอร์ผ่าน **Local Classroom DB** (เก็บในเบราว์เซอร์ของแต่ละเครื่อง) และใน **โหมดเดโม่ (Demo Mode)** ระบบจะไม่บันทึกข้อมูลลงทั้ง `localStorage` และ Firestore โดยเด็ดขาด

---

## ขั้นตอนที่ 1: สร้างโปรเจกต์ Firebase และลงทะเบียน Web App

1. เข้าไปที่ [Firebase Console](https://console.firebase.google.com/) และลงชื่อเข้าใช้ด้วยบัญชี Google
2. กด **Add project (เพิ่มโปรเจกต์)** ตั้งชื่อ เช่น `pc-builder-academy` (สามารถปิด Google Analytics เพื่อความรวดเร็วได้) แล้วกด **Create project**
3. เมื่อเข้าสู่หน้า Dashboard ของโปรเจกต์ ให้คลิกไอคอน **Web (`</>`)** เพื่อลงทะเบียนแอปเว็บ
4. ตั้งชื่อ App Nickname เช่น `PC Academy Web` แล้วกด **Register app**
5. ระบบจะแสดงโค้ด `firebaseConfig` ที่มีคีย์ครบ 6 ค่า ได้แก่:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`
   ให้คัดลอกส่วนนี้เก็บไว้

---

## ขั้นตอนที่ 2: เปิดใช้งาน Cloud Firestore Database

1. ที่เมนูด้านซ้าย เลือก **Build → Firestore Database**
2. กด **Create database**
3. เลือก Location ที่ใกล้ประเทศไทย เช่น `asia-southeast1 (Singapore)` แล้วกด **Next**
4. เลือก **Start in production mode** (หรือ Test mode) แล้วกด **Create**

---

## ขั้นตอนที่ 3: ตั้งค่า Security Rules (`firestore.rules`)

1. ในหน้า **Firestore Database** ให้คลิกแท็บ **Rules** ด้านบน
2. เปิดไฟล์ [`firestore.rules`](firestore.rules) ในโฟลเดอร์โปรเจกต์นี้ แล้วคัดลอกเนื้อหาทั้งหมดไปวางแทนที่กฎเดิมใน Firebase Console
3. กดปุ่ม **Publish** เพื่อเปิดใช้งานกฎความปลอดภัย

<details>
<summary>ดูตัวอย่างกฎพื้นฐานใน <code>firestore.rules</code></summary>

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // ข้อมูลนักศึกษาและผลคะแนน (students/{studentId})
    match /students/{studentId} {
      allow read: if true;
      allow create, update: if request.resource.data.studentId == studentId
                            && request.resource.data.fullName is string
                            && request.resource.data.pin is string;
      allow delete: if true;
    }

    // การตั้งค่าห้องเรียน บทเรียน และคลังข้อสอบ (academy_meta/config)
    match /academy_meta/{docId} {
      allow read, write: if docId == 'config';
    }
  }
}
```

</details>

---

## ขั้นตอนที่ 4: นำค่า `firebaseConfig` ไปเชื่อมต่อ (เลือกได้ 2 วิธี)

### วิธีที่ A: ใส่ในไฟล์ `js/firebase-config.js` (แนะนำสำหรับใช้งานทั้งห้องเรียน)
เหมาะสำหรับครูที่อัปโหลดเว็บขึ้น GitHub Pages / Hosting หรือแชร์โฟลเดอร์ให้นักศึกษาทั้งห้องเปิดพร้อมกัน เพราะนักศึกษาทุกคนจะเชื่อมต่อ Cloud อัตโนมัติทันทีโดยไม่ต้องตั้งค่าเอง

1. เปิดไฟล์ `js/firebase-config.js`
2. นำค่า `firebaseConfig` มาวางแทนค่า `null`:

```javascript
window.ACADEMY_FIREBASE_CONFIG = {
  apiKey: "AIzaSy...",
  authDomain: "your-project-id.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef123456"
};
```

3. บันทึกไฟล์แล้วรีเฟรชหน้าเว็บ ระบบจะเชื่อมต่อและเปิด Real-time Sync ให้อัตโนมัติ

### วิธีที่ B: ตั้งค่าผ่านหน้าเว็บใน "โหมดครู → แท็บ 5: Firebase"
เหมาะสำหรับทดสอบการเชื่อมต่อ หรือใช้งานเฉพาะเครื่องครู/เครื่องในห้องแล็บ

1. เข้าสู่ระบบ **🛠️ โหมดครู** (รหัสผ่านเริ่มต้น: `Watzero1234`)
2. คลิกแท็บ **☁️ Firebase**
3. วางโค้ด `firebaseConfig` (รองรับทั้งรูปแบบ JSON และโค้ด JavaScript `const firebaseConfig = { ... };` จาก Firebase Console)
4. กด **🧪 ทดสอบการเชื่อมต่อ** เพื่อตรวจสอบความถูกต้อง
5. กด **☁️ บันทึก & เชื่อมต่อ Firebase** หรือกด **📋 คัดลอกโค้ดสำหรับ js/firebase-config.js** เพื่อนำไปวางในไฟล์ตามวิธีที่ A

---

## ขั้นตอนที่ 5: ตรวจสอบการทำงานแบบเรียลไทม์

- เมื่อเชื่อมต่อสำเร็จ สถานะในแท็บ **Firebase** จะเปลี่ยนเป็น **🟢 เชื่อมต่อ Firebase Cloud Firestore แล้ว**
- ระบบจะเปิด **Real-time Listener (`onSnapshot`)** บนคอลเลกชัน `students` และ `academy_meta/config` เมื่อนักศึกษาส่งควิซ ใบงาน หรือผ่านห้องปฏิบัติการ หน้า **ตารางคะแนน** และ **🏆 ตารางอันดับห้องเรียน (Live Leaderboard)** ของครูจะอัปเดตทันทีโดยไม่ต้องกดรีเฟรช
- **ความปลอดภัยของโหมดเดโม่:** ผู้ที่เข้าใช้งานด้วย **Demo Mode** จะไม่สามารถเขียนข้อมูลทับลง `localStorage` หรือ Cloud Firestore ได้
