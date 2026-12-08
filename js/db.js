/* =========================================================
   MULTI-MODE DATABASE & AUTH LAYER (DEMO / STUDENT ID / TEACHER ADMIN)
   Supports:
   1. Demo Mode (Ephemeral RAM/Session — ZERO database writes)
   2. Local Classroom DB (localStorage multi-student relational store)
   3. Firebase Cloud Firestore (optional live cloud sync via Admin config)
   ========================================================= */
window.AcademyDB = (function () {
  const DB_KEY = 'pc_academy_lms_db_v2';
  const FB_CFG_KEY = 'pc_academy_firebase_cfg_v1';

  // Active session (never persisted to student DB in Demo mode)
  let session = {
    role: 'demo', // 'demo' | 'student' | 'admin'
    studentId: null,
    studentName: 'ผู้ทดลองใช้งาน (Demo)',
    classroomId: 'demo',
    classroomName: 'โหมดทดลองเล่น'
  };

  // Ephemeral demo-only progress (wiped on reload / exit, NEVER saved to DB)
  let demoProgress = createBlankProgress();

  // Optional Firebase Firestore instance & real-time listener state
  let firestore = null;
  let cloudConnected = false;
  let cloudSource = 'local'; // 'config_file' | 'local_storage' | 'local'
  let activeProjectId = null;
  let lastSyncAt = null;
  let unsubStudents = null;
  let unsubConfig = null;

  function createBlankProgress() {
    return {
      tutorialDone: false,
      bestTimeSec: null,
      bestScore: 0,
      missionsCleared: [],
      repairsCleared: [],
      quizBest: 0,
      badges: [],
      difficulty: 'normal',
      chapterQuizzes: {}, // { pre: {score, total}, ch1: {score, total}, ..., post: {score, total} }
      worksheets: {},     // { ws1: { answers, autoScore, teacherScore, comment, status, submittedAt } }
      labHistory: []      // [{ mode, stageId, score, timeSec, grade, at }]
    };
  }

  function createSeedDB() {
    return {
      adminPin: 'Watzero1234',
      classrooms: [
        { id: 'c_pvc1', name: 'ปวช.1/1 เทคโนโลยีสารสนเทศ', year: '2569', difficultyLock: 'none' },
        { id: 'c_pvc2', name: 'ปวช.2/1 คอมพิวเตอร์ธุรกิจ', year: '2569', difficultyLock: 'none' },
        { id: 'c_pvs1', name: 'ปวส.1 เทคโนโลยีคอมพิวเตอร์', year: '2569', difficultyLock: 'none' }
      ],
      settings: {
        unlockedChapters: { ch1: true, ch2: true, ch3: true, ch4: true, ch5: true, ch6: true, ch7: true, ch8: true, ch9: true, ch10: true },
        worksheetEnabled: { ws1: true, ws2: true, ws3: true, ws4: true, ws5: true, ws6: true, ws7: true, ws8: true, ws9: true, ws10: true },
        quizEnabled: { pre: true, ch1: true, ch2: true, ch3: true, ch4: true, ch5: true, ch6: true, ch7: true, ch8: true, ch9: true, ch10: true, post: true },
        allowSelfRegister: true
      },
      customQuizzes: {}, // overrides per chapterId if teacher edits questions
      students: {
        '67209010001': {
          studentId: '67209010001',
          pin: '1234',
          fullName: 'นายสมชาย รักการเรียน',
          classroomId: 'c_pvc1',
          lastLoginAt: null,
          progress: createBlankProgress()
        },
        '67209010002': {
          studentId: '67209010002',
          pin: '1234',
          fullName: 'นางสาวพิมพ์ชนก ประกอบเก่ง',
          classroomId: 'c_pvc1',
          lastLoginAt: null,
          progress: createBlankProgress()
        }
      }
    };
  }

  let db = loadLocalDB();

  function loadLocalDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const seed = createSeedDB();
        const parsedSettings = parsed.settings || {};
        const merged = Object.assign({}, seed, parsed, {
          settings: Object.assign({}, seed.settings, parsedSettings, {
            unlockedChapters: Object.assign({}, seed.settings.unlockedChapters, parsedSettings.unlockedChapters || {}),
            worksheetEnabled: Object.assign({}, seed.settings.worksheetEnabled, parsedSettings.worksheetEnabled || {}),
            quizEnabled: Object.assign({}, seed.settings.quizEnabled, parsedSettings.quizEnabled || {})
          })
        });
        if (!merged.adminPin || merged.adminPin === '1234') {
          merged.adminPin = 'Watzero1234';
        }
        return merged;
      }
    } catch (e) {}
    return createSeedDB();
  }

  function saveLocalDB() {
    if (session.role === 'demo') return; // Hard guard: NEVER write in Demo mode
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {}
    syncToCloudIfConnected();
  }

  // ==================== OPTIONAL FIREBASE CLOUD SYNC ====================
  function persistLocalCacheIfAllowed() {
    if (session.role === 'demo') return; // Hard guard: NEVER write in Demo mode
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {}
  }

  function dispatchSyncEvent(reason = 'sync') {
    try {
      window.dispatchEvent(new CustomEvent('academy-db-sync', {
        detail: {
          connected: cloudConnected,
          source: cloudSource,
          projectId: activeProjectId,
          lastSyncAt,
          reason
        }
      }));
    } catch (e) {}
  }

  function detachCloudListeners() {
    if (typeof unsubStudents === 'function') {
      try { unsubStudents(); } catch (e) {}
      unsubStudents = null;
    }
    if (typeof unsubConfig === 'function') {
      try { unsubConfig(); } catch (e) {}
      unsubConfig = null;
    }
  }

  function getFileFirebaseConfig() {
    const cfg = window.ACADEMY_FIREBASE_CONFIG;
    if (cfg && typeof cfg === 'object' && cfg.apiKey && cfg.projectId) {
      return cfg;
    }
    return null;
  }

  function getSavedFirebaseConfig() {
    try {
      const raw = localStorage.getItem(FB_CFG_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function getActiveFirebaseConfig() {
    return getFileFirebaseConfig() || getSavedFirebaseConfig();
  }

  function getCloudStatus() {
    return {
      connected: cloudConnected,
      source: cloudSource,
      projectId: activeProjectId,
      lastSyncAt,
      hasFileConfig: !!getFileFirebaseConfig(),
      hasSavedConfig: !!getSavedFirebaseConfig()
    };
  }

  function getOrCreateFirebaseApp(cfg, appNamePrefix = 'academy') {
    const apps = window.firebase.apps || [];
    const existing = apps.find((a) =>
      a && a.options && a.options.projectId === cfg.projectId && a.options.apiKey === cfg.apiKey
    );
    if (existing) return existing;
    if (!apps.length) {
      return window.firebase.initializeApp(cfg);
    }
    const safeName = `${appNamePrefix}_${String(cfg.projectId).replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now().toString(36)}`;
    return window.firebase.initializeApp(cfg, safeName);
  }

  function saveFirebaseConfig(cfgObj) {
    if (session.role === 'demo') {
      return { ok: false, msg: 'โหมดเดโม่ไม่สามารถบันทึกการตั้งค่า Firebase ได้' };
    }
    try {
      if (!cfgObj) {
        detachCloudListeners();
        localStorage.removeItem(FB_CFG_KEY);
        cloudConnected = false;
        cloudSource = 'local';
        activeProjectId = null;
        firestore = null;
        dispatchSyncEvent('disconnect');
        return { ok: true, msg: 'ยกเลิกการเชื่อมต่อ Firebase แล้ว (ใช้ฐานข้อมูลในเครื่อง)' };
      }
      localStorage.setItem(FB_CFG_KEY, JSON.stringify(cfgObj));
      return connectFirebase(cfgObj, 'local_storage');
    } catch (e) {
      return { ok: false, msg: 'รูปแบบ Firebase Config ไม่ถูกต้อง: ' + e.message };
    }
  }

  function attachCloudListeners() {
    detachCloudListeners();
    if (!cloudConnected || !firestore) return;

    try {
      unsubConfig = firestore.collection('academy_meta').doc('config').onSnapshot(
        (cfgDoc) => {
          if (cfgDoc.exists) {
            const d = cfgDoc.data() || {};
            if (Array.isArray(d.classrooms)) db.classrooms = d.classrooms;
            if (d.settings && typeof d.settings === 'object') {
              db.settings = Object.assign({}, db.settings, d.settings);
            }
            if (d.customQuizzes && typeof d.customQuizzes === 'object') {
              db.customQuizzes = d.customQuizzes;
            }
            if (d.adminPin && d.adminPin !== '1234') {
              db.adminPin = d.adminPin;
            }
            lastSyncAt = new Date().toISOString();
            persistLocalCacheIfAllowed();
            dispatchSyncEvent('config_snapshot');
          }
        },
        () => {}
      );

      unsubStudents = firestore.collection('students').onSnapshot(
        (stuSnap) => {
          let changed = false;
          if (typeof stuSnap.docChanges === 'function') {
            stuSnap.docChanges().forEach((change) => {
              if (change.type === 'removed') {
                delete db.students[change.doc.id];
                changed = true;
              } else {
                db.students[change.doc.id] = change.doc.data();
                changed = true;
              }
            });
          } else {
            stuSnap.forEach((doc) => {
              db.students[doc.id] = doc.data();
              changed = true;
            });
          }
          if (changed || stuSnap.size === 0) {
            lastSyncAt = new Date().toISOString();
            persistLocalCacheIfAllowed();
            dispatchSyncEvent('students_snapshot');
          }
        },
        () => {}
      );
    } catch (e) {}
  }

  function connectFirebase(cfg, source = 'local_storage') {
    if (!cfg || !cfg.apiKey || !cfg.projectId) {
      return { ok: false, msg: 'ต้องระบุ apiKey และ projectId ให้ครบถ้วน' };
    }
    if (typeof window.firebase === 'undefined' || !window.firebase.firestore) {
      return { ok: false, msg: 'กำลังโหลด Firebase SDK (ต้องเชื่อมต่ออินเทอร์เน็ต) ลองกดเชื่อมต่ออีกครั้ง' };
    }
    try {
      detachCloudListeners();
      const app = getOrCreateFirebaseApp(cfg, 'academy');
      firestore = app.firestore();
      cloudConnected = true;
      cloudSource = source;
      activeProjectId = cfg.projectId;
      // Attach live real-time listeners + initial cloud pull
      attachCloudListeners();
      pullFromCloud();
      return { ok: true, msg: `เชื่อมต่อ Firebase Firestore (${cfg.projectId}) สำเร็จ!` };
    } catch (e) {
      detachCloudListeners();
      cloudConnected = false;
      cloudSource = 'local';
      activeProjectId = null;
      return { ok: false, msg: 'เชื่อมต่อ Firebase ไม่สำเร็จ: ' + e.message };
    }
  }

  async function testFirebaseConfig(cfg) {
    if (!cfg || !cfg.apiKey || !cfg.projectId) {
      return { ok: false, msg: 'ข้อมูลไม่ครบ: ต้องมี apiKey และ projectId อย่างน้อย' };
    }
    if (typeof window.firebase === 'undefined' || !window.firebase.firestore) {
      return { ok: false, msg: 'ไม่พบ Firebase SDK (กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต)' };
    }
    try {
      const app = getOrCreateFirebaseApp(cfg, 'academy_test');
      const testFs = app.firestore();
      const startMs = Date.now();
      await testFs.collection('academy_meta').doc('config').get();
      const latency = Date.now() - startMs;
      return {
        ok: true,
        msg: `ทดสอบเชื่อมต่อโปรเจกต์ "${cfg.projectId}" สำเร็จ! (ตอบสนองใน ${latency} ms)`
      };
    } catch (e) {
      return {
        ok: false,
        msg: `เชื่อมต่อไม่สำเร็จ: ${e && e.message ? e.message : String(e)} (ตรวจสอบ API Key หรือ Firestore Rules)`
      };
    }
  }

  function syncToCloudIfConnected() {
    if (!cloudConnected || !firestore || session.role === 'demo') return;
    try {
      if (session.role === 'student' && session.studentId && db.students[session.studentId]) {
        firestore.collection('students').doc(session.studentId).set(db.students[session.studentId], { merge: true }).catch(() => {});
      } else if (session.role === 'admin') {
        firestore.collection('academy_meta').doc('config').set({
          classrooms: db.classrooms,
          settings: db.settings,
          customQuizzes: db.customQuizzes,
          adminPin: db.adminPin
        }, { merge: true }).catch(() => {});
      }
    } catch (e) {}
  }

  function syncStudentDocToCloud(studentId) {
    if (!cloudConnected || !firestore || session.role === 'demo') return;
    const stu = db.students[studentId];
    if (stu) {
      firestore.collection('students').doc(studentId).set(stu, { merge: true }).catch(() => {});
    }
  }

  async function pullFromCloud() {
    if (!cloudConnected || !firestore) return;
    try {
      const cfgDoc = await firestore.collection('academy_meta').doc('config').get();
      if (cfgDoc.exists) {
        const d = cfgDoc.data() || {};
        if (d.classrooms) db.classrooms = d.classrooms;
        if (d.settings) db.settings = Object.assign({}, db.settings, d.settings);
        if (d.customQuizzes) db.customQuizzes = d.customQuizzes;
        if (d.adminPin && d.adminPin !== '1234') db.adminPin = d.adminPin;
      }
      const stuSnap = await firestore.collection('students').get();
      stuSnap.forEach((doc) => {
        db.students[doc.id] = doc.data();
      });
      lastSyncAt = new Date().toISOString();
      persistLocalCacheIfAllowed();
      dispatchSyncEvent('pull');
    } catch (e) {}
  }

  // ==================== AUTHENTICATION ====================
  function enterDemoMode() {
    demoProgress = createBlankProgress();
    session = {
      role: 'demo',
      studentId: null,
      studentName: 'ผู้ทดลองใช้งาน (Demo)',
      classroomId: 'demo',
      classroomName: 'โหมดเดโม่ (ไม่บันทึกข้อมูล)'
    };
    return { ok: true, session };
  }

  function loginStudent(studentId, pin, fullNameIfNew = '', classroomIdIfNew = 'c_pvc1') {
    const id = String(studentId || '').trim();
    const p = String(pin || '').trim();
    if (!id || id.length < 4) return { ok: false, msg: 'กรุณากรอกรหัสนักศึกษาให้ถูกต้อง (อย่างน้อย 4 หลัก)' };
    if (!p || p.length < 4) return { ok: false, msg: 'กรุณากรอกรหัส PIN อย่างน้อย 4 หลัก' };

    let stu = db.students[id];
    if (!stu) {
      if (!db.settings.allowSelfRegister) {
        return { ok: false, msg: 'ไม่พบรหัสนักศึกษานี้ในระบบ (กรุณาติดต่อครูผู้สอนเพื่อเพิ่มรายชื่อ)' };
      }
      if (!fullNameIfNew.trim()) {
        return { ok: false, needRegister: true, msg: 'พบรหัสนักศึกษาใหม่! กรุณากรอก "ชื่อ-นามสกุล" และเลือก "ห้องเรียน" เพื่อลงทะเบียนเข้าใช้งานครั้งแรก' };
      }
      stu = {
        studentId: id,
        pin: p,
        fullName: fullNameIfNew.trim(),
        classroomId: classroomIdIfNew || (db.classrooms[0] ? db.classrooms[0].id : 'c_pvc1'),
        lastLoginAt: new Date().toISOString(),
        progress: createBlankProgress()
      };
      db.students[id] = stu;
    } else {
      if (stu.pin !== p) {
        return { ok: false, msg: 'รหัส PIN ไม่ถูกต้อง! (หากลืมรหัส ให้ครูรีเซ็ตในโหมดแอดมิน)' };
      }
      stu.lastLoginAt = new Date().toISOString();
      if (!stu.progress) stu.progress = createBlankProgress();
    }

    const cls = db.classrooms.find((c) => c.id === stu.classroomId);
    session = {
      role: 'student',
      studentId: stu.studentId,
      studentName: stu.fullName,
      classroomId: stu.classroomId,
      classroomName: cls ? cls.name : stu.classroomId
    };
    saveLocalDB();
    return { ok: true, session, student: stu };
  }

  function loginAdmin(pin) {
    const p = String(pin || '').trim();
    if (p !== String(db.adminPin || 'Watzero1234')) {
      return { ok: false, msg: 'รหัสผ่านครู/แอดมินไม่ถูกต้อง!' };
    }
    session = {
      role: 'admin',
      studentId: 'ADMIN',
      studentName: 'Prof.Watcharapong (ครูผู้สอน)',
      classroomId: 'ALL',
      classroomName: 'ผู้ดูแลระบบหลังบ้าน'
    };
    return { ok: true, session };
  }

  function getSession() {
    return session;
  }

  function isDemo() {
    return session.role === 'demo';
  }

  function isAdmin() {
    return session.role === 'admin';
  }

  // ==================== ACTIVE PROGRESS ACCESS ====================
  function getActiveProgress() {
    if (session.role === 'demo') return demoProgress;
    if (session.role === 'student' && session.studentId && db.students[session.studentId]) {
      const p = db.students[session.studentId].progress;
      if (!p.chapterQuizzes) p.chapterQuizzes = {};
      if (!p.worksheets) p.worksheets = {};
      if (!p.labHistory) p.labHistory = [];
      return p;
    }
    // Admin preview uses demoProgress so admin testing never corrupts students
    return demoProgress;
  }

  function saveActiveProgress(mutatorFn) {
    const prog = getActiveProgress();
    if (typeof mutatorFn === 'function') mutatorFn(prog);
    if (session.role === 'student') {
      saveLocalDB();
    }
    // If demo or admin preview, changes stay strictly in RAM (demoProgress)
    return prog;
  }

  function recordChapterQuiz(quizKey, score, total) {
    saveActiveProgress((prog) => {
      if (!prog.chapterQuizzes) prog.chapterQuizzes = {};
      const prev = prog.chapterQuizzes[quizKey];
      const best = prev ? Math.max(prev.score, score) : score;
      prog.chapterQuizzes[quizKey] = {
        score: best,
        lastScore: score,
        total,
        attempts: (prev ? (prev.attempts || 1) : 0) + 1,
        submittedAt: new Date().toISOString()
      };
    });
  }

  function submitWorksheet(wsId, answers, autoScore, autoMax) {
    saveActiveProgress((prog) => {
      if (!prog.worksheets) prog.worksheets = {};
      const existing = prog.worksheets[wsId];
      prog.worksheets[wsId] = {
        wsId,
        answers,
        autoScore,
        autoMax,
        teacherScore: existing && existing.status === 'graded' ? existing.teacherScore : null,
        comment: existing ? existing.comment || '' : '',
        status: 'submitted',
        submittedAt: new Date().toISOString()
      };
    });
  }

  function recordLabHistory(entry) {
    saveActiveProgress((prog) => {
      if (!prog.labHistory) prog.labHistory = [];
      prog.labHistory.unshift(Object.assign({ at: new Date().toISOString() }, entry));
      if (prog.labHistory.length > 30) prog.labHistory.length = 30;
    });
  }

  // ==================== COURSE SETTINGS & QUIZ BANK ====================
  function getSettings() {
    return db.settings;
  }

  function getClassrooms() {
    return db.classrooms;
  }

  function getQuizQuestions(quizKey) {
    if (db.customQuizzes && db.customQuizzes[quizKey] && db.customQuizzes[quizKey].length) {
      return db.customQuizzes[quizKey];
    }
    if (quizKey === 'pre' || quizKey === 'post') {
      return PCData.QUIZ;
    }
    return (window.CurriculumData && CurriculumData.CHAPTER_QUIZZES[quizKey]) || [];
  }

  // ==================== TEACHER ADMIN OPERATIONS ====================
  function adminGetAllStudents() {
    return Object.values(db.students);
  }

  function adminAddOrUpdateStudent(studentId, fullName, classroomId, pin = '1234') {
    const id = String(studentId || '').trim();
    if (!id || !fullName.trim()) return { ok: false, msg: 'กรุณากรอกรหัสนักศึกษาและชื่อ-นามสกุล' };
    if (db.students[id]) {
      db.students[id].fullName = fullName.trim();
      db.students[id].classroomId = classroomId;
      if (pin) db.students[id].pin = String(pin).trim();
    } else {
      db.students[id] = {
        studentId: id,
        pin: String(pin || '1234').trim(),
        fullName: fullName.trim(),
        classroomId,
        lastLoginAt: null,
        progress: createBlankProgress()
      };
    }
    saveLocalDB();
    syncStudentDocToCloud(id);
    return { ok: true };
  }

  function adminDeleteStudent(studentId) {
    delete db.students[studentId];
    saveLocalDB();
    if (cloudConnected && firestore) {
      firestore.collection('students').doc(studentId).delete().catch(() => {});
    }
  }

  function adminImportStudentsCsv(csvText, defaultClassroomId) {
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let added = 0;
    lines.forEach((line, idx) => {
      const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (idx === 0 && /id|รหัส/i.test(cols[0])) return; // skip header
      if (cols.length >= 2 && cols[0] && cols[1]) {
        const sid = cols[0];
        const name = cols[1];
        const pin = cols[2] || '1234';
        adminAddOrUpdateStudent(sid, name, defaultClassroomId, pin);
        added++;
      }
    });
    return added;
  }

  function adminAddClassroom(name, year) {
    if (!name.trim()) return;
    const id = 'c_' + Date.now().toString(36);
    db.classrooms.push({ id, name: name.trim(), year: year || '2569', difficultyLock: 'none' });
    saveLocalDB();
    return id;
  }

  function adminUpdateSettings(patch) {
    db.settings = Object.assign({}, db.settings, patch);
    saveLocalDB();
  }

  function adminToggleChapter(chId, unlocked) {
    db.settings.unlockedChapters[chId] = !!unlocked;
    saveLocalDB();
  }

  function adminToggleWorksheet(wsId, enabled) {
    if (!db.settings.worksheetEnabled) db.settings.worksheetEnabled = {};
    db.settings.worksheetEnabled[wsId] = !!enabled;
    saveLocalDB();
  }

  function adminToggleQuiz(qKey, enabled) {
    db.settings.quizEnabled[qKey] = !!enabled;
    saveLocalDB();
  }

  function adminSetAdminPin(newPin) {
    if (!newPin || newPin.length < 4) return false;
    db.adminPin = String(newPin).trim();
    saveLocalDB();
    return true;
  }

  function adminGradeWorksheet(studentId, wsId, score, comment, status = 'graded') {
    const stu = db.students[studentId];
    if (!stu || !stu.progress || !stu.progress.worksheets || !stu.progress.worksheets[wsId]) return false;
    stu.progress.worksheets[wsId].teacherScore = Number(score);
    stu.progress.worksheets[wsId].comment = comment || '';
    stu.progress.worksheets[wsId].status = status;
    stu.progress.worksheets[wsId].gradedAt = new Date().toISOString();
    saveLocalDB();
    syncStudentDocToCloud(studentId);
    return true;
  }

  function adminSaveCustomQuestion(quizKey, qObj, editIndex = -1) {
    const current = getQuizQuestions(quizKey).map((x) => Object.assign({}, x));
    if (editIndex >= 0 && editIndex < current.length) {
      current[editIndex] = qObj;
    } else {
      current.push(qObj);
    }
    db.customQuizzes[quizKey] = current;
    saveLocalDB();
  }

  function adminDeleteCustomQuestion(quizKey, idx) {
    const current = getQuizQuestions(quizKey).map((x) => Object.assign({}, x));
    if (idx >= 0 && idx < current.length) {
      current.splice(idx, 1);
      db.customQuizzes[quizKey] = current;
      saveLocalDB();
    }
  }

  // ==================== LEADERBOARD ====================
  function getLeaderboard(limit = 15) {
    const clsMap = {};
    (db.classrooms || []).forEach((c) => { clsMap[c.id] = c.name; });

    const ranked = Object.values(db.students || {}).map((s) => {
      const p = s.progress || {};
      const cq = p.chapterQuizzes || {};
      const cqList = Object.values(cq).filter((q) => q && Number(q.total) > 0);
      const quizAvgPct = cqList.length > 0
        ? Math.round(cqList.reduce((acc, q) => acc + ((Number(q.score) || 0) / Number(q.total)) * 100, 0) / cqList.length)
        : 0;
      const quizPoints = cqList.reduce((acc, q) => acc + (Number(q.score) || 0) * 5, 0);

      const wsList = Object.values(p.worksheets || {});
      const wsCount = wsList.length;
      const wsPoints = wsList.reduce((acc, w) => {
        const sc = (w && w.teacherScore !== null && w.teacherScore !== undefined)
          ? Number(w.teacherScore)
          : Number((w && w.autoScore) || 0);
        return acc + (Number.isFinite(sc) ? sc * 5 : 0);
      }, 0);

      const missionsCount = Array.isArray(p.missionsCleared) ? p.missionsCleared.length : 0;
      const repairsCount = Array.isArray(p.repairsCleared) ? p.repairsCleared.length : 0;
      const historyCount = Array.isArray(p.labHistory) ? p.labHistory.length : 0;
      const tutorialCount = p.tutorialDone ? 1 : 0;
      const labCount = missionsCount + repairsCount + historyCount + tutorialCount;
      const labPoints = (missionsCount * 30) + (repairsCount * 30) + (historyCount * 20) + (tutorialCount * 25)
        + Math.min(200, Math.round((Number(p.bestScore) || 0) / 10));

      const totalScore = Math.round(quizPoints + wsPoints + labPoints);

      return {
        studentId: s.studentId,
        fullName: s.fullName || s.studentId,
        classroomName: clsMap[s.classroomId] || s.classroomId || '-',
        totalScore,
        quizAvgPct,
        wsCount,
        labCount
      };
    });

    ranked.sort((a, b) =>
      (b.totalScore - a.totalScore) ||
      (b.quizAvgPct - a.quizAvgPct) ||
      (b.wsCount - a.wsCount) ||
      (b.labCount - a.labCount) ||
      String(a.studentId).localeCompare(String(b.studentId))
    );

    const sliced = (typeof limit === 'number' && limit > 0) ? ranked.slice(0, limit) : ranked;
    return sliced.map((entry, idx) => Object.assign({ rank: idx + 1 }, entry));
  }

  // Auto-connect Firebase: 1) window.ACADEMY_FIREBASE_CONFIG -> 2) saved localStorage -> 3) Local Classroom DB
  function initCloud() {
    const fileCfg = getFileFirebaseConfig();
    if (fileCfg) {
      connectFirebase(fileCfg, 'config_file');
      return;
    }
    const saved = getSavedFirebaseConfig();
    if (saved) {
      connectFirebase(saved, 'local_storage');
      return;
    }
    cloudConnected = false;
    cloudSource = 'local';
    activeProjectId = null;
  }

  return {
    initCloud,
    isCloudConnected: () => cloudConnected,
    getCloudStatus,
    getSavedFirebaseConfig,
    getActiveFirebaseConfig,
    saveFirebaseConfig,
    testFirebaseConfig,
    detachCloudListeners,
    pullFromCloud,
    getLeaderboard,
    enterDemoMode,
    loginStudent,
    loginAdmin,
    getSession,
    isDemo,
    isAdmin,
    getActiveProgress,
    saveActiveProgress,
    recordChapterQuiz,
    submitWorksheet,
    recordLabHistory,
    getSettings,
    getClassrooms,
    getQuizQuestions,
    adminGetAllStudents,
    adminAddOrUpdateStudent,
    adminDeleteStudent,
    adminImportStudentsCsv,
    adminAddClassroom,
    adminUpdateSettings,
    adminToggleChapter,
    adminToggleWorksheet,
    adminToggleQuiz,
    adminSetAdminPin,
    adminGradeWorksheet,
    adminSaveCustomQuestion,
    adminDeleteCustomQuestion
  };
})();
