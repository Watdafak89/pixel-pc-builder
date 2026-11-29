/* =========================================================
   TEACHER ADMIN BACKOFFICE DASHBOARD (js/admin.js)
   Manage Students/Classrooms, Unlock Chapters/Quizzes,
   Grade Worksheets, Edit Quiz Bank, Export Excel CSV & Cloud Sync
   ========================================================= */
window.AdminUI = (function () {
  let activeAdminTab = 'roster';
  let filterClassId = 'ALL';
  let editQuizKey = 'ch1';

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

  // ==================== TAB 5: CLOUD DATABASE (FIREBASE) ====================
  function renderCloudTab(body) {
    const saved = AcademyDB.getSavedFirebaseConfig();
    const connected = AcademyDB.isCloudConnected();
    body.innerHTML = `
      <div class="px-box admin-card">
        <h3>☁️ เชื่อมต่อฐานข้อมูลออนไลน์ (Firebase Cloud Firestore)</h3>
        <p style="color:var(--text-dim);margin:6px 0 12px;">
          สถานะปัจจุบัน: <strong class="${connected ? 'accent-green' : 'accent-gold'}">${connected ? '🟢 เชื่อมต่อ Firebase Cloud Firestore แล้ว (ซิงก์ข้ามเครื่องอัตโนมัติ)' : '🟡 ใช้ฐานข้อมูลในเครื่อง (Local Classroom DB)'}</strong>
        </p>
        <p style="font-size:13px;color:var(--text-dim);margin-bottom:10px;">
          หากต้องการให้นักศึกษาทุกคนในห้องปฏิบัติการส่งงานเข้าฐานข้อมูลกลางพร้อมกัน ให้สร้างโปรเจคฟรีที่ <strong>console.firebase.google.com</strong> (เปิด Cloud Firestore) แล้ววางโค้ด JSON ของ <code>firebaseConfig</code> ด้านล่าง:
        </p>
        <textarea id="adm-fb-json" class="px-input" rows="7" placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'>${saved ? JSON.stringify(saved, null, 2) : ''}</textarea>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button class="px-btn px-btn-primary" id="btn-fb-connect">☁️ บันทึก & เชื่อมต่อ Firebase</button>
          <button class="px-btn px-btn-success" id="btn-fb-pull">🔄 ดึงข้อมูลล่าสุดจาก Cloud</button>
          <button class="px-btn px-btn-danger" id="btn-fb-disconnect">ยกเลิกการเชื่อมต่อ Cloud</button>
        </div>
      </div>
    `;

    document.getElementById('btn-fb-connect').addEventListener('click', () => {
      try {
        const cfg = JSON.parse(document.getElementById('adm-fb-json').value.trim());
        const res = AcademyDB.saveFirebaseConfig(cfg);
        App.toast(res.msg, res.ok ? 'success' : 'error');
        render();
      } catch (e) {
        App.toast('รูปแบบ JSON ไม่ถูกต้อง กรุณาตรวจสอบเครื่องหมายคำพูด', 'error');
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

  function init() {
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        PixelSound.click();
        setTab(btn.dataset.atab);
      });
    });
  }

  return { init, render, setTab };
})();
