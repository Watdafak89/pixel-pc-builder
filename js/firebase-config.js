/* =========================================================
   FIREBASE CLOUD FIRESTORE CONFIG (js/firebase-config.js)
   ตั้งค่าฐานข้อมูลกลางสำหรับห้องเรียน (ซิงก์อัตโนมัติทุกเครื่อง)
   =========================================================
   วิธีใช้งานสำหรับครูผู้สอน:
   1. สร้างโปรเจกต์ฟรีที่ https://console.firebase.google.com
   2. เปิดใช้งาน Cloud Firestore Database และนำกฎจากไฟล์ firestore.rules ไปวาง
   3. ไปที่ Project Settings -> Your apps -> Add Web App (</>) แล้วคัดลอกค่า firebaseConfig
   4. นำอ็อบเจกต์มาวางแทนค่า `null` ด้านล่างเพียงครั้งเดียว แล้วบันทึกไฟล์นี้
      (นักศึกษาทุกคนที่เปิดเว็บจะเชื่อมต่อฐานข้อมูลกลางอัตโนมัติ ไม่ต้องตั้งค่าเอง)
   5. หากปล่อยค่าเป็น `null` ระบบจะตรวจสอบค่าที่บันทึกไว้ในโหมดครู (Tab 5: Firebase)
      และหากยังไม่ได้ตั้งค่า จะทำงานด้วย Local Classroom DB ในเครื่องอัตโนมัติ

   ตัวอย่างการตั้งค่า:
   window.ACADEMY_FIREBASE_CONFIG = {
     apiKey: "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
     authDomain: "your-project-id.firebaseapp.com",
     projectId: "your-project-id",
     storageBucket: "your-project-id.firebasestorage.app",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abcdef1234567890abcdef"
   };
   ========================================================= */

window.ACADEMY_FIREBASE_CONFIG = null;
