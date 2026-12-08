/* =========================================================
   APP CONTROLLER — PORTAL, DEMO/STUDENT/ADMIN MODES & NAVIGATION
   ========================================================= */
window.App = (function () {
  let heroTick = 0;

  function getProgress() {
    return AcademyDB.getActiveProgress();
  }

  function getDifficulty() {
    return getProgress().difficulty || 'normal';
  }

  function setDifficulty(d) {
    if (!PCData.DIFFICULTIES[d]) return;
    AcademyDB.saveActiveProgress((p) => { p.difficulty = d; });
    renderHomeStats();
    toast(`🎯 ปรับระดับความยากเป็น: ${PCData.DIFFICULTIES[d].name}`, 'gold');
  }

  function saveProgress(key, value) {
    AcademyDB.saveActiveProgress((p) => { p[key] = value; });
    refreshAllViews();
  }

  function recordBestTime(sec) {
    AcademyDB.saveActiveProgress((p) => {
      if (p.bestTimeSec === null || sec < p.bestTimeSec) p.bestTimeSec = sec;
    });
    refreshAllViews();
  }

  function recordBestScore(sc) {
    AcademyDB.saveActiveProgress((p) => {
      if (sc > (p.bestScore || 0)) p.bestScore = sc;
    });
    refreshAllViews();
  }

  function markMissionCleared(id) {
    AcademyDB.saveActiveProgress((p) => {
      if (!p.missionsCleared.includes(id)) p.missionsCleared.push(id);
    });
    unlockBadge('mission_1');
    if (getProgress().missionsCleared.length >= PCData.MISSIONS.length) {
      unlockBadge('mission_all');
    }
    refreshAllViews();
  }

  function markRepairCleared(id) {
    AcademyDB.saveActiveProgress((p) => {
      if (!p.repairsCleared.includes(id)) p.repairsCleared.push(id);
    });
    unlockBadge('repair_1');
    if (getProgress().repairsCleared.length >= PCData.TROUBLESHOOT_CASES.length) {
      unlockBadge('repair_all');
    }
    refreshAllViews();
  }

  function recordQuizScore(score) {
    AcademyDB.saveActiveProgress((p) => {
      if (score > p.quizBest) p.quizBest = score;
    });
    if (score >= 15) unlockBadge('quiz_pass');
    if (score >= PCData.QUIZ.length) unlockBadge('quiz_perfect');
    refreshAllViews();
  }

  function unlockBadge(id) {
    const p = getProgress();
    if (!p.badges.includes(id)) {
      AcademyDB.saveActiveProgress((pr) => { pr.badges.push(id); });
      const b = PCData.ACHIEVEMENTS.find((a) => a.id === id);
      if (b) toast(`🏆 ปลดล็อกเหรียญตรา: ${b.icon} ${b.title}!`, 'gold');
      refreshAllViews();
    }
  }

  function refreshAllViews() {
    renderHomeStats();
    if (window.Modes) Modes.refreshAll();
    if (window.LMS) {
      LMS.renderLessonsHub();
      LMS.renderWorksheetsHub();
    }
  }

  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function setActiveNav(viewKey) {
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === viewKey);
    });
  }

  function showView(viewId) {
    document.querySelectorAll('.view').forEach((v) => {
      v.classList.toggle('active', v.id === viewId);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function navigate(dest) {
    Workbench.stopTimer();
    if (dest === 'home' || dest === 'lessons') {
      setActiveNav('home');
      showView('view-home');
      renderHomeStats();
      LMS.renderLessonsHub();
    } else if (dest === 'simulator') {
      setActiveNav('simulator');
      showView('view-simulator');
      renderHomeStats();
    } else if (dest === 'worksheets') {
      setActiveNav('worksheets');
      showView('view-worksheets');
      LMS.renderWorksheetsHub();
    } else if (dest === 'admin') {
      if (!AcademyDB.isAdmin()) {
        openPortal('admin');
        return;
      }
      setActiveNav('admin');
      showView('view-admin');
      AdminUI.render();
    } else if (dest === 'tutorial') {
      setActiveNav('tutorial');
      showView('view-workbench');
      Workbench.start('tutorial');
    } else if (dest === 'challenge') {
      setActiveNav('challenge');
      showView('view-workbench');
      Workbench.start('challenge');
    } else if (dest === 'missions') {
      setActiveNav('missions');
      showView('view-missions');
      Modes.refreshAll();
    } else if (dest === 'troubleshoot') {
      setActiveNav('troubleshoot');
      showView('view-troubleshoot');
      Modes.refreshAll();
    } else if (dest === 'learn') {
      setActiveNav('learn');
      showView('view-learn');
    }
  }

  function openWorkbench(wbMode, payload) {
    if (wbMode === 'mission') setActiveNav('missions');
    else if (wbMode === 'troubleshoot') setActiveNav('troubleshoot');
    showView('view-workbench');
    Workbench.start(wbMode, payload);
  }

  function formatTime(s) {
    if (s === null || s === undefined) return '--:--';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  // ==================== PORTAL (DEMO / STUDENT LOGIN / TEACHER ADMIN) ====================
  function openPortal(initialTab = 'student') {
    const clsSel = document.getElementById('login-std-class');
    if (clsSel) {
      clsSel.innerHTML = AcademyDB.getClassrooms().map((c) => `<option value="${c.id}">${c.name}</option>`).join('');
    }
    document.getElementById('register-extra-fields').classList.add('hidden');
    setPortalTab(initialTab);
    document.getElementById('portal-modal').classList.remove('hidden');
  }

  function closePortal() {
    document.getElementById('portal-modal').classList.add('hidden');
  }

  function setPortalTab(tab) {
    document.querySelectorAll('.portal-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.ptab === tab);
      b.classList.toggle('px-btn-primary', b.dataset.ptab === tab);
    });
    document.querySelectorAll('.ptab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === 'ptab-' + tab);
    });
  }

  function syncSessionBanner() {
    const sess = AcademyDB.getSession();
    const banner = document.getElementById('demo-banner');
    const switchBtn = document.getElementById('btn-portal-switch');
    if (banner) banner.classList.toggle('hidden', sess.role !== 'demo');
    if (switchBtn) {
      if (sess.role === 'demo') {
        switchBtn.textContent = '🎮 โหมดเดโม่';
      } else if (sess.role === 'student') {
        switchBtn.textContent = `👨‍🎓 ${sess.studentId}`;
      } else {
        switchBtn.textContent = '🛠️ ครูผู้สอน';
      }
    }
  }

  // ==================== MASTERY & REPORT / CERTIFICATE ====================
  function computeMastery() {
    const progress = getProgress();
    let mastery = 0;
    if (progress.tutorialDone) mastery += 20;
    if (progress.bestTimeSec !== null) mastery += 20;
    mastery += Math.round((progress.missionsCleared.length / PCData.MISSIONS.length) * 20);
    mastery += Math.round((progress.repairsCleared.length / PCData.TROUBLESHOOT_CASES.length) * 20);
    mastery += Math.round((progress.quizBest / PCData.QUIZ.length) * 20);
    return Math.min(100, mastery);
  }

  function computeReportData() {
    const progress = getProgress();
    const sess = AcademyDB.getSession();
    const mastery = computeMastery();
    const overallGrade = mastery >= 90 ? 'S' : mastery >= 75 ? 'A' : mastery >= 55 ? 'B' : mastery >= 35 ? 'C' : 'D';
    const stdName = sess.role === 'student' ? sess.studentName : (progress.student && progress.student.name) || '';
    const stdId = sess.role === 'student' ? sess.studentId : (progress.student && progress.student.stdId) || '';
    const stdRoom = sess.role === 'student' ? sess.classroomName : (progress.student && progress.student.room) || '';
    const diffObj = PCData.DIFFICULTIES[getDifficulty()] || PCData.DIFFICULTIES.normal;

    const rawSeed = `${stdName}|${stdId}|${mastery}|${progress.quizBest}|${progress.missionsCleared.length}|${progress.repairsCleared.length}|${progress.bestTimeSec || 0}`;
    let hash = 2166136261;
    for (let i = 0; i < rawSeed.length; i++) {
      hash ^= rawSeed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const verifyCode = 'PX-' + (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
    const now = new Date();
    const dateStr = now.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });

    return {
      studentName: stdName,
      studentId: stdId,
      studentRoom: stdRoom,
      difficultyLabel: diffObj.badge,
      difficultyName: diffObj.name,
      mastery,
      overallGrade,
      tutorialText: progress.tutorialDone ? 'ผ่านครบ 12 ขั้นตอน ✓' : 'ยังไม่ครบ',
      tutorialShort: progress.tutorialDone ? 'ผ่าน ✓' : 'ยังไม่จบ',
      challengeText: progress.bestTimeSec !== null
        ? `สถิติ ${formatTime(progress.bestTimeSec)} (คะแนนสูงสุด ${progress.bestScore || 100}/100)`
        : 'ยังไม่มีสถิติ',
      bestTimeText: formatTime(progress.bestTimeSec),
      missionsText: `${progress.missionsCleared.length} / ${PCData.MISSIONS.length} ภารกิจ`,
      missionsShort: `${progress.missionsCleared.length}/${PCData.MISSIONS.length}`,
      repairsText: `${progress.repairsCleared.length} / ${PCData.TROUBLESHOOT_CASES.length} เคส`,
      repairsShort: `${progress.repairsCleared.length}/${PCData.TROUBLESHOOT_CASES.length}`,
      quizShort: `${progress.quizBest}/${PCData.QUIZ.length}`,
      badgesText: `${progress.badges.length} / ${PCData.ACHIEVEMENTS.length} เหรียญ`,
      verifyCode,
      dateStr
    };
  }

  function renderReportModalContent() {
    const data = computeReportData();
    const summaryBox = document.getElementById('report-summary-box');
    if (summaryBox) {
      summaryBox.innerHTML = `
        <div class="report-metric"><small>ความก้าวหน้ารวม</small><strong>${data.mastery}% (${data.overallGrade})</strong></div>
        <div class="report-metric"><small>โหมดฝึกสอน</small><strong>${data.tutorialShort}</strong></div>
        <div class="report-metric"><small>จับเวลาดีที่สุด</small><strong>${data.bestTimeText}</strong></div>
        <div class="report-metric"><small>ภารกิจ / ซ่อม</small><strong>${data.missionsShort} • ${data.repairsShort}</strong></div>
        <div class="report-metric"><small>แบบทดสอบ</small><strong>${data.quizShort}</strong></div>
      `;
    }
    PixelArt.drawCertificate(document.getElementById('cert-canvas'), data);
  }

  function openReportModal() {
    const d = computeReportData();
    document.getElementById('inp-std-name').value = d.studentName || '';
    document.getElementById('inp-std-id').value = d.studentId || '';
    document.getElementById('inp-std-room').value = d.studentRoom || '';
    renderReportModalContent();
    document.getElementById('report-modal').classList.remove('hidden');
  }

  function closeReportModal() {
    document.getElementById('report-modal').classList.add('hidden');
  }

  function saveStudentProfile() {
    const name = document.getElementById('inp-std-name').value.trim();
    const stdId = document.getElementById('inp-std-id').value.trim();
    const room = document.getElementById('inp-std-room').value.trim();
    AcademyDB.saveActiveProgress((p) => { p.student = { name, stdId, room }; });
    if (name || stdId) unlockBadge('cert_export');
    renderHomeStats();
    renderReportModalContent();
    PixelSound.install();
    toast(AcademyDB.isDemo() ? '🎮 บันทึกชั่วคราวสำหรับพรีวิวเกียรติบัตร (โหมดเดโม่)' : '💾 บันทึกข้อมูลผู้เรียนเรียบร้อยแล้ว', 'success');
  }

  function exportCertificatePng() {
    const canvas = document.getElementById('cert-canvas');
    if (!canvas) return;
    renderReportModalContent();
    const d = computeReportData();
    const slug = (d.studentId || d.studentName || 'Student').replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_');
    const a = document.createElement('a');
    a.download = `PCBuilder_Certificate_${slug}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    unlockBadge('cert_export');
    PixelSound.bootSuccess();
    toast('🖼️ ดาวน์โหลดเกียรติบัตร PNG สำเร็จ!', 'success');
  }

  function exportScoreCsv() {
    const d = computeReportData();
    const progress = getProgress();
    const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const headers = [
      'StudentID', 'Name', 'ClassRoom', 'Difficulty',
      'TutorialDone', 'BestChallengeTime', 'BestChallengeScore',
      'MissionsCleared', 'RepairsCleared', 'QuizBest',
      'MasteryPercent', 'OverallGrade', 'BadgesCount', 'VerifyCode', 'Date'
    ];
    const row = [
      d.studentId || '-', d.studentName || '-', d.studentRoom || '-', d.difficultyLabel,
      progress.tutorialDone ? 'PASS' : 'INCOMPLETE', d.bestTimeText, progress.bestScore || 0,
      d.missionsShort, d.repairsShort, d.quizShort, d.mastery + '%', d.overallGrade,
      d.badgesText, d.verifyCode, d.dateStr
    ];
    const csv = headers.map(esc).join(',') + '\r\n' + row.map(esc).join(',') + '\r\n';
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (d.studentId || d.studentName || 'Student').replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_');
    a.href = url;
    a.download = `PCBuilder_Score_${slug}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    unlockBadge('cert_export');
    PixelSound.install();
    toast('📊 ดาวน์โหลดไฟล์คะแนน CSV สำเร็จ!', 'success');
  }

  function copyScoreSummary() {
    const d = computeReportData();
    const progress = getProgress();
    const summary = [
      '=== PC BUILDER ACADEMY — ใบรายงานผลคะแนน ===',
      `ผู้เรียน: ${d.studentName || 'ยังไม่ระบุชื่อ'} | รหัส: ${d.studentId || '-'} | ห้อง: ${d.studentRoom || '-'}`,
      `ระดับความยาก: ${d.difficultyName}`,
      `ความก้าวหน้ารวม: ${d.mastery}% (เกรดรวม: ${d.overallGrade})`,
      `1. โหมดฝึกสอน 12 ขั้นตอน: ${d.tutorialShort}`,
      `2. โหมดทดสอบจับเวลา: ${d.bestTimeText} (คะแนนสูงสุด: ${progress.bestScore || 0}/100)`,
      `3. ภารกิจจัดสเปก: ${d.missionsShort}`,
      `4. ศูนย์ซ่อม & BIOS: ${d.repairsShort}`,
      `5. แบบทดสอบวัดผล: ${d.quizShort}`,
      `เหรียญตรา: ${d.badgesText} | รหัสตรวจสอบ: ${d.verifyCode}`,
      `วันที่: ${d.dateStr}`
    ].join('\n');

    const onCopied = () => {
      unlockBadge('cert_export');
      PixelSound.install();
      toast('📋 คัดลอกผลคะแนนส่งครูเรียบร้อยแล้ว!', 'success');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summary).then(onCopied).catch(() => fallbackCopy(summary, onCopied));
    } else {
      fallbackCopy(summary, onCopied);
    }
  }

  function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    if (cb) cb();
  }

  function printReport() {
    renderReportModalContent();
    unlockBadge('cert_export');
    window.print();
  }

  function renderHomeStats() {
    const progress = getProgress();
    const sess = AcademyDB.getSession();
    const mastery = computeMastery();

    syncSessionBanner();
    document.getElementById('home-mastery-text').textContent = mastery + '%';
    document.getElementById('home-mastery-bar').style.width = mastery + '%';

    document.getElementById('stat-tutorial').textContent = progress.tutorialDone ? 'ผ่านแล้ว ✓' : 'ยังไม่จบ';
    document.getElementById('stat-best-time').textContent = formatTime(progress.bestTimeSec);
    document.getElementById('stat-missions').textContent = `${progress.missionsCleared.length}/${PCData.MISSIONS.length}`;
    document.getElementById('stat-repairs').textContent = `${progress.repairsCleared.length}/${PCData.TROUBLESHOOT_CASES.length}`;
    document.getElementById('stat-quiz').textContent = `${progress.quizBest}/${PCData.QUIZ.length}`;

    const chQuizEl = document.getElementById('stat-chapters-quiz');
    if (chQuizEl && window.CurriculumData) {
      const chDone = CurriculumData.CHAPTERS.filter((ch) => progress.chapterQuizzes && progress.chapterQuizzes[ch.id]).length;
      chQuizEl.textContent = `${chDone}/${CurriculumData.CHAPTERS.length}`;
    }
    const wsStatEl = document.getElementById('stat-worksheets');
    if (wsStatEl && window.CurriculumData) {
      const wsDone = CurriculumData.WORKSHEETS.filter((w) => progress.worksheets && progress.worksheets[w.id]).length;
      wsStatEl.textContent = `${wsDone}/${CurriculumData.WORKSHEETS.length}`;
    }

    const stdLabel = document.getElementById('home-student-label');
    if (stdLabel) {
      if (sess.role === 'student') {
        stdLabel.innerHTML = `👨‍🎓 นักศึกษา: <strong>${sess.studentName}</strong> (รหัส ${sess.studentId} • ${sess.classroomName})`;
      } else if (sess.role === 'admin') {
        stdLabel.innerHTML = `🛠️ สถานะ: <strong>${sess.studentName}</strong> (โหมดผู้ดูแลระบบหลังบ้าน)`;
      } else {
        stdLabel.innerHTML = `🎮 สถานะ: <strong>โหมดเดโม่ (ทดลองเล่น)</strong> — ไม่บันทึกลงฐานข้อมูล`;
      }
    }

    const diffSel = document.getElementById('select-difficulty');
    if (diffSel) diffSel.value = getDifficulty();

    const grid = document.getElementById('home-badges-grid');
    grid.innerHTML = '';
    PCData.ACHIEVEMENTS.forEach((a) => {
      const unlocked = progress.badges.includes(a.id);
      const item = document.createElement('div');
      item.className = 'badge-item' + (unlocked ? ' unlocked' : '');
      item.innerHTML = `
        <span class="badge-emoji">${a.icon}</span>
        <div class="badge-meta">
          <h4>${a.title}</h4>
          <p>${a.desc}</p>
        </div>
      `;
      grid.appendChild(item);
    });
  }

  function init() {
    AcademyDB.initCloud();

    PixelArt.drawIconSprite(document.getElementById('logo-sprite'), 'logo');
    document.querySelectorAll('.mode-sprite').forEach((c) => {
      PixelArt.drawIconSprite(c, c.dataset.sprite);
    });

    // Mobile navigation drawer toggle
    const mobileNavBtn = document.getElementById('btn-mobile-nav');
    const topNav = document.getElementById('top-nav');
    function closeMobileNav() {
      if (topNav) topNav.classList.remove('nav-open');
      if (mobileNavBtn) {
        mobileNavBtn.setAttribute('aria-expanded', 'false');
        mobileNavBtn.textContent = '☰ เมนู';
      }
    }
    if (mobileNavBtn && topNav) {
      mobileNavBtn.addEventListener('click', () => {
        PixelSound.click();
        const isOpen = topNav.classList.toggle('nav-open');
        mobileNavBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        mobileNavBtn.textContent = isOpen ? '✖ ปิดเมนู' : '☰ เมนู';
      });
    }

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        PixelSound.click();
        closeMobileNav();
        navigate(btn.dataset.view);
      });
    });

    document.getElementById('btn-home-logo').addEventListener('click', () => {
      PixelSound.click();
      closeMobileNav();
      navigate('home');
    });

    document.querySelectorAll('[data-goto]').forEach((el) => {
      el.addEventListener('click', () => {
        PixelSound.click();
        navigate(el.dataset.goto);
      });
    });

    // Portal / Auth controls
    document.getElementById('btn-portal-switch').addEventListener('click', () => { PixelSound.click(); openPortal('student'); });
    document.getElementById('btn-demo-to-login').addEventListener('click', () => { PixelSound.click(); openPortal('student'); });
    document.getElementById('btn-portal-close').addEventListener('click', () => { PixelSound.click(); closePortal(); });
    document.querySelectorAll('.portal-tab').forEach((btn) => {
      btn.addEventListener('click', () => { PixelSound.click(); setPortalTab(btn.dataset.ptab); });
    });

    document.getElementById('btn-do-student-login').addEventListener('click', () => {
      const sid = document.getElementById('login-std-id').value;
      const pin = document.getElementById('login-std-pin').value;
      const name = document.getElementById('login-std-name').value;
      const cls = document.getElementById('login-std-class').value;
      const res = AcademyDB.loginStudent(sid, pin, name, cls);
      if (!res.ok) {
        PixelSound.error();
        if (res.needRegister) {
          document.getElementById('register-extra-fields').classList.remove('hidden');
        }
        toast(res.msg, 'error');
        return;
      }
      PixelSound.bootSuccess();
      closePortal();
      toast(`✅ ยินดีต้อนรับ ${res.session.studentName} (${res.session.studentId})! ระบบจะบันทึกคะแนนลงฐานข้อมูลอัตโนมัติ`, 'success');
      refreshAllViews();
      navigate('home');
    });

    document.getElementById('btn-do-demo-enter').addEventListener('click', () => {
      AcademyDB.enterDemoMode();
      PixelSound.click();
      closePortal();
      toast('🎮 เข้าสู่โหมดเดโม่แล้ว (ทดลองเล่นได้เต็มที่ ไม่บันทึกลงฐานข้อมูล)', 'gold');
      refreshAllViews();
      navigate('home');
    });

    document.getElementById('btn-do-admin-login').addEventListener('click', () => {
      const pin = document.getElementById('login-admin-pin').value;
      const res = AcademyDB.loginAdmin(pin);
      if (!res.ok) {
        PixelSound.error();
        toast(res.msg, 'error');
        return;
      }
      PixelSound.bootSuccess();
      closePortal();
      toast('🛠️ เข้าสู่ระบบหลังบ้านครูผู้สอนสำเร็จ!', 'success');
      refreshAllViews();
      navigate('admin');
    });

    // Difficulty selector
    const diffSel = document.getElementById('select-difficulty');
    if (diffSel) {
      diffSel.value = getDifficulty();
      diffSel.addEventListener('change', (e) => {
        PixelSound.click();
        setDifficulty(e.target.value);
      });
    }

    // Report modal triggers
    document.getElementById('btn-open-report').addEventListener('click', () => { PixelSound.click(); openReportModal(); });
    document.getElementById('btn-home-report').addEventListener('click', () => { PixelSound.click(); openReportModal(); });
    document.getElementById('btn-report-close').addEventListener('click', () => { PixelSound.click(); closeReportModal(); });
    document.getElementById('btn-save-student').addEventListener('click', saveStudentProfile);
    document.getElementById('btn-export-png').addEventListener('click', exportCertificatePng);
    document.getElementById('btn-export-csv').addEventListener('click', exportScoreCsv);
    document.getElementById('btn-export-copy').addEventListener('click', copyScoreSummary);
    document.getElementById('btn-export-print').addEventListener('click', printReport);

    // Top Theme, Audio & Effect controls
    const THEME_KEY = 'pc_academy_theme';
    const btnTheme = document.getElementById('btn-theme');
    function applyTheme(theme, silent) {
      const next = theme === 'light' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      if (btnTheme) {
        btnTheme.textContent = next === 'light' ? '☀️ โหมดสว่าง' : '🌙 โหมดมืด';
        btnTheme.title = next === 'light' ? 'สลับเป็นโหมดมืด' : 'สลับเป็นโหมดสว่าง';
      }
      if (!silent) {
        toast(next === 'light' ? '☀️ เปลี่ยนเป็นโหมดสว่างแล้ว' : '🌙 เปลี่ยนเป็นโหมดมืดแล้ว', 'info');
      }
    }
    const savedTheme = (() => { try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } })();
    applyTheme(savedTheme || 'dark', true);
    if (btnTheme) {
      btnTheme.addEventListener('click', () => {
        PixelSound.click();
        const cur = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
        applyTheme(cur === 'light' ? 'dark' : 'light', false);
      });
    }

    const btnSfx = document.getElementById('btn-sfx');
    btnSfx.addEventListener('click', () => {
      const on = PixelSound.toggleSfx();
      btnSfx.textContent = on ? '🔊 SFX' : '🔇 SFX';
      btnSfx.classList.toggle('off', !on);
    });

    const btnBgm = document.getElementById('btn-bgm');
    btnBgm.classList.add('off');
    btnBgm.addEventListener('click', () => {
      const on = PixelSound.toggleBgm();
      btnBgm.textContent = on ? '🎵 BGM ON' : '🎵 BGM';
      btnBgm.classList.toggle('off', !on);
    });

    const btnCrt = document.getElementById('btn-crt');
    btnCrt.classList.add('off');
    btnCrt.addEventListener('click', () => {
      PixelSound.click();
      const on = document.body.classList.toggle('crt-on');
      btnCrt.classList.toggle('off', !on);
    });

    // Reset current user progress
    document.getElementById('btn-reset-save').addEventListener('click', () => {
      if (confirm('ต้องการรีเซ็ตความก้าวหน้าและเหรียญตราของเซสชันนี้หรือไม่?')) {
        PixelSound.error();
        if (AcademyDB.isDemo()) {
          AcademyDB.enterDemoMode();
        } else {
          AcademyDB.saveActiveProgress((p) => {
            p.tutorialDone = false;
            p.bestTimeSec = null;
            p.bestScore = 0;
            p.missionsCleared = [];
            p.repairsCleared = [];
            p.quizBest = 0;
            p.badges = [];
          });
        }
        refreshAllViews();
        toast('รีเซ็ตข้อมูลความก้าวหน้าเรียบร้อยแล้ว', 'gold');
      }
    });

    Workbench.init();
    Modes.init();
    LMS.init();
    AdminUI.init();
    refreshAllViews();

    // Open Login/Demo Portal on startup so students choose Student ID Login or Demo Mode right away!
    openPortal('student');

    const heroCanvas = document.getElementById('hero-pc-canvas');
    function heroLoop() {
      heroTick++;
      const simView = document.getElementById('view-simulator');
      if (heroCanvas && simView && simView.classList.contains('active')) {
        PixelArt.drawHeroPC(heroCanvas, heroTick);
      }
      requestAnimationFrame(heroLoop);
    }
    requestAnimationFrame(heroLoop);
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    navigate,
    openWorkbench,
    openPortal,
    toast,
    getProgress,
    getDifficulty,
    setDifficulty,
    saveProgress,
    recordBestTime,
    recordBestScore,
    markMissionCleared,
    markRepairCleared,
    recordQuizScore,
    unlockBadge
  };
})();

