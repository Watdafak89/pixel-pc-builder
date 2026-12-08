/* =========================================================
   TEACHER ADMIN BACKOFFICE DASHBOARD (js/admin.js)
   Manage Students/Classrooms, Unlock Chapters/Quizzes,
   Grade Worksheets, Edit Quiz Bank, Export Excel CSV & Cloud Sync
   ========================================================= */
window.AdminUI = (function () {
  let activeAdminTab = 'roster';
  let filterClassId = 'ALL';
  let editQuizKey = 'ch1';
  let syncListenerBound = false;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function parseFirebaseConfigInput(rawText) {
    const text = String(rawText || '').trim();
    if (!text) throw new Error('กรุณาวางโค้ด firebaseConfig หรือ JSON ก่อน');

    // 1. Try strict JSON directly first
    try {
      const direct = JSON.parse(text);
      if (direct && typeof direct === 'object') return direct;
    } catch (e) {}

    // 2. Extract first { ... } object literal from JS snippet (e.g. const firebaseConfig = { ... };)
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) {
      throw new Error('ไม่พบบล็อกอ็อบเจกต์ { ... } ในข้อความที่วาง');
    }
    let body = text.slice(start, end + 1);

    // Strip single-line and multi-line comments outside quotes
    body = body
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|[^:\\])\/\/[^\r\n]*/g, '$1');

    // Normalize JS object syntax to valid JSON:
    // - Quote unquoted keys: apiKey: -> "apiKey":
    // - Convert single-quoted values: 'abc' -> "abc"
    // - Remove trailing commas before } or ]
    const normalized = body
      .replace(/([{,]\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)\s*:/g, '$1"$2":')
      .replace(/:\s*'((?:\\.|[^'\\])*)'/g, (_, val) => ': "' + val.replace(/\\'/g, "'").replace(/"/g, '\\"') + '"')
      .replace(/,\s*([}\]])/g, '$1');

    const parsed = JSON.parse(normalized);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('โครงสร้าง config ไม่ใช่อ็อบเจกต์');
    }
    return parsed;
  }

  function formatFirebaseConfigFile(cfg) {
    const clean = {
      apiKey: cfg.apiKey || '',
      authDomain: cfg.authDomain || '',
      projectId: cfg.projectId || '',
      storageBucket: cfg.storageBucket || '',
      messagingSenderId: cfg.messagingSenderId || '',
      appId: cfg.appId || ''
    };
    if (cfg.measurementId) clean.measurementId = cfg.measurementId;
    return [
      '/* =========================================================',
      '   FIREBASE CLOUD FIRESTORE CONFIG (js/firebase-config.js)',
      '   วางไฟล์นี้เพื่อเปิด Cloud Sync อัตโนมัติให้นักศึกษาทั้งห้อง',
      '   ========================================================= */',
      `window.ACADEMY_FIREBASE_CONFIG = ${JSON.stringify(clean, null, 2)};`
    ].join('\n');
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  function renderLeaderboard(containerId, limit = 15) {
    const el = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
    if (!el) return;
    const rows = typeof AcademyDB.getLeaderboard === 'function' ? AcademyDB.getLeaderboard(limit) : [];
    const status = typeof AcademyDB.getCloudStatus === 'function' ? AcademyDB.getCloudStatus() : { connected: AcademyDB.isCloudConnected() };
    const syncBadge = status.connected
      ? '<span class="badge-pill" style="background:rgba(34,197,94,0.18);color:var(--green);">🟢 Live Cloud Sync</span>'
      : '<span class="badge-pill">🟡 Local Classroom DB</span>';

    if (!rows.length) {
      el.innerHTML = `
        <div class="section-header" style="flex-wrap:wrap;gap:8px;margin-bottom:8px;">
          <h3>🏆 ตารางอันดับห้องเรียน (Live Leaderboard)</h3>
          ${syncBadge}
        </div>
        <p style="color:var(--text-dim);text-align:center;padding:12px;">ยังไม่มีข้อมูลคะแนนนักศึกษาในระบบ</p>
      `;
      return;
    }

    const medalFor = (rank) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`);

    el.innerHTML = `
      <div class="section-header" style="flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h3>🏆 ตารางอันดับห้องเรียน (Top ${rows.length} — Live Leaderboard)</h3>
        ${syncBadge}
      </div>
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th style="width:68px;">อันดับ</th>
              <th>นักศึกษา</th>
              <th>ห้องเรียน</th>
              <th>เฉลี่ยควิซ</th>
              <th>ใบงาน</th>
              <th>แล็บ/ภารกิจ</th>
              <th>คะแนนรวม</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td><strong>${medalFor(r.rank)}</strong></td>
                <td><strong>${escapeHtml(r.fullName)}</strong><br/><small style="color:var(--text-dim);">${escapeHtml(r.studentId)}</small></td>
                <td>${escapeHtml(r.classroomName)}</td>
                <td><strong class="accent-cyan">${r.quizAvgPct}%</strong></td>
                <td>${r.wsCount} ใบงาน</td>
                <td>${r.labCount} รายการ</td>
                <td><strong class="accent-gold">${r.totalScore.toLocaleString()}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function setTab(tab) {
    activeAdminTab = tab;
    document.querySelectorAll('.admin-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.atab === tab);
      b.classList.toggle('px-btn-primary', b.dataset.atab === tab);
    });
    render();
  }

  function render() {
    const body = document.getElementById('admin-body');
    if (!body) return;
    if (!AcademyDB.isAdmin()) {
      body.innerHTML = `<div class="px-box" style="padding:24px;text-align:center;">
        <h3>🔒 เฉพาะครูผู้สอน / แอดมินเท่านั้น</h3>
        <p style="color:var(--text-dim);margin:10px 0 16px;">กรุณาเข้าสู่ระบบด้วยบัญชีครู/แอดมินเพื่อจัดการห้องเรียนและดูคะแนนนักศึกษาทั้งหมด</p>
        <button class="px-btn px-btn-gold" id="btn-admin-relogin">🔑 เข้าสู่ระบบครู / แอดมิน</button>
      </div>`;
      const btn = document.getElementById('btn-admin-relogin');
      if (btn) btn.addEventListener('click', () => App.openPortal('admin'));
      return;
    }

    if (activeAdminTab === 'roster') renderRosterTab(body);
    else if (activeAdminTab === 'course') renderCourseControlTab(body);
    else if (activeAdminTab === 'grading') renderGradingTab(body);
    else if (activeAdminTab === 'quizbank') renderQuizBankTab(body);
    else if (activeAdminTab === 'cloud') renderCloudTab(body);
  }

  // ==================== TAB 1: ROSTER & CLASSROOM SCORES ====================
  function renderRosterTab(body) {
    const classrooms = AcademyDB.getClassrooms();
    const allStudents = AcademyDB.adminGetAllStudents();
    const filtered = filterClassId === 'ALL'
      ? allStudents
      : allStudents.filter((s) => s.classroomId === filterClassId);

    const clsMap = {};
    classrooms.forEach((c) => { clsMap[c.id] = c.name; });

    body.innerHTML = `
      <div class="admin-grid-2">
        <div class="px-box admin-card">
          <h3>➕ เพิ่มนักศึกษารายคน / รีเซ็ต PIN</h3>
          <div class="admin-form-row">
            <input type="text" id="adm-sid" class="px-input" placeholder="รหัสนักศึกษา (เช่น 67209010003)" />
            <input type="text" id="adm-sname" class="px-input" placeholder="ชื่อ-นามสกุล" />
            <select id="adm-sclass" class="px-select">
              ${classrooms.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}
            </select>
            <input type="text" id="adm-spin" class="px-input" value="1234" placeholder="PIN (4 หลัก)" />
            <button class="px-btn px-btn-primary" id="btn-adm-add-stu">💾 บันทึกนักศึกษา</button>
          </div>
        </div>

        <div class="px-box admin-card">
          <h3>📥 นำเข้ารายชื่อทั้งห้อง (CSV) & สร้างห้องเรียน</h3>
          <div class="admin-form-row" style="margin-bottom:8px;">
            <input type="text" id="adm-new-cls" class="px-input" placeholder="ชื่อห้องเรียนใหม่ (เช่น ปวช.3/1)" />
            <button class="px-btn px-btn-sm" id="btn-adm-add-cls">+ เพิ่มห้อง</button>
          </div>
          <textarea id="adm-csv-input" class="px-input" rows="2" placeholder="วาง CSV รูปแบบ: รหัสนักศึกษา,ชื่อ-นามสกุล,PIN (บรรทัดละ 1 คน)"></textarea>
          <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;">
            <button class="px-btn px-btn-success px-btn-sm" id="btn-adm-import-csv">📥 นำเข้ารายชื่อเข้าห้องที่เลือก</button>
            <button class="px-btn px-btn-gold px-btn-sm" id="btn-adm-export-all-csv">📊 ส่งออกคะแนนทั้งห้อง (Excel CSV)</button>
          </div>
        </div>
      </div>

      <div class="px-box admin-card" style="margin-top:14px;">
        <div id="adm-leaderboard-container"></div>
      </div>

      <div class="px-box admin-card" style="margin-top:14px;">
        <div class="section-header" style="flex-wrap:wrap;gap:10px;">
          <h3>📊 ตารางคะแนนนักศึกษา (${filtered.length} คน)</h3>
          <div style="display:flex;gap:8px;align-items:center;">
            <span>กรองตามห้องเรียน:</span>
            <select id="adm-filter-cls" class="px-select">
              <option value="ALL" ${filterClassId === 'ALL' ? 'selected' : ''}>ทุกห้องเรียน (${allStudents.length} คน)</option>
              ${classrooms.map((c) => `<option value="${c.id}" ${filterClassId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>รหัสนักศึกษา</th>
                <th>ชื่อ-นามสกุล</th>
                <th>ห้องเรียน</th>
                <th>Pre / Post</th>
                <th>ควิซบท (10)</th>
                <th>ใบงานส่ง (10)</th>
                <th>ภารกิจ/ซ่อม</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? '<tr><td colspan="8" style="text-align:center;color:var(--text-dim);">ยังไม่มีรายชื่อนักศึกษาในห้องนี้</td></tr>' :
                filtered.map((s) => {
                  const p = s.progress || {};
                  const cq = p.chapterQuizzes || {};
                  const pre = cq.pre ? `${cq.pre.score}/${cq.pre.total}` : '-';
                  const post = cq.post ? `${cq.post.score}/${cq.post.total}` : '-';
                  const chDone = CurriculumData.CHAPTERS.filter((ch) => cq[ch.id]).length;
                  const wsDone = Object.keys(p.worksheets || {}).length;
                  const mDone = (p.missionsCleared || []).length;
                  const rDone = (p.repairsCleared || []).length;
                  return `<tr>
                    <td><code>${s.studentId}</code><br/><small style="color:var(--text-dim);">PIN: ${s.pin}</small></td>
                    <td><strong>${s.fullName}</strong></td>
                    <td>${clsMap[s.classroomId] || s.classroomId}</td>
                    <td>${pre} / <strong class="accent-cyan">${post}</strong></td>
                    <td>${chDone}/10 บท</td>
                    <td>${wsDone}/10 ใบงาน</td>
                    <td>${mDone}/8 • ${rDone}/8</td>
                    <td><button class="px-btn px-btn-xs px-btn-danger btn-del-stu" data-sid="${s.studentId}">ลบ</button></td>
                  </tr>`;
                }).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    renderLeaderboard('adm-leaderboard-container');

    document.getElementById('btn-adm-add-stu').addEventListener('click', () => {
      const res = AcademyDB.adminAddOrUpdateStudent(
        document.getElementById('adm-sid').value,
        document.getElementById('adm-sname').value,
        document.getElementById('adm-sclass').value,
        document.getElementById('adm-spin').value
      );
      if (!res.ok) return App.toast(res.msg, 'error');
      PixelSound.install();
      App.toast('✅ บันทึกข้อมูลนักศึกษาเรียบร้อย', 'success');
      render();
    });

    document.getElementById('btn-adm-add-cls').addEventListener('click', () => {
      const name = document.getElementById('adm-new-cls').value.trim();
      if (!name) return App.toast('กรุณากรอกชื่อห้องเรียน', 'error');
      AcademyDB.adminAddClassroom(name, '2569');
      PixelSound.install();
      App.toast('✅ เพิ่มห้องเรียนใหม่เรียบร้อย', 'success');
      render();
    });

    document.getElementById('btn-adm-import-csv').addEventListener('click', () => {
      const csv = document.getElementById('adm-csv-input').value;
      const clsId = document.getElementById('adm-sclass').value;
      const count = AcademyDB.adminImportStudentsCsv(csv, clsId);
      if (count > 0) {
        PixelSound.install();
        App.toast(`📥 นำเข้ารายชื่อนักศึกษาสำเร็จ ${count} คน!`, 'success');
        render();
      } else {
        App.toast('ไม่พบข้อมูลที่ถูกต้องใน CSV', 'error');
      }
    });

    document.getElementById('btn-adm-export-all-csv').addEventListener('click', () => exportAllStudentsCsv(filtered, clsMap));

    document.getElementById('adm-filter-cls').addEventListener('change', (e) => {
      filterClassId = e.target.value;
      render();
    });

    body.querySelectorAll('.btn-del-stu').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (confirm(`ยืนยันการลบนักศึกษารหัส ${btn.dataset.sid} ?`)) {
          AcademyDB.adminDeleteStudent(btn.dataset.sid);
          PixelSound.click();
          render();
        }
      });
    });
  }

  function exportAllStudentsCsv(list, clsMap) {
    const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const headers = [
      'StudentID', 'FullName', 'Classroom', 'PreTest', 'PostTest',
      'Ch1', 'Ch2', 'Ch3', 'Ch4', 'Ch5', 'Ch6', 'Ch7', 'Ch8', 'Ch9', 'Ch10',
      'WorksheetsSubmitted', 'WorksheetsTotalScore', 'MissionsCleared', 'RepairsCleared', 'BestTimeSec'
    ];
    const rows = list.map((s) => {
      const p = s.progress || {};
      const cq = p.chapterQuizzes || {};
      const ws = p.worksheets || {};
      const wsSum = Object.values(ws).reduce((acc, w) => acc + (Number(w.teacherScore) || Number(w.autoScore) || 0), 0);
      return [
        s.studentId, s.fullName, clsMap[s.classroomId] || s.classroomId,
        cq.pre ? cq.pre.score : '', cq.post ? cq.post.score : '',
        ...CurriculumData.CHAPTERS.map((ch) => (cq[ch.id] ? cq[ch.id].score : '')),
        Object.keys(ws).length, wsSum,
        (p.missionsCleared || []).length, (p.repairsCleared || []).length,
        p.bestTimeSec ?? ''
      ];
    });
    const csv = headers.map(esc).join(',') + '\r\n' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PC_Academy_Classroom_Scores_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    PixelSound.install();
    App.toast('📊 ส่งออกไฟล์คะแนนทั้งห้อง (CSV สำหรับ Excel) สำเร็จ!', 'success');
  }

  // ==================== TAB 2: COURSE & EXAM CONTROL ====================
  function renderCourseControlTab(body) {
    const settings = AcademyDB.getSettings();
    body.innerHTML = `
      <div class="admin-grid-2">
        <div class="px-box admin-card">
          <div class="section-header" style="flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <h3>🔓 เปิด / ปิด บทเรียน ใบงาน และควิซ (10 หน่วย)</h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="px-btn px-btn-xs px-btn-success" id="btn-ws-unlock-all">🔓 เปิดใบงานทั้งหมด</button>
              <button class="px-btn px-btn-xs px-btn-danger" id="btn-ws-lock-all">🔒 ล็อกใบงานทั้งหมด</button>
            </div>
          </div>
          <div class="toggle-list">
            ${CurriculumData.CHAPTERS.map((ch) => {
              const on = settings.unlockedChapters[ch.id] !== false;
              const ws = CurriculumData.WORKSHEETS.find((w) => w.chapterId === ch.id);
              const wsOn = !ws || !settings.worksheetEnabled || settings.worksheetEnabled[ws.id] !== false;
              const qOn = settings.quizEnabled[ch.id] !== false;
              return `<div class="toggle-row px-inset">
                <div><strong>${ch.code}:</strong> ${ch.title}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button class="px-btn px-btn-xs ${on ? 'px-btn-success' : ''} btn-tog-ch" data-chid="${ch.id}" data-on="${on ? 1 : 0}">
                    ${on ? '🔓 บทเรียนเปิด' : '🔒 ล็อกบทเรียน'}
                  </button>
                  ${ws ? `<button class="px-btn px-btn-xs ${wsOn ? 'px-btn-gold' : ''} btn-tog-ws" data-wsid="${ws.id}" data-on="${wsOn ? 1 : 0}">
                    ${wsOn ? '📝 ใบงานเปิด' : '🔒 ล็อกใบงาน'}
                  </button>` : ''}
                  <button class="px-btn px-btn-xs ${qOn ? 'px-btn-primary' : ''} btn-tog-qz" data-qkey="${ch.id}" data-on="${qOn ? 1 : 0}">
                    ${qOn ? '✅ ควิซเปิด' : '⛔ ปิดควิซ'}
                  </button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="px-box admin-card">
          <h3>⚙️ ควบคุมแบบทดสอบวัดผล & ความปลอดภัย</h3>
          <div class="toggle-list" style="margin-bottom:14px;">
            <div class="toggle-row px-inset">
              <div><strong>แบบทดสอบก่อนเรียน (Pre-Test)</strong></div>
              <button class="px-btn px-btn-xs ${settings.quizEnabled.pre !== false ? 'px-btn-success' : ''} btn-tog-qz" data-qkey="pre" data-on="${settings.quizEnabled.pre !== false ? 1 : 0}">
                ${settings.quizEnabled.pre !== false ? '✅ เปิดให้สอบ' : '🔒 ปิดการสอบ'}
              </button>
            </div>
            <div class="toggle-row px-inset">
              <div><strong>แบบทดสอบหลังเรียน (Post-Test)</strong></div>
              <button class="px-btn px-btn-xs ${settings.quizEnabled.post !== false ? 'px-btn-success' : ''} btn-tog-qz" data-qkey="post" data-on="${settings.quizEnabled.post !== false ? 1 : 0}">
                ${settings.quizEnabled.post !== false ? '✅ เปิดให้สอบ' : '🔒 ปิดการสอบ'}
              </button>
            </div>
            <div class="toggle-row px-inset">
              <div><strong>อนุญาตให้นักศึกษาลงทะเบียนรหัสใหม่เองได้</strong></div>
              <button class="px-btn px-btn-xs ${settings.allowSelfRegister ? 'px-btn-success' : ''}" id="btn-tog-selfreg">
                ${settings.allowSelfRegister ? '✅ อนุญาต' : '🔒 ครูเพิ่มให้เท่านั้น'}
              </button>
            </div>
          </div>

          <h4>🔑 เปลี่ยนรหัสผ่านเข้าโหมดครู (Admin PIN)</h4>
          <div class="admin-form-row" style="margin-top:8px;">
            <input type="password" id="adm-new-pin" class="px-input" placeholder="รหัส PIN ครูใหม่ (อย่างน้อย 4 ตัว)" />
            <button class="px-btn px-btn-gold" id="btn-adm-save-pin">บันทึกรหัสใหม่</button>
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('.btn-tog-ch').forEach((b) => {
      b.addEventListener('click', () => {
        AcademyDB.adminToggleChapter(b.dataset.chid, b.dataset.on !== '1');
        PixelSound.click();
        render();
      });
    });
    body.querySelectorAll('.btn-tog-ws').forEach((b) => {
      b.addEventListener('click', () => {
        AcademyDB.adminToggleWorksheet(b.dataset.wsid, b.dataset.on !== '1');
        PixelSound.click();
        render();
      });
    });
    const btnWsAllOpen = document.getElementById('btn-ws-unlock-all');
    if (btnWsAllOpen) {
      btnWsAllOpen.addEventListener('click', () => {
        CurriculumData.WORKSHEETS.forEach((w) => AcademyDB.adminToggleWorksheet(w.id, true));
        PixelSound.install();
        App.toast('🔓 เปิดใบงานครบทั้ง 10 หน่วยแล้ว', 'success');
        render();
      });
    }
    const btnWsAllLock = document.getElementById('btn-ws-lock-all');
    if (btnWsAllLock) {
      btnWsAllLock.addEventListener('click', () => {
        CurriculumData.WORKSHEETS.forEach((w) => AcademyDB.adminToggleWorksheet(w.id, false));
        PixelSound.click();
        App.toast('🔒 ล็อกใบงานทั้ง 10 หน่วยแล้ว', 'gold');
        render();
      });
    }
    body.querySelectorAll('.btn-tog-qz').forEach((b) => {
      b.addEventListener('click', () => {
        AcademyDB.adminToggleQuiz(b.dataset.qkey, b.dataset.on !== '1');
        PixelSound.click();
        render();
      });
    });
    document.getElementById('btn-tog-selfreg').addEventListener('click', () => {
      AcademyDB.adminUpdateSettings({ allowSelfRegister: !settings.allowSelfRegister });
      PixelSound.click();
      render();
    });
    document.getElementById('btn-adm-save-pin').addEventListener('click', () => {
      const np = document.getElementById('adm-new-pin').value.trim();
      if (AcademyDB.adminSetAdminPin(np)) {
        PixelSound.install();
        App.toast('🔑 เปลี่ยนรหัสผ่านครูเรียบร้อยแล้ว', 'success');
        document.getElementById('adm-new-pin').value = '';
      } else {
        App.toast('กรุณากรอกรหัสอย่างน้อย 4 ตัวอักษร', 'error');
      }
    });
  }

  // ==================== TAB 3: GRADE WORKSHEETS ====================
  function renderGradingTab(body) {
    const students = AcademyDB.adminGetAllStudents();
    const submissions = [];
    students.forEach((stu) => {
      const wsMap = (stu.progress && stu.progress.worksheets) || {};
      Object.values(wsMap).forEach((sub) => {
        const def = CurriculumData.WORKSHEETS.find((w) => w.id === sub.wsId);
        if (def) submissions.push({ stu, sub, def });
      });
    });

    body.innerHTML = `
      <div class="px-box admin-card">
        <h3>📝 ตรวจใบงานนักศึกษา (${submissions.length} รายการที่ส่งแล้ว)</h3>
        ${submissions.length === 0
          ? '<p style="color:var(--text-dim);margin-top:10px;">ยังไม่มีนักศึกษาส่งใบงานเข้ามาในระบบ</p>'
          : `<div class="grading-list">
              ${submissions.map(({ stu, sub, def }, i) => `
                <div class="grading-item px-inset">
                  <div class="case-card-top">
                    <strong>${def.num}: ${def.title} — ${stu.fullName} (${stu.studentId})</strong>
                    <span class="badge-pill">${sub.status === 'graded' ? `ตรวจแล้ว ${sub.teacherScore}/${def.maxScore}` : 'รอตรวจ'}</span>
                  </div>
                  <div class="grading-answers">
                    ${def.fields.map((f) => `<div><small style="color:var(--cyan);">${f.label}</small><p>${(sub.answers && sub.answers[f.id]) || '-'}</p></div>`).join('')}
                  </div>
                  <div class="admin-form-row" style="margin-top:8px;">
                    <input type="number" min="0" max="${def.maxScore}" class="px-input gr-score" data-idx="${i}" value="${sub.teacherScore ?? (sub.autoScore || 15)}" style="max-width:110px;" />
                    <input type="text" class="px-input gr-comment" data-idx="${i}" value="${sub.comment || ''}" placeholder="ความเห็น/คำแนะนำถึงนักศึกษา..." />
                    <button class="px-btn px-btn-success px-btn-sm btn-save-grade" data-sid="${stu.studentId}" data-wsid="${def.id}" data-idx="${i}">✅ ให้คะแนน</button>
                  </div>
                </div>
              `).join('')}
            </div>`
        }
      </div>
    `;

    body.querySelectorAll('.btn-save-grade').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = btn.dataset.idx;
        const sc = body.querySelector(`.gr-score[data-idx="${idx}"]`).value;
        const cm = body.querySelector(`.gr-comment[data-idx="${idx}"]`).value;
        AcademyDB.adminGradeWorksheet(btn.dataset.sid, btn.dataset.wsid, sc, cm, 'graded');
        PixelSound.install();
        App.toast('✅ บันทึกคะแนนตรวจใบงานแล้ว', 'success');
        render();
      });
    });
  }

  // ==================== TAB 4: QUIZ BANK EDITOR ====================
  function renderQuizBankTab(body) {
    const keys = [
      { k: 'pre', label: 'แบบทดสอบก่อนเรียน (Pre-Test)' },
      ...CurriculumData.CHAPTERS.map((c) => ({ k: c.id, label: `${c.code}: ${c.title}` })),
      { k: 'post', label: 'แบบทดสอบหลังเรียน (Post-Test)' }
    ];
    const qs = AcademyDB.getQuizQuestions(editQuizKey);

    body.innerHTML = `
      <div class="px-box admin-card">
        <div class="section-header" style="flex-wrap:wrap;gap:10px;">
          <h3>📚 จัดการคลังข้อสอบ (${qs.length} ข้อ)</h3>
          <select id="adm-q-select" class="px-select">
            ${keys.map((x) => `<option value="${x.k}" ${editQuizKey === x.k ? 'selected' : ''}>${x.label}</option>`).join('')}
          </select>
        </div>

        <div class="px-inset" style="padding:12px;margin-bottom:14px;">
          <h4 style="color:var(--cyan);margin-bottom:8px;">➕ เพิ่มข้อสอบใหม่เข้าชุดนี้</h4>
          <input type="text" id="nq-text" class="px-input" placeholder="คำถาม..." style="margin-bottom:6px;" />
          <div class="admin-grid-2" style="gap:6px;margin-bottom:6px;">
            <input type="text" id="nq-o0" class="px-input" placeholder="ตัวเลือก ก." />
            <input type="text" id="nq-o1" class="px-input" placeholder="ตัวเลือก ข." />
            <input type="text" id="nq-o2" class="px-input" placeholder="ตัวเลือก ค." />
            <input type="text" id="nq-o3" class="px-input" placeholder="ตัวเลือก ง." />
          </div>
          <div class="admin-form-row">
            <select id="nq-ans" class="px-select">
              <option value="0">เฉลย: ก.</option>
              <option value="1">เฉลย: ข.</option>
              <option value="2">เฉลย: ค.</option>
              <option value="3">เฉลย: ง.</option>
            </select>
            <input type="text" id="nq-exp" class="px-input" placeholder="คำอธิบายเฉลย..." />
            <button class="px-btn px-btn-primary" id="btn-nq-add">+ เพิ่มข้อสอบ</button>
          </div>
        </div>

        <div class="toggle-list">
          ${qs.map((q, idx) => `
            <div class="toggle-row px-inset">
              <div>
                <strong>${q.q}</strong><br/>
                <small style="color:var(--green);">เฉลย: ${q.opts[q.ans] || '-'}</small>
              </div>
              <button class="px-btn px-btn-xs px-btn-danger btn-del-q" data-qidx="${idx}">ลบ</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('adm-q-select').addEventListener('change', (e) => {
      editQuizKey = e.target.value;
      render();
    });
    document.getElementById('btn-nq-add').addEventListener('click', () => {
      const q = document.getElementById('nq-text').value.trim();
      const opts = [0, 1, 2, 3].map((i) => document.getElementById('nq-o' + i).value.trim());
      const ans = Number(document.getElementById('nq-ans').value);
      const exp = document.getElementById('nq-exp').value.trim();
      if (!q || opts.some((o) => !o)) return App.toast('กรุณากรอกคำถามและตัวเลือกให้ครบทั้ง 4 ข้อ', 'error');
      AcademyDB.adminSaveCustomQuestion(editQuizKey, { q, opts, ans, exp });
      PixelSound.install();
      App.toast('✅ เพิ่มข้อสอบใหม่เรียบร้อยแล้ว', 'success');
      render();
    });
    body.querySelectorAll('.btn-del-q').forEach((b) => {
      b.addEventListener('click', () => {
        AcademyDB.adminDeleteCustomQuestion(editQuizKey, Number(b.dataset.qidx));
        PixelSound.click();
        render();
      });
    });
  }

  // ==================== TAB 5: CLOUD DATABASE (FIREBASE SETUP WIZARD) ====================
  function renderCloudTab(body) {
    const activeCfg = typeof AcademyDB.getActiveFirebaseConfig === 'function'
      ? AcademyDB.getActiveFirebaseConfig()
      : AcademyDB.getSavedFirebaseConfig();
    const status = typeof AcademyDB.getCloudStatus === 'function'
      ? AcademyDB.getCloudStatus()
      : { connected: AcademyDB.isCloudConnected(), source: 'local', projectId: null, lastSyncAt: null };
    const connected = status.connected;

    const sourceLabel = status.source === 'config_file'
      ? 'ไฟล์ js/firebase-config.js (ซิงก์อัตโนมัติทั้งห้องเรียน)'
      : status.source === 'local_storage'
        ? 'ค่าที่บันทึกในเครื่องนี้ (Admin Tab 5)'
        : 'ฐานข้อมูลในเครื่อง (Local Classroom DB)';

    const lastSyncLabel = status.lastSyncAt
      ? new Date(status.lastSyncAt).toLocaleTimeString('th-TH')
      : 'ยังไม่มีการซิงก์';

    body.innerHTML = `
      <div class="px-box admin-card">
        <h3>🧙‍♂️ Firebase Setup Wizard — เชื่อมต่อฐานข้อมูลกลาง Cloud Firestore</h3>

        <div class="px-inset" style="padding:12px;margin:10px 0 14px;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;">
          <div>
            <div>สถานะการเชื่อมต่อ: <strong class="${connected ? 'accent-green' : 'accent-gold'}">${connected ? `🟢 เชื่อมต่อแล้ว (${escapeHtml(status.projectId || 'Cloud Firestore')})` : '🟡 ยังไม่ได้เชื่อมต่อ Cloud (Local Mode)'}</strong></div>
            <small style="color:var(--text-dim);">แหล่งการตั้งค่า: ${sourceLabel} • ซิงก์ล่าสุด: ${lastSyncLabel}</small>
          </div>
          <span class="badge-pill">${connected ? '⚡ Real-time Sync ON' : '💾 Offline Local DB'}</span>
        </div>

        <div class="px-inset" style="padding:12px;margin-bottom:14px;font-size:13px;line-height:1.6;">
          <strong style="color:var(--cyan);">ขั้นตอนการตั้งค่า 4 ขั้นตอน (ฟรี Firebase Spark Plan):</strong>
          <ol style="margin:6px 0 0 18px;color:var(--text-dim);">
            <li>สร้างโปรเจกต์ที่ <strong>console.firebase.google.com</strong> และเพิ่ม Web App (<code>&lt;/&gt;</code>)</li>
            <li>เปิด <strong>Build → Firestore Database</strong> และวางกฎความปลอดภัยจากไฟล์ <code>firestore.rules</code></li>
            <li>คัดลอกโค้ด <code>firebaseConfig</code> (วางได้ทั้งแบบ <strong>JSON</strong> หรือ <strong>JS <code>const firebaseConfig = { ... };</code></strong>)</li>
            <li>กด <strong>🧪 ทดสอบการเชื่อมต่อ</strong> → <strong>☁️ บันทึก &amp; เชื่อมต่อ</strong> หรือกด <strong>📋 คัดลอกโค้ดสำหรับ js/firebase-config.js</strong> เพื่อเปิดใช้งานทั้งห้องเรียน</li>
          </ol>
        </div>

        <label for="adm-fb-json" style="display:block;font-size:13px;margin-bottom:6px;color:var(--cyan);">
          วางค่า <code>firebaseConfig</code> (รองรับทั้ง Raw JSON และโค้ด JavaScript จาก Firebase Console):
        </label>
        <textarea id="adm-fb-json" class="px-input" rows="8" placeholder='const firebaseConfig = {\n  apiKey: "AIzaSy...",\n  authDomain: "your-project.firebaseapp.com",\n  projectId: "your-project",\n  storageBucket: "your-project.firebasestorage.app",\n  messagingSenderId: "123456789012",\n  appId: "1:123456789012:web:abcdef"\n};'>${activeCfg ? JSON.stringify(activeCfg, null, 2) : ''}</textarea>

        <div id="fb-wizard-status" class="px-inset" style="padding:10px 12px;margin-top:10px;font-size:13px;display:none;"></div>

        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
          <button class="px-btn px-btn-gold" id="btn-fb-test">🧪 ทดสอบการเชื่อมต่อ</button>
          <button class="px-btn px-btn-primary" id="btn-fb-connect">☁️ บันทึก &amp; เชื่อมต่อ Firebase</button>
          <button class="px-btn" id="btn-fb-copy-config">📋 คัดลอกโค้ดสำหรับ js/firebase-config.js</button>
          <button class="px-btn px-btn-success" id="btn-fb-pull">🔄 ดึงข้อมูลล่าสุดจาก Cloud</button>
          <button class="px-btn px-btn-danger" id="btn-fb-disconnect">ยกเลิกการเชื่อมต่อ Cloud</button>
        </div>
      </div>
    `;

    const statusBox = document.getElementById('fb-wizard-status');
    function showWizardStatus(msg, ok) {
      if (!statusBox) return;
      statusBox.style.display = 'block';
      statusBox.style.color = ok ? 'var(--green)' : '#ff7b7b';
      statusBox.textContent = (ok ? '✅ ' : '❌ ') + msg;
    }

    document.getElementById('btn-fb-test').addEventListener('click', async () => {
      try {
        const cfg = parseFirebaseConfigInput(document.getElementById('adm-fb-json').value);
        showWizardStatus('กำลังทดสอบการเชื่อมต่อไปยัง Firebase Firestore...', true);
        const res = await AcademyDB.testFirebaseConfig(cfg);
        showWizardStatus(res.msg, res.ok);
        App.toast(res.msg, res.ok ? 'success' : 'error');
      } catch (e) {
        showWizardStatus('รูปแบบ Config ไม่ถูกต้อง: ' + e.message, false);
        App.toast('รูปแบบ Config ไม่ถูกต้อง: ' + e.message, 'error');
      }
    });

    document.getElementById('btn-fb-connect').addEventListener('click', () => {
      try {
        const cfg = parseFirebaseConfigInput(document.getElementById('adm-fb-json').value);
        const res = AcademyDB.saveFirebaseConfig(cfg);
        showWizardStatus(res.msg, res.ok);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        if (res.ok) render();
      } catch (e) {
        showWizardStatus('รูปแบบ Config ไม่ถูกต้อง: ' + e.message, false);
        App.toast('รูปแบบ Config ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', 'error');
      }
    });

    document.getElementById('btn-fb-copy-config').addEventListener('click', async () => {
      try {
        const raw = document.getElementById('adm-fb-json').value.trim();
        const cfg = raw ? parseFirebaseConfigInput(raw) : activeCfg;
        if (!cfg || !cfg.apiKey || !cfg.projectId) {
          throw new Error('กรุณาวางค่า firebaseConfig ที่มี apiKey และ projectId ก่อนคัดลอก');
        }
        const code = formatFirebaseConfigFile(cfg);
        const copied = await copyTextToClipboard(code);
        if (copied) {
          showWizardStatus('คัดลอกโค้ดสำหรับ js/firebase-config.js แล้ว! นำไปวางทับในไฟล์ js/firebase-config.js ได้เลย', true);
          App.toast('📋 คัดลอกโค้ดสำหรับ js/firebase-config.js สำเร็จ!', 'success');
        } else {
          showWizardStatus('เบราว์เซอร์ไม่อนุญาตให้คัดลอกอัตโนมัติ กรุณาคัดลอกจากช่องข้อความด้วยตนเอง', false);
        }
      } catch (e) {
        showWizardStatus(e.message, false);
        App.toast(e.message, 'error');
      }
    });

    document.getElementById('btn-fb-pull').addEventListener('click', async () => {
      await AcademyDB.pullFromCloud();
      App.toast('🔄 ซิงก์ข้อมูลจาก Cloud เรียบร้อย', 'success');
      render();
    });

    document.getElementById('btn-fb-disconnect').addEventListener('click', () => {
      const res = AcademyDB.saveFirebaseConfig(null);
      App.toast(res.msg, 'gold');
      render();
    });
  }

  function handleLiveSync() {
    if (!AcademyDB.isAdmin()) return;
    const adminView = document.getElementById('view-admin');
    if (!adminView || !adminView.classList.contains('active')) return;

    const body = document.getElementById('admin-body');
    const activeEl = document.activeElement;
    const isEditingField = !!(body && activeEl && body.contains(activeEl) &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT'));

    if (isEditingField) {
      // Avoid wiping unsaved form input; still update leaderboard live on Roster tab
      if (activeAdminTab === 'roster') {
        renderLeaderboard('adm-leaderboard-container');
      }
      return;
    }
    render();
  }

  function init() {
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        PixelSound.click();
        setTab(btn.dataset.atab);
      });
    });

    if (!syncListenerBound) {
      window.addEventListener('academy-db-sync', handleLiveSync);
      syncListenerBound = true;
    }
  }

  const api = { init, render, setTab, renderLeaderboard };
  window.AdminPanel = api;
  return api;
})();
