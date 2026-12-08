/* =========================================================
   LMS MODULE — 10-CHAPTER PRESENTER MODE, CHAPTER QUIZZES
   (PRE/CH1-CH10/POST) & 10 INTERACTIVE DIGITAL WORKSHEETS
   ========================================================= */
window.LMS = (function () {
  let activeChapter = null;
  let slideIdx = 0;
  let answerRevealed = false;
  let activeQuizKey = null;
  let quizQuestions = [];
  let qIdx = 0;
  let qScore = 0;
  let qAnswered = false;
  let activeWorksheetId = null;
  let presFontScale = 100;
  let presDrawEnabled = false;
  let presIsDrawing = false;
  let presLastPt = null;
  let lastRenderedSlideKey = '';

  // ==================== LESSONS & PRESENTER HUB ====================
  function renderLessonsHub() {
    const grid = document.getElementById('lms-chapters-grid');
    if (!grid) return;
    const settings = AcademyDB.getSettings();
    const prog = AcademyDB.getActiveProgress();
    const isAdmin = AcademyDB.isAdmin();

    // Update Pre-Test / Post-Test summary buttons
    const preRec = prog.chapterQuizzes && prog.chapterQuizzes.pre;
    const postRec = prog.chapterQuizzes && prog.chapterQuizzes.post;
    const preEl = document.getElementById('lms-pre-status');
    const postEl = document.getElementById('lms-post-status');
    if (preEl) preEl.textContent = preRec ? `คะแนนสูงสุด: ${preRec.score}/${preRec.total}` : 'ยังไม่ได้ทำ';
    if (postEl) postEl.textContent = postRec ? `คะแนนสูงสุด: ${postRec.score}/${postRec.total}` : 'ยังไม่ได้ทำ';

    grid.innerHTML = '';
    CurriculumData.CHAPTERS.forEach((ch) => {
      const unlocked = isAdmin || (settings.unlockedChapters && settings.unlockedChapters[ch.id] !== false);
      const quizRec = prog.chapterQuizzes && prog.chapterQuizzes[ch.id];
      const ws = CurriculumData.WORKSHEETS.find((w) => w.chapterId === ch.id);
      const wsEnabled = isAdmin || !ws || !settings.worksheetEnabled || settings.worksheetEnabled[ws.id] !== false;
      const wsUnlocked = unlocked && wsEnabled;
      const wsRec = ws && prog.worksheets && prog.worksheets[ws.id];

      const card = document.createElement('article');
      card.className = 'chapter-card px-box' + (unlocked ? '' : ' locked');
      card.innerHTML = `
        <div class="ch-top">
          <div class="ch-top-left">
            <span class="badge-pill">${ch.code}</span>
            <span class="ch-topic-count">${ch.slides.length} หัวข้อ</span>
          </div>
          <span class="ch-lock-tag ${unlocked ? 'open' : 'closed'}">${unlocked ? '🔓 เปิดเรียนแล้ว' : '🔒 ครูยังไม่เปิดบทนี้'}</span>
        </div>
        <div class="ch-head">
          <canvas class="hd-canvas ch-sprite" width="72" height="72"></canvas>
          <div>
            <h3>${ch.title}</h3>
            <p>${ch.desc}</p>
          </div>
        </div>
        <div class="ch-status-row">
          <span>✅ ควิซบท: <strong class="${quizRec && quizRec.score >= ch.passScore ? 'accent-green' : 'accent-gold'}">${quizRec ? `${quizRec.score}/${quizRec.total}` : 'ยังไม่ทำ'}</strong></span>
          <span>📝 ใบงาน: <strong class="${!wsEnabled ? 'accent-red' : wsRec ? (wsRec.status === 'graded' ? 'accent-green' : 'accent-cyan') : ''}">${!wsEnabled ? '🔒 ครูล็อกไว้' : wsRec ? (wsRec.status === 'graded' ? `ตรวจแล้ว (${wsRec.teacherScore}/${ws.maxScore})` : 'ส่งแล้ว') : 'ยังไม่ส่ง'}</strong></span>
        </div>
        <div class="ch-actions">
          <button class="px-btn px-btn-primary px-btn-sm btn-ch-read" ${unlocked ? '' : 'disabled'}>📖 อ่านเนื้อหา</button>
          <button class="px-btn px-btn-sm btn-ch-present" ${unlocked ? '' : 'disabled'}>📽️ สอน/สไลด์</button>
          <button class="px-btn px-btn-sm btn-ch-ws" ${wsUnlocked ? '' : 'disabled'}>${wsEnabled ? '📝 ใบงาน' : '🔒 ใบงานล็อก'}</button>
          <button class="px-btn px-btn-gold px-btn-sm btn-ch-quiz" ${unlocked ? '' : 'disabled'}>✅ ควิซ</button>
        </div>
      `;
      PixelArt.drawIconSprite(card.querySelector('canvas'), ch.sprite);

      card.querySelector('.btn-ch-read').addEventListener('click', () => {
        PixelSound.click();
        openLessonReader(ch.id);
      });
      card.querySelector('.btn-ch-present').addEventListener('click', () => {
        PixelSound.click();
        openPresenter(ch.id);
      });
      card.querySelector('.btn-ch-ws').addEventListener('click', () => {
        PixelSound.click();
        if (ws) openWorksheet(ws.id);
      });
      card.querySelector('.btn-ch-quiz').addEventListener('click', () => {
        PixelSound.click();
        openChapterQuiz(ch.id, `${ch.code}: ${ch.title}`);
      });

      grid.appendChild(card);
    });
  }

  // ==================== LESSON READER (FULL TEXTBOOK VIEW) ====================
  let readerChapter = null;

  function openLessonReader(chapterId) {
    const ch = CurriculumData.CHAPTERS.find((c) => c.id === chapterId);
    if (!ch) return;
    readerChapter = ch;
    document.getElementById('reader-badge').textContent = `${ch.code} • เอกสารประกอบการเรียน`;
    document.getElementById('reader-title').textContent = ch.title;
    document.getElementById('reader-desc').textContent = ch.desc;

    const body = document.getElementById('reader-body');
    const res = CurriculumData.CHAPTER_RESOURCES && CurriculumData.CHAPTER_RESOURCES[ch.id];

    const figureHtml = res && res.image ? `
      <figure class="reader-figure">
        <img src="${res.image}" alt="${ch.title}" class="reader-diagram-img" loading="lazy" />
        <figcaption class="reader-caption">🖼️ ${res.caption || ch.title}</figcaption>
      </figure>
    ` : '';

    const sectionsHtml = ch.slides.map((s) => `
      <section class="reader-section">
        <h3>${s.title}</h3>
        ${s.subtitle ? `<p class="reader-sub">${s.subtitle}</p>` : ''}
        ${s.images && s.images.length ? `
          <div class="reader-img-grid ${s.images.length === 1 ? 'single' : ''}">
            ${s.images.map((im) => `
              <figure class="reader-img-card">
                <img src="${im.src}" alt="${im.caption || s.title}" loading="lazy" />
                ${im.caption ? `<figcaption>${im.caption}</figcaption>` : ''}
              </figure>
            `).join('')}
          </div>
        ` : ''}
        <ul class="reader-bullets">
          ${s.bullets.map((b) => `<li>${b}</li>`).join('')}
        </ul>
        ${s.callout ? `<div class="reader-callout">💡 <strong>ข้อควรจำ:</strong> ${s.callout}</div>` : ''}
        ${s.question ? `<div class="reader-qa"><strong>❓ ${s.question}</strong><br/><span class="accent-green">✅ แนวคำตอบ: ${s.answer || ''}</span></div>` : ''}
      </section>
    `).join('');

    const refsHtml = res && res.references && res.references.length ? `
      <section class="reader-section">
        <h3>🔗 แหล่งข้อมูลและลิงก์อ้างอิงเพิ่มเติม (References)</h3>
        <div class="reader-refs-list">
          ${res.references.map((r) => `
            <a class="reader-ref-link" href="${r.url}" target="_blank" rel="noopener noreferrer">
              <span class="reader-ref-badge">${r.source}</span>
              <span class="reader-ref-title">${r.title}</span>
              <span class="reader-ref-arrow">↗</span>
            </a>
          `).join('')}
        </div>
      </section>
    ` : '';

    const summaryHtml = `
      <section class="reader-section">
        <h3>📌 สรุปสาระสำคัญท้าย${ch.code}</h3>
        <p style="font-size:15px;line-height:1.7;margin-bottom:12px;">${ch.summary}</p>
        <h4 style="font-size:15px;color:var(--gold);margin-bottom:6px;">📖 คำศัพท์น่ารู้ประจำบท</h4>
        <div class="reader-glossary">
          ${ch.glossary.map((g) => `<span class="reader-gloss-tag">${g}</span>`).join('')}
        </div>
      </section>
    `;

    body.innerHTML = figureHtml + sectionsHtml + summaryHtml + refsHtml;
    body.scrollTop = 0;

    const btnRWs = document.getElementById('btn-reader-ws');
    if (btnRWs) {
      const settings = AcademyDB.getSettings();
      const ws = CurriculumData.WORKSHEETS.find((w) => w.chapterId === ch.id);
      const wsLocked = !AcademyDB.isAdmin() && ws && settings.worksheetEnabled && settings.worksheetEnabled[ws.id] === false;
      btnRWs.disabled = !!wsLocked;
      btnRWs.textContent = wsLocked ? '🔒 ใบงานบทนี้ถูกล็อก' : '📝 ทำใบงานบทนี้';
    }

    document.getElementById('lesson-reader-modal').classList.remove('hidden');
  }

  function closeLessonReader() {
    document.getElementById('lesson-reader-modal').classList.add('hidden');
  }

  // ==================== FULL-SCREEN CLASSROOM PRESENTER MODE ====================
  function buildSlidesForChapter(ch) {
    // Append Summary & Glossary slide automatically to match the textbook structure!
    return [
      ...ch.slides,
      {
        title: `สรุปสาระสำคัญท้าย${ch.code} & คำศัพท์น่ารู้`,
        subtitle: ch.title,
        sprite: ch.sprite,
        bullets: [
          `📌 สรุปสาระสำคัญ: ${ch.summary}`,
          ...ch.glossary.map((g) => `📖 คำศัพท์น่ารู้: ${g}`)
        ],
        callout: `พร้อมทดสอบความเข้าใจแล้ว! กดปุ่มทำใบงานหรือแบบทดสอบหลังเรียน${ch.code}ได้เลย`,
        question: 'กิจกรรมท้ายบท: ให้นักศึกษาทำใบงานและแบบทดสอบประจำบทเพื่อบันทึกคะแนนเข้าสู่ระบบ',
        answer: 'หากอยู่ในโหมดนักศึกษา คะแนนจะถูกบันทึกลงฐานข้อมูลอัตโนมัติ (โหมดเดโม่จะไม่บันทึกคะแนน)'
      }
    ];
  }

  function applyPresenterFontScale() {
    const win = document.getElementById('presenter-window');
    if (win) win.style.setProperty('--pres-scale', String(presFontScale / 100));
    const decBtn = document.getElementById('btn-pres-font-dec');
    const incBtn = document.getElementById('btn-pres-font-inc');
    if (decBtn) decBtn.disabled = presFontScale <= 85;
    if (incBtn) incBtn.disabled = presFontScale >= 145;
  }

  function resizeDrawCanvas(preserve = false) {
    const canvas = document.getElementById('pres-draw-canvas');
    const stage = document.getElementById('pres-stage') || (canvas ? canvas.parentElement : null);
    if (!canvas || !stage) return;
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    if (canvas.width === w && canvas.height === h) return;
    let snapshot = null;
    if (preserve && canvas.width > 0 && canvas.height > 0) {
      snapshot = document.createElement('canvas');
      snapshot.width = canvas.width;
      snapshot.height = canvas.height;
      snapshot.getContext('2d').drawImage(canvas, 0, 0);
    }
    canvas.width = w;
    canvas.height = h;
    if (snapshot) {
      canvas.getContext('2d').drawImage(snapshot, 0, 0, w, h);
    }
  }

  function clearDrawCanvas() {
    const canvas = document.getElementById('pres-draw-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function setDrawMode(enabled) {
    presDrawEnabled = !!enabled;
    presIsDrawing = false;
    presLastPt = null;
    const btn = document.getElementById('btn-pres-draw');
    const canvas = document.getElementById('pres-draw-canvas');
    if (btn) {
      btn.classList.toggle('active', presDrawEnabled);
      btn.classList.toggle('px-btn-gold', presDrawEnabled);
    }
    if (canvas) {
      canvas.classList.toggle('drawing-active', presDrawEnabled);
      if (presDrawEnabled) resizeDrawCanvas(true);
    }
  }

  function initPresenterDrawing() {
    const canvas = document.getElementById('pres-draw-canvas');
    if (!canvas) return;

    function getPt(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (canvas.width / Math.max(1, rect.width)),
        y: (e.clientY - rect.top) * (canvas.height / Math.max(1, rect.height))
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (!presDrawEnabled) return;
      e.preventDefault();
      resizeDrawCanvas(true);
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      presIsDrawing = true;
      presLastPt = getPt(e);
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.fillStyle = 'rgba(244, 63, 94, 0.72)';
      ctx.beginPath();
      ctx.arc(presLastPt.x, presLastPt.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!presDrawEnabled || !presIsDrawing || !presLastPt) return;
      e.preventDefault();
      const pt = getPt(e);
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
      ctx.shadowColor = 'rgba(251, 191, 36, 0.65)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(presLastPt.x, presLastPt.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      presLastPt = pt;
    });

    const stopDraw = () => {
      presIsDrawing = false;
      presLastPt = null;
    };
    canvas.addEventListener('pointerup', stopDraw);
    canvas.addEventListener('pointercancel', stopDraw);
    canvas.addEventListener('pointerleave', stopDraw);

    window.addEventListener('resize', () => {
      const modal = document.getElementById('presenter-modal');
      if (modal && !modal.classList.contains('hidden')) {
        resizeDrawCanvas(true);
      }
    });
  }

  function openPresenter(chapterId) {
    const ch = CurriculumData.CHAPTERS.find((c) => c.id === chapterId);
    if (!ch) return;
    activeChapter = ch;
    slideIdx = 0;
    answerRevealed = false;
    lastRenderedSlideKey = '';
    setDrawMode(false);
    applyPresenterFontScale();
    document.getElementById('presenter-modal').classList.remove('hidden');
    renderSlide();
    requestAnimationFrame(() => {
      resizeDrawCanvas(false);
      clearDrawCanvas();
    });
  }

  function closePresenter() {
    setDrawMode(false);
    clearDrawCanvas();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    document.getElementById('presenter-modal').classList.add('hidden');
  }

  function renderSlide() {
    if (!activeChapter) return;
    const slides = buildSlidesForChapter(activeChapter);
    const s = slides[slideIdx];
    const total = slides.length;

    document.getElementById('pres-chapter-tag').textContent = `${activeChapter.code} • ${activeChapter.title}`;
    document.getElementById('pres-slide-counter').textContent = `สไลด์ ${slideIdx + 1} / ${total}`;
    document.getElementById('pres-title').textContent = s.title;
    document.getElementById('pres-subtitle').textContent = s.subtitle || '';
    document.getElementById('pres-bullets').innerHTML = s.bullets.map((b) => `<li>${b}</li>`).join('');
    document.getElementById('pres-callout').textContent = '💡 ' + (s.callout || '');
    document.getElementById('pres-q-text').textContent = s.question || '';
    const ansEl = document.getElementById('pres-a-text');
    ansEl.textContent = '✅ เฉลย: ' + (s.answer || '');
    ansEl.classList.toggle('hidden', !answerRevealed);
    document.getElementById('btn-pres-reveal').textContent = answerRevealed ? '🙈 ซ่อนเฉลย' : '👁️ แสดงเฉลยคำตอบ';

    const spriteCanvas = document.getElementById('pres-sprite');
    const visualWrap = spriteCanvas ? spriteCanvas.parentElement : null;
    if (visualWrap) {
      let presImg = visualWrap.querySelector('.pres-slide-img');
      if (s.images && s.images.length) {
        if (!presImg) {
          presImg = document.createElement('img');
          presImg.className = 'pres-slide-img';
          visualWrap.insertBefore(presImg, spriteCanvas);
        }
        presImg.src = s.images[0].src;
        presImg.alt = s.images[0].caption || s.title;
        presImg.classList.remove('hidden');
        spriteCanvas.classList.add('hidden');
      } else {
        if (presImg) presImg.classList.add('hidden');
        spriteCanvas.classList.remove('hidden');
        PixelArt.drawIconSprite(spriteCanvas, s.sprite || activeChapter.sprite);
      }
    }

    document.getElementById('btn-pres-prev').disabled = slideIdx === 0;
    document.getElementById('btn-pres-next').disabled = slideIdx === total - 1;
    document.getElementById('btn-pres-demo').textContent = '🔧 ' + (activeChapter.demoLabel || 'สาธิตปฏิบัติการจริง');

    // Auto-clear highlighter ink when switching slides
    const slideKey = `${activeChapter.id}:${slideIdx}`;
    if (lastRenderedSlideKey !== slideKey) {
      lastRenderedSlideKey = slideKey;
      resizeDrawCanvas(false);
      clearDrawCanvas();
    }

    // Render clickable slide jump pills
    const jumpBar = document.getElementById('pres-jump-bar');
    if (jumpBar) {
      jumpBar.innerHTML = '';
      slides.forEach((sl, idx) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'pres-jump-pill' + (idx === slideIdx ? ' active' : '');
        pill.textContent = String(idx + 1);
        pill.title = sl.title || `สไลด์ ${idx + 1}`;
        pill.addEventListener('click', () => {
          if (idx === slideIdx) return;
          PixelSound.click();
          slideIdx = idx;
          answerRevealed = false;
          renderSlide();
        });
        jumpBar.appendChild(pill);
      });
    }
  }

  // ==================== CHAPTER QUIZ / PRE-TEST / POST-TEST ====================
  function openChapterQuiz(quizKey, titleLabel) {
    const settings = AcademyDB.getSettings();
    if (!AcademyDB.isAdmin() && settings.quizEnabled && settings.quizEnabled[quizKey] === false) {
      PixelSound.error();
      App.toast('🔒 ครูผู้สอนยังไม่เปิดให้ทำแบบทดสอบชุดนี้', 'error');
      return;
    }
    quizQuestions = AcademyDB.getQuizQuestions(quizKey);
    if (!quizQuestions.length) {
      App.toast('ไม่พบข้อสอบในชุดนี้', 'error');
      return;
    }
    activeQuizKey = quizKey;
    qIdx = 0;
    qScore = 0;
    qAnswered = false;
    document.getElementById('lms-quiz-title').textContent = titleLabel || `แบบทดสอบ (${quizKey})`;
    document.getElementById('lms-quiz-modal').classList.remove('hidden');
    renderQuizStep();
  }

  function closeChapterQuiz() {
    document.getElementById('lms-quiz-modal').classList.add('hidden');
    renderLessonsHub();
  }

  function renderQuizStep() {
    const body = document.getElementById('lms-quiz-body');
    const total = quizQuestions.length;

    if (qIdx >= total) {
      AcademyDB.recordChapterQuiz(activeQuizKey, qScore, total);
      const pct = Math.round((qScore / total) * 100);
      const demoWarn = AcademyDB.isDemo()
        ? '<div class="demo-inline-warn">⚠️ คุณอยู่ในโหมดเดโม่ — คะแนนนี้ไม่ได้ถูกบันทึกลงฐานข้อมูล</div>'
        : '<div class="info-tip">✅ บันทึกคะแนนลงฐานข้อมูลเรียบร้อยแล้ว!</div>';
      body.innerHTML = `
        <div style="text-align:center;">
          <div class="badge-pill">🏁 QUIZ COMPLETE</div>
          <h2>สรุปผลแบบทดสอบ</h2>
          <div class="grade-big">${qScore}/${total}</div>
          <p class="accent-cyan" style="font-size:18px;margin-bottom:10px;">ความถูกต้อง ${pct}%</p>
          ${demoWarn}
          <div style="margin-top:16px;display:flex;gap:10px;justify-content:center;">
            <button class="px-btn px-btn-primary" id="btn-lms-q-retry">🔄 ทำใหม่อีกครั้ง</button>
            <button class="px-btn px-btn-gold" id="btn-lms-q-done">✅ กลับหน้าบทเรียน</button>
          </div>
        </div>
      `;
      document.getElementById('btn-lms-q-retry').addEventListener('click', () => {
        PixelSound.click();
        qIdx = 0; qScore = 0; qAnswered = false;
        renderQuizStep();
      });
      document.getElementById('btn-lms-q-done').addEventListener('click', () => {
        PixelSound.click();
        closeChapterQuiz();
      });
      return;
    }

    const q = quizQuestions[qIdx];
    const pct = Math.round((qIdx / total) * 100);
    body.innerHTML = `
      <div class="quiz-top">
        <span class="badge-pill">ข้อที่ ${qIdx + 1} / ${total}</span>
        <span class="accent-gold">คะแนน: ${qScore}</span>
      </div>
      <div class="px-progress-track"><div class="px-progress-fill cyan" style="width:${pct}%"></div></div>
      <h3 class="quiz-q">${q.q}</h3>
      <div class="quiz-options" id="lms-q-opts"></div>
      <div id="lms-q-exp" class="quiz-explain hidden"></div>
      <div style="text-align:right;">
        <button class="px-btn px-btn-gold hidden" id="btn-lms-q-next">${qIdx === total - 1 ? '🏁 สรุปคะแนน' : 'ข้อถัดไป ➔'}</button>
      </div>
    `;

    const optsWrap = document.getElementById('lms-q-opts');
    const labels = ['ก.', 'ข.', 'ค.', 'ง.'];
    q.opts.forEach((optText, i) => {
      const btn = document.createElement('button');
      btn.className = 'px-btn quiz-opt';
      btn.textContent = `${labels[i]} ${optText}`;
      btn.addEventListener('click', () => {
        if (qAnswered) return;
        qAnswered = true;
        optsWrap.querySelectorAll('button').forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.ans) b.classList.add('correct');
        });
        const expEl = document.getElementById('lms-q-exp');
        expEl.classList.remove('hidden');
        if (i === q.ans) {
          qScore++;
          PixelSound.quizCorrect();
          expEl.innerHTML = `<strong class="accent-green">✅ ถูกต้อง!</strong> ${q.exp || ''}`;
        } else {
          btn.classList.add('wrong');
          PixelSound.quizWrong();
          expEl.innerHTML = `<strong class="accent-red">❌ ยังไม่ถูก!</strong> เฉลย: ${labels[q.ans]} ${q.opts[q.ans]} — ${q.exp || ''}`;
        }
        document.getElementById('btn-lms-q-next').classList.remove('hidden');
      });
      optsWrap.appendChild(btn);
    });

    document.getElementById('btn-lms-q-next').addEventListener('click', () => {
      PixelSound.click();
      qIdx++;
      qAnswered = false;
      renderQuizStep();
    });
  }

  // ==================== 10 DIGITAL LAB WORKSHEETS ====================
  function renderWorksheetsHub() {
    const grid = document.getElementById('lms-worksheets-grid');
    if (!grid) return;
    const prog = AcademyDB.getActiveProgress();
    const settings = AcademyDB.getSettings();
    const isAdmin = AcademyDB.isAdmin();

    grid.innerHTML = '';
    CurriculumData.WORKSHEETS.forEach((ws) => {
      const chUnlocked = isAdmin || !settings.unlockedChapters || settings.unlockedChapters[ws.chapterId] !== false;
      const wsEnabled = isAdmin || !settings.worksheetEnabled || settings.worksheetEnabled[ws.id] !== false;
      const unlocked = chUnlocked && wsEnabled;
      const sub = prog.worksheets && prog.worksheets[ws.id];
      const statusBadge = !wsEnabled
        ? '<span class="accent-red">🔒 ครูล็อกใบงานนี้ไว้</span>'
        : !chUnlocked
        ? '<span class="accent-red">🔒 บทเรียนยังไม่เปิด</span>'
        : !sub
        ? '<span class="accent-gold">📝 ยังไม่ได้ส่ง</span>'
        : sub.status === 'graded'
        ? `<span class="accent-green">✅ ตรวจแล้ว (${sub.teacherScore}/${ws.maxScore})</span>`
        : sub.status === 'revision'
        ? '<span class="accent-red">🔄 ครูให้แก้ไขส่งใหม่</span>'
        : '<span class="accent-cyan">⏳ ส่งแล้ว (รอครูตรวจ)</span>';

      const card = document.createElement('article');
      card.className = 'case-card px-box' + (sub && sub.status === 'graded' ? ' solved' : '') + (unlocked ? '' : ' locked');
      card.innerHTML = `
        <div class="case-card-top">
          <span class="badge-pill">${ws.num} • เต็ม ${ws.maxScore} คะแนน</span>
          <strong style="font-size:12.5px;">${statusBadge}</strong>
        </div>
        <h3>${ws.title}</h3>
        <p class="case-clue">🎯 จุดประสงค์: ${ws.objective}</p>
        ${sub && sub.comment ? `<div class="info-tip">💬 ความเห็นครู: ${sub.comment}</div>` : ''}
        <button class="px-btn ${sub ? '' : 'px-btn-primary'} full-width" ${unlocked ? '' : 'disabled'}>
          ${unlocked ? (sub ? '📄 เปิดดู / แก้ไขใบงาน' : '✍️ เริ่มทำใบงาน ➔') : (!wsEnabled ? '🔒 ครูยังไม่เปิดใบงานหน่วยนี้' : '🔒 บทเรียนนี้ยังไม่เปิด')}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => {
        PixelSound.click();
        openWorksheet(ws.id);
      });
      grid.appendChild(card);
    });
  }

  function openWorksheet(wsId) {
    const ws = CurriculumData.WORKSHEETS.find((w) => w.id === wsId);
    if (!ws) return;
    const settings = AcademyDB.getSettings();
    if (!AcademyDB.isAdmin()) {
      const chLocked = settings.unlockedChapters && settings.unlockedChapters[ws.chapterId] === false;
      const wsLocked = settings.worksheetEnabled && settings.worksheetEnabled[ws.id] === false;
      if (chLocked || wsLocked) {
        PixelSound.error();
        App.toast(wsLocked ? '🔒 ครูผู้สอนล็อกใบงานหน่วยนี้ไว้ชั่วคราว' : '🔒 บทเรียนนี้ยังไม่เปิดให้ใช้งาน', 'error');
        return;
      }
    }
    activeWorksheetId = wsId;
    const prog = AcademyDB.getActiveProgress();
    const sub = prog.worksheets && prog.worksheets[wsId];
    const sess = AcademyDB.getSession();

    document.getElementById('ws-modal-badge').textContent = `${ws.num} • เต็ม ${ws.maxScore} คะแนน • วิทยาลัยเทคนิคจันทบุรี`;
    document.getElementById('ws-modal-title').textContent = ws.title;
    document.getElementById('ws-modal-obj').textContent = 'จุดประสงค์เชิงพฤติกรรม: ' + ws.objective;
    document.getElementById('ws-modal-student').textContent = `ผู้จัดทำ: ${sess.studentName} (${sess.studentId || 'DEMO'}) • ${sess.classroomName}`;
    const signEl = document.getElementById('ws-sign-student');
    if (signEl) signEl.textContent = `(${sess.studentName} • ${sess.studentId || 'DEMO'})`;

    const guideBox = document.getElementById('ws-meta-guide');
    if (guideBox) {
      const toolsHtml = (ws.tools && ws.tools.length)
        ? `<div class="ws-guide-card"><h4>🧰 เครื่องมือและอุปกรณ์ที่ใช้</h4><ul>${ws.tools.map((t) => `<li>${t}</li>`).join('')}</ul></div>`
        : '';
      const stepsHtml = (ws.steps && ws.steps.length)
        ? `<div class="ws-guide-card"><h4>📋 ลำดับขั้นตอนการปฏิบัติงาน</h4><ol>${ws.steps.map((st) => `<li>${st}</li>`).join('')}</ol></div>`
        : '';
      const rubricHtml = ws.rubric
        ? `<div class="ws-rubric-bar">🏆 <strong>เกณฑ์การประเมินผล (${ws.maxScore} คะแนน):</strong> ${ws.rubric}</div>`
        : '';
      guideBox.innerHTML = toolsHtml + stepsHtml + rubricHtml;
    }

    const form = document.getElementById('ws-fields-container');
    form.innerHTML = '';

    ws.fields.forEach((f) => {
      const savedVal = (sub && sub.answers && sub.answers[f.id]) || '';
      const wrap = document.createElement('div');
      wrap.className = 'ws-field px-inset';
      if (f.type === 'select') {
        wrap.innerHTML = `
          <label class="ws-label">${f.label}</label>
          <select class="px-select full-width" data-fid="${f.id}">
            ${f.options.map((o) => `<option value="${o}" ${savedVal === o ? 'selected' : ''}>${o}</option>`).join('')}
          </select>
        `;
      } else {
        wrap.innerHTML = `
          <label class="ws-label">${f.label}</label>
          <textarea class="px-input ws-textarea" rows="3" data-fid="${f.id}" placeholder="${f.placeholder || ''}">${savedVal}</textarea>
        `;
      }
      form.appendChild(wrap);
    });

    const feedbackBox = document.getElementById('ws-teacher-feedback');
    if (sub && (sub.status === 'graded' || sub.comment)) {
      feedbackBox.classList.remove('hidden');
      feedbackBox.innerHTML = `<strong>👨‍🏫 ผลการตรวจจากครูผู้สอน:</strong> คะแนนที่ได้ <strong>${sub.teacherScore ?? '-'} / ${ws.maxScore}</strong> ${sub.comment ? `• ความเห็น: "${sub.comment}"` : ''}`;
    } else {
      feedbackBox.classList.add('hidden');
    }

    document.getElementById('ws-demo-notice').classList.toggle('hidden', !AcademyDB.isDemo());
    document.getElementById('worksheet-modal').classList.remove('hidden');
  }

  function closeWorksheet() {
    document.getElementById('worksheet-modal').classList.add('hidden');
  }

  function saveWorksheetSubmission() {
    const ws = CurriculumData.WORKSHEETS.find((w) => w.id === activeWorksheetId);
    if (!ws) return;
    const answers = {};
    let selectCount = 0;
    let correctCount = 0;
    let filledCount = 0;

    document.querySelectorAll('#ws-fields-container [data-fid]').forEach((el) => {
      const fid = el.dataset.fid;
      const val = el.value.trim();
      answers[fid] = val;
      const fieldDef = ws.fields.find((f) => f.id === fid);
      if (val && val !== 'เลือกคำตอบ...') filledCount++;
      if (fieldDef && fieldDef.correct) {
        selectCount++;
        if (val === fieldDef.correct) correctCount++;
      }
    });

    if (filledCount === 0) {
      PixelSound.error();
      App.toast('กรุณากรอกคำตอบในใบงานก่อนกดส่ง!', 'error');
      return;
    }

    const autoMax = selectCount > 0 ? 10 : 0;
    const autoScore = selectCount > 0 ? Math.round((correctCount / selectCount) * 10) : 0;

    AcademyDB.submitWorksheet(ws.id, answers, autoScore, autoMax);
    PixelSound.install();
    if (AcademyDB.isDemo()) {
      App.toast(`🎮 [Demo Mode] ตรวจข้อเลือกตอบอัตโนมัติได้ ${autoScore}/${autoMax} (ไม่ได้บันทึกลงฐานข้อมูล)`, 'gold');
    } else {
      App.toast(`✅ ส่ง${ws.num}เรียบร้อยแล้ว! (ข้อเลือกตอบอัตโนมัติ ${autoScore}/${autoMax} — รอครูตรวจส่วนอธิบาย)`, 'success');
    }
    closeWorksheet();
    renderWorksheetsHub();
    renderLessonsHub();
  }

  function init() {
    // Pre-test & Post-test buttons
    const btnPre = document.getElementById('btn-start-pretest');
    if (btnPre) btnPre.addEventListener('click', () => { PixelSound.click(); openChapterQuiz('pre', 'แบบทดสอบก่อนเรียน (Pre-Test 20 ข้อ)'); });
    const btnPost = document.getElementById('btn-start-posttest');
    if (btnPost) btnPost.addEventListener('click', () => { PixelSound.click(); openChapterQuiz('post', 'แบบทดสอบหลังเรียน (Post-Test 20 ข้อ)'); });

    // Presenter controls
    initPresenterDrawing();
    applyPresenterFontScale();

    const btnFontDec = document.getElementById('btn-pres-font-dec');
    if (btnFontDec) btnFontDec.addEventListener('click', () => {
      PixelSound.click();
      presFontScale = Math.max(85, presFontScale - 10);
      applyPresenterFontScale();
    });
    const btnFontInc = document.getElementById('btn-pres-font-inc');
    if (btnFontInc) btnFontInc.addEventListener('click', () => {
      PixelSound.click();
      presFontScale = Math.min(145, presFontScale + 10);
      applyPresenterFontScale();
    });
    const btnDraw = document.getElementById('btn-pres-draw');
    if (btnDraw) btnDraw.addEventListener('click', () => {
      PixelSound.click();
      setDrawMode(!presDrawEnabled);
    });
    const btnClearDraw = document.getElementById('btn-pres-clear-draw');
    if (btnClearDraw) btnClearDraw.addEventListener('click', () => {
      PixelSound.click();
      clearDrawCanvas();
    });

    document.getElementById('btn-pres-close').addEventListener('click', () => { PixelSound.click(); closePresenter(); });
    document.getElementById('btn-pres-prev').addEventListener('click', () => {
      if (slideIdx > 0) { PixelSound.click(); slideIdx--; answerRevealed = false; renderSlide(); }
    });
    document.getElementById('btn-pres-next').addEventListener('click', () => {
      const total = buildSlidesForChapter(activeChapter).length;
      if (slideIdx < total - 1) { PixelSound.click(); slideIdx++; answerRevealed = false; renderSlide(); }
    });
    document.getElementById('btn-pres-reveal').addEventListener('click', () => {
      PixelSound.hint();
      answerRevealed = !answerRevealed;
      renderSlide();
    });
    document.getElementById('btn-pres-fullscreen').addEventListener('click', () => {
      PixelSound.click();
      const box = document.getElementById('presenter-window');
      if (!document.fullscreenElement && box.requestFullscreen) box.requestFullscreen().catch(() => {});
      else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    });
    document.getElementById('btn-pres-demo').addEventListener('click', () => {
      PixelSound.click();
      const target = activeChapter ? activeChapter.demoMode : 'tutorial';
      closePresenter();
      App.navigate(target);
    });
    document.getElementById('btn-pres-quiz').addEventListener('click', () => {
      PixelSound.click();
      const ch = activeChapter;
      closePresenter();
      if (ch) openChapterQuiz(ch.id, `${ch.code}: ${ch.title}`);
    });

    // Keyboard shortcuts inside Presenter Mode
    document.addEventListener('keydown', (e) => {
      const presModal = document.getElementById('presenter-modal');
      if (!presModal || presModal.classList.contains('hidden')) return;
      if (e.key === 'ArrowRight') document.getElementById('btn-pres-next').click();
      else if (e.key === 'ArrowLeft') document.getElementById('btn-pres-prev').click();
      else if (e.key === 'Escape') closePresenter();
    });

    // Lesson reader controls
    const btnRClose = document.getElementById('btn-reader-close');
    if (btnRClose) btnRClose.addEventListener('click', () => { PixelSound.click(); closeLessonReader(); });
    const btnRPres = document.getElementById('btn-reader-present');
    if (btnRPres) btnRPres.addEventListener('click', () => {
      PixelSound.click();
      const ch = readerChapter;
      closeLessonReader();
      if (ch) openPresenter(ch.id);
    });
    const btnRWs = document.getElementById('btn-reader-ws');
    if (btnRWs) btnRWs.addEventListener('click', () => {
      PixelSound.click();
      const ch = readerChapter;
      closeLessonReader();
      if (ch) {
        const ws = CurriculumData.WORKSHEETS.find((w) => w.chapterId === ch.id);
        if (ws) openWorksheet(ws.id);
      }
    });
    const btnRQuiz = document.getElementById('btn-reader-quiz');
    if (btnRQuiz) btnRQuiz.addEventListener('click', () => {
      PixelSound.click();
      const ch = readerChapter;
      closeLessonReader();
      if (ch) openChapterQuiz(ch.id, `${ch.code}: ${ch.title}`);
    });
    const btnRPrint = document.getElementById('btn-reader-print');
    if (btnRPrint) btnRPrint.addEventListener('click', () => {
      PixelSound.click();
      document.body.classList.add('printing-reader');
      window.print();
      setTimeout(() => document.body.classList.remove('printing-reader'), 400);
    });

    // Quiz modal close
    document.getElementById('btn-lms-quiz-close').addEventListener('click', () => { PixelSound.click(); closeChapterQuiz(); });

    // Worksheet modal controls
    document.getElementById('btn-ws-close').addEventListener('click', () => { PixelSound.click(); closeWorksheet(); });
    document.getElementById('btn-ws-submit').addEventListener('click', saveWorksheetSubmission);
    document.getElementById('btn-ws-print').addEventListener('click', () => {
      PixelSound.click();
      document.body.classList.add('printing-ws');
      window.print();
      setTimeout(() => document.body.classList.remove('printing-ws'), 400);
    });

    // Virtual Interactive Labs toolbar
    const btnLabBios = document.getElementById('btn-lab-bios');
    if (btnLabBios) btnLabBios.addEventListener('click', () => {
      PixelSound.click();
      if (window.VirtualLabs && typeof VirtualLabs.openBiosLab === 'function') {
        VirtualLabs.openBiosLab();
      } else {
        App.toast('ไม่พบโมดูล Lab จำลอง UEFI BIOS', 'error');
      }
    });
    const btnLabPart = document.getElementById('btn-lab-partition');
    if (btnLabPart) btnLabPart.addEventListener('click', () => {
      PixelSound.click();
      if (window.VirtualLabs && typeof VirtualLabs.openPartitionLab === 'function') {
        VirtualLabs.openPartitionLab();
      } else {
        App.toast('ไม่พบโมดูล Lab แบ่งพาร์ติชัน Disk Management', 'error');
      }
    });
    const btnLabStress = document.getElementById('btn-lab-stress');
    if (btnLabStress) btnLabStress.addEventListener('click', () => {
      PixelSound.click();
      if (window.VirtualLabs && typeof VirtualLabs.openStressLab === 'function') {
        VirtualLabs.openStressLab();
      } else {
        App.toast('ไม่พบโมดูล Lab ทดสอบ Stress Test', 'error');
      }
    });

    // Classroom Leaderboard modal
    const btnOpenLb = document.getElementById('btn-open-leaderboard');
    if (btnOpenLb) btnOpenLb.addEventListener('click', () => {
      PixelSound.click();
      openLeaderboardModal();
    });
    const btnCloseLb = document.getElementById('btn-lb-close');
    if (btnCloseLb) btnCloseLb.addEventListener('click', () => {
      PixelSound.click();
      closeLeaderboardModal();
    });
    window.addEventListener('academy-db-sync', () => {
      const lbModal = document.getElementById('leaderboard-modal');
      if (lbModal && !lbModal.classList.contains('hidden')) {
        renderLeaderboardModal();
      }
    });
  }

  function renderLeaderboardModal() {
    const body = document.getElementById('leaderboard-body');
    if (!body) return;
    const rows = (window.AcademyDB && typeof AcademyDB.getLeaderboard === 'function')
      ? AcademyDB.getLeaderboard(15)
      : [];
    const sess = window.AcademyDB && typeof AcademyDB.getSession === 'function' ? AcademyDB.getSession() : {};

    if (!rows || !rows.length) {
      body.innerHTML = `
        <div class="lb-empty px-inset">
          <p>📊 ยังไม่มีข้อมูลอันดับคะแนนนักศึกษาในระบบ</p>
          <small>ให้นักศึกษาเข้าสู่ระบบด้วยรหัสนักศึกษา ทำควิซ ใบงาน หรือ Lab เสมือนจริง เพื่อสะสมคะแนนขึ้นตารางอันดับ</small>
        </div>
      `;
      return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    body.innerHTML = `
      <div class="admin-table-wrap">
        <table class="admin-table lb-table">
          <thead>
            <tr>
              <th>อันดับ</th>
              <th>นักศึกษา</th>
              <th>ห้องเรียน</th>
              <th>ควิซเฉลี่ย</th>
              <th>ใบงาน</th>
              <th>Lab</th>
              <th>คะแนนรวม</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => {
              const rank = r.rank || (i + 1);
              const badge = rank <= 3 ? medals[rank - 1] : `#${rank}`;
              const isMe = sess && sess.role === 'student' && sess.studentId === r.studentId;
              return `
                <tr class="${isMe ? 'lb-row-me' : ''}">
                  <td><span class="lb-rank-badge ${rank <= 3 ? 'top' : ''}">${badge}</span></td>
                  <td><strong>${r.fullName || r.studentName || '-'}</strong><br/><small style="color:var(--text-dim);">${r.studentId || ''}</small></td>
                  <td>${r.classroomName || '-'}</td>
                  <td class="accent-cyan">${r.quizAvgPct ?? 0}%</td>
                  <td>${r.wsCount ?? 0}</td>
                  <td>${r.labCount ?? 0}</td>
                  <td><strong class="accent-gold">${r.totalScore ?? 0}</strong></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function openLeaderboardModal() {
    renderLeaderboardModal();
    const modal = document.getElementById('leaderboard-modal');
    if (modal) modal.classList.remove('hidden');
  }

  function closeLeaderboardModal() {
    const modal = document.getElementById('leaderboard-modal');
    if (modal) modal.classList.add('hidden');
  }

  return {
    init,
    renderLessonsHub,
    renderWorksheetsHub,
    openLessonReader,
    openPresenter,
    openChapterQuiz,
    openWorksheet
  };
})();
