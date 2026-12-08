/* =========================================================
   VIRTUAL LABS — INTERACTIVE VOCATIONAL SIMULATORS
   1. UEFI BIOS Utility Simulator (XMP/EXPO, TPM 2.0 + Secure Boot, USB Boot #1)
   2. Windows Disk Management Partition Simulator (Shrink C: -> New NTFS D:)
   3. 10-Second CPU/GPU Stress Test & Thermal Monitor (QC Pass Report)
   ========================================================= */
window.VirtualLabs = (function () {
  let activeInterval = null;
  let labStartTime = 0;

  function playSfx(method) {
    try {
      if (window.PixelSound && typeof window.PixelSound[method] === 'function') {
        window.PixelSound[method]();
      }
    } catch (e) {}
  }

  function showToast(msg, type) {
    try {
      if (window.App && typeof window.App.toast === 'function') {
        window.App.toast(msg, type || 'info');
      }
    } catch (e) {}
  }

  function recordLabCompletion(stageId, label, score, timeSec) {
    const isDemo = window.AcademyDB && typeof AcademyDB.isDemo === 'function' ? AcademyDB.isDemo() : true;
    try {
      if (window.AcademyDB && typeof AcademyDB.recordLabHistory === 'function') {
        AcademyDB.recordLabHistory({
          mode: 'virtual_lab',
          stageId: stageId,
          label: label,
          score: score,
          timeSec: Math.max(1, Math.round(timeSec || 1)),
          grade: 'S'
        });
      }
      if (window.AcademyDB && typeof AcademyDB.saveActiveProgress === 'function') {
        AcademyDB.saveActiveProgress((prog) => {
          if (!prog.virtualLabsDone) prog.virtualLabsDone = {};
          prog.virtualLabsDone[stageId] = {
            score: score,
            at: new Date().toISOString()
          };
        });
      }
    } catch (e) {}
    return isDemo;
  }

  function clearActiveTimer() {
    if (activeInterval) {
      clearInterval(activeInterval);
      activeInterval = null;
    }
  }

  function ensureStyles() {
    if (document.getElementById('virtual-lab-styles')) return;
    const style = document.createElement('style');
    style.id = 'virtual-lab-styles';
    style.textContent = `
      #virtual-lab-modal .vlab-window {
        position: relative;
        z-index: 2;
        width: min(940px, 96vw);
        max-height: 92vh;
        overflow-y: auto;
        padding: 18px 20px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .vlab-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        border-bottom: 1px solid rgba(148, 163, 184, 0.2);
        padding-bottom: 10px;
      }
      .vlab-header h2 { font-size: 19px; margin: 2px 0 0; }
      .vlab-tasks {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: 8px;
      }
      .vlab-task-pill {
        padding: 8px 10px;
        border-radius: 8px;
        font-size: 13px;
        background: rgba(15, 23, 42, 0.78);
        border: 1px solid rgba(148, 163, 184, 0.25);
        color: var(--text-dim, #94a3b8);
        display: flex;
        align-items: center;
        gap: 7px;
      }
      .vlab-task-pill.done {
        border-color: rgba(74, 222, 128, 0.6);
        background: rgba(22, 163, 74, 0.14);
        color: #86efac;
      }
      .vlab-bios-shell {
        background: #061024;
        border: 2px solid #2563eb;
        border-radius: 10px;
        overflow: hidden;
        font-family: var(--font-mono, monospace);
      }
      .vlab-bios-topbar {
        background: linear-gradient(90deg, #1d4ed8, #0f172a);
        padding: 9px 14px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 12.5px;
        color: #e0f2fe;
      }
      .vlab-bios-tabs {
        display: flex;
        gap: 6px;
        padding: 8px 12px;
        background: #0b1730;
        border-bottom: 1px solid rgba(56, 189, 248, 0.25);
        flex-wrap: wrap;
      }
      .vlab-bios-tab {
        padding: 6px 12px;
        border-radius: 6px;
        border: 1px solid rgba(56, 189, 248, 0.3);
        background: #102042;
        color: #cbd5e1;
        cursor: pointer;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 700;
      }
      .vlab-bios-tab.active {
        background: #0284c7;
        color: #fff;
        border-color: #38bdf8;
      }
      .vlab-bios-body {
        padding: 14px;
        min-height: 250px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .vlab-bios-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 12px;
        background: rgba(15, 29, 58, 0.85);
        border: 1px solid rgba(56, 189, 248, 0.2);
        border-radius: 8px;
        flex-wrap: wrap;
      }
      .vlab-bios-row strong { color: #e2e8f0; font-size: 13.5px; }
      .vlab-bios-row small { display: block; color: #94a3b8; font-size: 12px; font-family: var(--font-th, sans-serif); }
      .vlab-bios-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        padding: 10px 14px;
        background: #09142b;
        border-top: 1px solid rgba(56, 189, 248, 0.25);
      }
      .vlab-disk-bar {
        display: flex;
        width: 100%;
        min-height: 92px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        border-radius: 8px;
        overflow: hidden;
        background: #0b1224;
      }
      .vlab-part-block {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        border-right: 1px solid rgba(148, 163, 184, 0.35);
        padding: 0;
        min-width: 72px;
        cursor: pointer;
        transition: filter 0.15s;
      }
      .vlab-part-block:last-child { border-right: none; }
      .vlab-part-block:hover { filter: brightness(1.12); }
      .vlab-part-stripe {
        height: 12px;
        width: 100%;
      }
      .vlab-part-stripe.primary { background: #2563eb; }
      .vlab-part-stripe.efi { background: #64748b; }
      .vlab-part-stripe.unalloc { background: #020617; border-bottom: 1px solid #334155; }
      .vlab-part-stripe.newvol { background: #16a34a; }
      .vlab-part-info {
        padding: 8px 10px;
        font-size: 12.5px;
      }
      .vlab-part-info strong { display: block; font-size: 13.5px; color: #f8fafc; }
      .vlab-part-info small { color: #94a3b8; display: block; }
      .vlab-part-block.selected {
        outline: 2px solid #38bdf8;
        outline-offset: -2px;
      }
      .vlab-form-box {
        padding: 14px;
        border-radius: 10px;
        background: rgba(15, 23, 42, 0.9);
        border: 1px solid rgba(56, 189, 248, 0.35);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .vlab-form-row {
        display: flex;
        gap: 10px;
        align-items: center;
        flex-wrap: wrap;
      }
      .vlab-stress-grid {
        display: grid;
        grid-template-columns: 260px 1fr;
        gap: 16px;
        align-items: center;
      }
      @media (max-width: 720px) {
        .vlab-stress-grid { grid-template-columns: 1fr; }
      }
      .vlab-gauge-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 14px;
        background: rgba(11, 18, 36, 0.92);
        border: 1px solid rgba(148, 163, 184, 0.2);
        border-radius: 12px;
      }
      .vlab-metrics-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
      }
      .vlab-metric-card {
        padding: 10px 12px;
        border-radius: 10px;
        background: rgba(15, 23, 42, 0.85);
        border: 1px solid rgba(148, 163, 184, 0.2);
      }
      .vlab-metric-card small { color: #94a3b8; font-size: 12px; display: block; }
      .vlab-metric-card strong { font-family: var(--font-mono, monospace); font-size: 19px; color: #f8fafc; }
      .vlab-qc-box {
        padding: 14px;
        border-radius: 10px;
        background: rgba(22, 163, 74, 0.14);
        border: 1px solid rgba(74, 222, 128, 0.55);
      }
      .vlab-chart-bars {
        display: flex;
        align-items: flex-end;
        gap: 4px;
        height: 68px;
        padding: 8px;
        background: #091020;
        border: 1px solid rgba(148, 163, 184, 0.2);
        border-radius: 8px;
        margin-top: 10px;
      }
      .vlab-chart-bar {
        flex: 1;
        border-radius: 3px 3px 0 0;
        background: linear-gradient(180deg, #38bdf8, #0284c7);
        transition: height 0.25s ease, background 0.25s ease;
        min-height: 6px;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureModal() {
    ensureStyles();
    let modal = document.getElementById('virtual-lab-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'virtual-lab-modal';
      modal.className = 'modal hidden';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.innerHTML = `
        <div class="modal-backdrop" id="vlab-backdrop"></div>
        <div class="vlab-window px-box" id="vlab-window"></div>
      `;
      document.body.appendChild(modal);

      modal.querySelector('#vlab-backdrop').addEventListener('click', closeModal);
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
          closeModal();
        }
      });
    }
    return modal;
  }

  function openModal(html) {
    clearActiveTimer();
    labStartTime = Date.now();
    const modal = ensureModal();
    const win = modal.querySelector('#vlab-window');
    win.innerHTML = html;
    modal.classList.remove('hidden');
    return win;
  }

  function closeModal() {
    clearActiveTimer();
    const modal = document.getElementById('virtual-lab-modal');
    if (modal) modal.classList.add('hidden');
  }

  // =========================================================
  // LAB 1: INTERACTIVE UEFI BIOS SIMULATOR
  // =========================================================
  function openBiosLab() {
    playSfx('click');
    const st = {
      tab: 'ez', // 'ez' | 'boot' | 'security' | 'tweaker'
      xmpEnabled: false,
      tpmEnabled: false,
      secureBootEnabled: false,
      bootOrder: [
        { id: 'nvme', label: 'Windows Boot Manager (NVMe0: FlashBit 1TB)' },
        { id: 'usb',  label: 'UEFI: USB Flash Drive (Win11_Installer_24H2)' },
        { id: 'lan',  label: 'PXE Network Boot (IPv4 Realtek)' }
      ],
      completed: false,
      feedback: ''
    };

    const win = openModal('');

    function isUsbFirst() {
      return st.bootOrder[0] && st.bootOrder[0].id === 'usb';
    }

    function isSecurityReady() {
      return st.tpmEnabled && st.secureBootEnabled;
    }

    function render() {
      const task1 = st.xmpEnabled;
      const task2 = isSecurityReady();
      const task3 = isUsbFirst();
      const allDone = task1 && task2 && task3;

      let tabContent = '';
      if (st.tab === 'ez') {
        tabContent = `
          <div class="vlab-bios-row">
            <div>
              <strong>System Information</strong>
              <small>Motherboard: AorusPixel Z790-ULTRA • CPU: CoreBit i7-14700K • BIOS v3.0</small>
            </div>
            <span class="accent-cyan">CPU Temp: 38°C • Fan: 1,120 RPM</span>
          </div>
          <div class="vlab-bios-row">
            <div>
              <strong>Memory Profile (XMP / EXPO)</strong>
              <small>ความเร็วแรมปัจจุบัน: ${st.xmpEnabled ? '6000 MT/s (Profile 1 Active)' : '4800 MT/s (JEDEC Default)'}</small>
            </div>
            <button class="px-btn px-btn-sm ${st.xmpEnabled ? 'px-btn-success' : 'px-btn-primary'}" id="bios-ez-xmp">
              ${st.xmpEnabled ? '✅ XMP/EXPO: ENABLED' : '⚡ เปิด XMP/EXPO Profile 1'}
            </button>
          </div>
          <div class="vlab-bios-row">
            <div>
              <strong>Windows 11 Security Status</strong>
              <small>TPM 2.0: ${st.tpmEnabled ? 'Enabled' : 'Disabled'} | Secure Boot: ${st.secureBootEnabled ? 'Enabled' : 'Disabled'}</small>
            </div>
            <button class="px-btn px-btn-sm" id="bios-go-sec">🔒 ไปแท็บ Security ➔</button>
          </div>
          <div class="vlab-bios-row">
            <div>
              <strong>Boot Option #1 (ลำดับการบูตแรก)</strong>
              <small>${st.bootOrder[0].label}</small>
            </div>
            <button class="px-btn px-btn-sm" id="bios-go-boot">💿 ไปแท็บ Boot ➔</button>
          </div>
        `;
      } else if (st.tab === 'tweaker') {
        tabContent = `
          <div class="vlab-bios-row">
            <div>
              <strong>Extreme Memory Profile (XMP / AMD EXPO)</strong>
              <small>เปิดใช้โปรไฟล์ความเร็วแรมตามสเปกโรงงาน DDR5-6000 CL30 (1.35V)</small>
            </div>
            <button class="px-btn px-btn-sm ${st.xmpEnabled ? 'px-btn-success' : 'px-btn-primary'}" id="bios-toggle-xmp">
              ${st.xmpEnabled ? '[ Profile 1 — 6000 MT/s ]' : '[ Disabled — 4800 MT/s ]'}
            </button>
          </div>
          <div class="vlab-bios-row">
            <div>
              <strong>CPU Core Ratio & Voltage</strong>
              <small>ตั้งค่าเป็น Auto เพื่อความเสถียรในการใช้งานปกติ</small>
            </div>
            <span class="accent-cyan">[ Auto ]</span>
          </div>
          <div class="vlab-bios-row">
            <div>
              <strong>Resizable BAR (Above 4G Decoding)</strong>
              <small>ช่วยเพิ่มประสิทธิภาพการรับส่งข้อมูลระหว่าง CPU และ VRAM การ์ดจอ</small>
            </div>
            <span class="accent-green">[ Enabled ]</span>
          </div>
        `;
      } else if (st.tab === 'security') {
        tabContent = `
          <div class="vlab-bios-row">
            <div>
              <strong>Intel PTT / AMD fTPM (TPM 2.0)</strong>
              <small>ชิปความปลอดภัยฮาร์ดแวร์ที่จำเป็นสำหรับการติดตั้ง Windows 11</small>
            </div>
            <button class="px-btn px-btn-sm ${st.tpmEnabled ? 'px-btn-success' : 'px-btn-primary'}" id="bios-toggle-tpm">
              ${st.tpmEnabled ? '[ Enabled (TPM 2.0 Ready) ]' : '[ Disabled ]'}
            </button>
          </div>
          <div class="vlab-bios-row">
            <div>
              <strong>Secure Boot Mode (UEFI)</strong>
              <small>ตรวจสอบลายเซ็นดิจิทัลของบูตโหลดเดอร์ ป้องกันมัลแวร์ระดับ Bootkit</small>
            </div>
            <button class="px-btn px-btn-sm ${st.secureBootEnabled ? 'px-btn-success' : 'px-btn-primary'}" id="bios-toggle-sb">
              ${st.secureBootEnabled ? '[ Enabled (Standard) ]' : '[ Disabled ]'}
            </button>
          </div>
          <div class="vlab-bios-row">
            <div>
              <strong>Administrator BIOS Password</strong>
              <small>รหัสผ่านป้องกันการแก้ไขค่า BIOS ในห้องปฏิบัติการ</small>
            </div>
            <span class="accent-gold">[ Not Installed ]</span>
          </div>
        `;
      } else if (st.tab === 'boot') {
        const rows = st.bootOrder.map((item, idx) => `
          <div class="vlab-bios-row">
            <div>
              <strong>Boot Option #${idx + 1}: ${item.label}</strong>
              <small>${idx === 0 ? 'อุปกรณ์ที่เมนบอร์ดจะอ่านบูตเป็นลำดับแรกสุด' : 'ลำดับสำรอง'}</small>
            </div>
            <div style="display:flex;gap:6px;">
              ${idx > 0 ? `<button class="px-btn px-btn-xs px-btn-primary bios-boot-up" data-idx="${idx}">▲ เลื่อนขึ้น</button>` : '<span class="accent-green" style="font-size:12px;">★ #1 FIRST BOOT</span>'}
            </div>
          </div>
        `).join('');
        tabContent = `
          <div style="font-size:13px;color:#94a3b8;margin-bottom:4px;">
            ตั้งค่าให้ <strong>UEFI: USB Flash Drive</strong> อยู่ในตำแหน่ง <strong>Boot Option #1</strong> เพื่อบูตตัวติดตั้ง Windows 11:
          </div>
          ${rows}
        `;
      }

      const completionHtml = st.completed ? `
        <div class="vlab-qc-box">
          <strong class="accent-green">🏆 ผ่านปฏิบัติการ UEFI BIOS Simulator สมบูรณ์ 100%!</strong>
          <p style="font-size:13.5px;margin-top:4px;">
            คุณตั้งค่า XMP/EXPO (6000 MT/s), เปิด TPM 2.0 + Secure Boot สำหรับ Windows 11 และกำหนด Boot Priority #1 เป็น USB Flash Drive เรียบร้อยแล้ว!
            ${st.feedback ? `<br/><span class="accent-gold">${st.feedback}</span>` : ''}
          </p>
        </div>
      ` : (st.feedback ? `<div class="info-tip" style="border-color:var(--red);color:#fda4af;">⚠️ ${st.feedback}</div>` : '');

      win.innerHTML = `
        <div class="vlab-header">
          <div>
            <span class="badge-pill">🖥️ VIRTUAL LAB 01 • UEFI BIOS SIMULATOR</span>
            <h2>ห้องปฏิบัติการจำลองตั้งค่า UEFI BIOS (เตรียมลง Windows 11)</h2>
          </div>
          <button class="px-btn px-btn-sm" id="vlab-close-btn">✖ ปิด</button>
        </div>

        <div class="vlab-tasks">
          <div class="vlab-task-pill ${task1 ? 'done' : ''}">${task1 ? '✅' : '⬜'} 1. เปิด XMP/EXPO RAM Profile</div>
          <div class="vlab-task-pill ${task2 ? 'done' : ''}">${task2 ? '✅' : '⬜'} 2. เปิด TPM 2.0 + Secure Boot</div>
          <div class="vlab-task-pill ${task3 ? 'done' : ''}">${task3 ? '✅' : '⬜'} 3. ตั้ง Boot #1 เป็น USB Flash Drive</div>
        </div>

        <div class="vlab-bios-shell">
          <div class="vlab-bios-topbar">
            <span>PIXEL-AMI UEFI BIOS UTILITY v3.0</span>
            <span>RAM: ${st.xmpEnabled ? '32GB DDR5-6000' : '32GB DDR5-4800'} | Win11 Ready: ${task2 ? 'YES' : 'NO'}</span>
          </div>
          <div class="vlab-bios-tabs">
            <button class="vlab-bios-tab ${st.tab === 'ez' ? 'active' : ''}" data-btab="ez">EZ Mode</button>
            <button class="vlab-bios-tab ${st.tab === 'tweaker' ? 'active' : ''}" data-btab="tweaker">Tweaker</button>
            <button class="vlab-bios-tab ${st.tab === 'security' ? 'active' : ''}" data-btab="security">Security</button>
            <button class="vlab-bios-tab ${st.tab === 'boot' ? 'active' : ''}" data-btab="boot">Boot</button>
          </div>
          <div class="vlab-bios-body">${tabContent}</div>
          <div class="vlab-bios-footer">
            <span style="font-size:12px;color:#94a3b8;">[F10] Save & Exit • [ESC] Exit Without Saving</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="px-btn px-btn-sm" id="bios-reset-btn">🔄 Load Defaults</button>
              <button class="px-btn ${allDone ? 'px-btn-success' : 'px-btn-gold'}" id="bios-f10-btn">💾 F10 Save & Exit</button>
            </div>
          </div>
        </div>

        ${completionHtml}
      `;

      win.querySelector('#vlab-close-btn').addEventListener('click', () => { playSfx('click'); closeModal(); });
      win.querySelectorAll('.vlab-bios-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          playSfx('select');
          st.tab = btn.dataset.btab;
          st.feedback = '';
          render();
        });
      });

      const ezXmp = win.querySelector('#bios-ez-xmp');
      if (ezXmp) ezXmp.addEventListener('click', () => { playSfx('install'); st.xmpEnabled = !st.xmpEnabled; st.feedback = ''; render(); });

      const togXmp = win.querySelector('#bios-toggle-xmp');
      if (togXmp) togXmp.addEventListener('click', () => { playSfx('install'); st.xmpEnabled = !st.xmpEnabled; st.feedback = ''; render(); });

      const goSec = win.querySelector('#bios-go-sec');
      if (goSec) goSec.addEventListener('click', () => { playSfx('click'); st.tab = 'security'; render(); });

      const goBoot = win.querySelector('#bios-go-boot');
      if (goBoot) goBoot.addEventListener('click', () => { playSfx('click'); st.tab = 'boot'; render(); });

      const togTpm = win.querySelector('#bios-toggle-tpm');
      if (togTpm) togTpm.addEventListener('click', () => { playSfx('install'); st.tpmEnabled = !st.tpmEnabled; st.feedback = ''; render(); });

      const togSb = win.querySelector('#bios-toggle-sb');
      if (togSb) togSb.addEventListener('click', () => { playSfx('install'); st.secureBootEnabled = !st.secureBootEnabled; st.feedback = ''; render(); });

      win.querySelectorAll('.bios-boot-up').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          if (idx > 0) {
            playSfx('select');
            const tmp = st.bootOrder[idx - 1];
            st.bootOrder[idx - 1] = st.bootOrder[idx];
            st.bootOrder[idx] = tmp;
            st.feedback = '';
            render();
          }
        });
      });

      win.querySelector('#bios-reset-btn').addEventListener('click', () => {
        playSfx('click');
        st.xmpEnabled = false;
        st.tpmEnabled = false;
        st.secureBootEnabled = false;
        st.completed = false;
        st.feedback = 'รีเซ็ตค่า BIOS กลับเป็นค่าโรงงานแล้ว';
        st.bootOrder = [
          { id: 'nvme', label: 'Windows Boot Manager (NVMe0: FlashBit 1TB)' },
          { id: 'usb',  label: 'UEFI: USB Flash Drive (Win11_Installer_24H2)' },
          { id: 'lan',  label: 'PXE Network Boot (IPv4 Realtek)' }
        ];
        render();
      });

      win.querySelector('#bios-f10-btn').addEventListener('click', () => {
        const missing = [];
        if (!task1) missing.push('เปิด XMP/EXPO RAM Profile');
        if (!st.tpmEnabled) missing.push('เปิด TPM 2.0 (แท็บ Security)');
        if (!st.secureBootEnabled) missing.push('เปิด Secure Boot (แท็บ Security)');
        if (!task3) missing.push('เลื่อน USB Flash Drive ขึ้น Boot Option #1 (แท็บ Boot)');

        if (missing.length > 0) {
          playSfx('error');
          st.feedback = 'ยังตั้งค่าไม่ครบ: ' + missing.join(' • ');
          render();
          return;
        }

        playSfx('bootSuccess');
        st.completed = true;
        const elapsed = (Date.now() - labStartTime) / 1000;
        const isDemo = recordLabCompletion('lab_bios', 'UEFI BIOS Lab', 100, elapsed);
        st.feedback = isDemo
          ? '🎮 โหมดเดโม่: ผ่านการฝึกปฏิบัติแล้ว (ไม่บันทึกลงฐานข้อมูล)'
          : '💾 บันทึกคะแนนปฏิบัติการ 100/100 ลงฐานข้อมูลเรียบร้อยแล้ว!';
        showToast('🖥️ ผ่าน Lab UEFI BIOS (100 คะแนน)!', 'success');
        render();
      });
    }

    render();
  }

  // =========================================================
  // LAB 2: WINDOWS DISK MANAGEMENT PARTITION SIMULATOR
  // =========================================================
  function openPartitionLab() {
    playSfx('click');
    const st = {
      totalGB: 512,
      efiGB: 1,
      cGB: 511,
      unallocGB: 0,
      dVol: null, // { letter: 'D', fs: 'NTFS', sizeGB: 200, label: 'Data' }
      selectedPart: 'c', // 'c' | 'unalloc' | 'd'
      dialog: null, // null | 'shrink' | 'newvol'
      shrinkInput: 200,
      newLetter: 'D',
      newFs: 'NTFS',
      newLabel: 'Data',
      error: '',
      completed: false,
      saveNote: ''
    };

    const win = openModal('');

    function render() {
      const step1 = st.unallocGB > 0 || st.dVol !== null;
      const step2 = st.dVol !== null && st.dVol.letter === 'D' && st.dVol.fs === 'NTFS';

      const cPct = Math.max(18, Math.round((st.cGB / st.totalGB) * 100));
      const uPct = st.unallocGB > 0 ? Math.max(16, Math.round((st.unallocGB / st.totalGB) * 100)) : 0;
      const dPct = st.dVol ? Math.max(16, Math.round((st.dVol.sizeGB / st.totalGB) * 100)) : 0;

      let dialogHtml = '';
      if (st.dialog === 'shrink') {
        dialogHtml = `
          <div class="vlab-form-box">
            <strong>✂️ Shrink C: (ย่อขนาดพาร์ติชัน Drive C:)</strong>
            <small style="color:#94a3b8;">กำหนดขนาดพื้นที่ที่ต้องการแบ่งออกมาเป็น Unallocated Space (แนะนำ 100 – 250 GB)</small>
            <div class="vlab-form-row">
              <label style="font-size:13.5px;">ขนาดที่ต้องการย่อ (GB):</label>
              <input type="number" id="part-shrink-val" class="px-input" min="100" max="250" value="${st.shrinkInput}" style="width:120px;" />
              <span style="font-size:12.5px;color:#94a3b8;">(ช่วงที่กำหนด: 100 – 250 GB)</span>
            </div>
            <div class="vlab-form-row">
              <button class="px-btn px-btn-primary" id="part-shrink-confirm">✅ ยืนยันการ Shrink</button>
              <button class="px-btn" id="part-dialog-cancel">ยกเลิก</button>
            </div>
          </div>
        `;
      } else if (st.dialog === 'newvol') {
        dialogHtml = `
          <div class="vlab-form-box">
            <strong>💿 New Simple Volume Wizard (สร้างไดรฟ์ใหม่จากพื้นที่ว่าง ${st.unallocGB} GB)</strong>
            <div class="vlab-form-row">
              <label style="font-size:13px;">Drive Letter:
                <select id="part-new-letter" class="px-select">
                  <option value="D" ${st.newLetter === 'D' ? 'selected' : ''}>D:</option>
                  <option value="E" ${st.newLetter === 'E' ? 'selected' : ''}>E:</option>
                  <option value="F" ${st.newLetter === 'F' ? 'selected' : ''}>F:</option>
                </select>
              </label>
              <label style="font-size:13px;">File System:
                <select id="part-new-fs" class="px-select">
                  <option value="NTFS" ${st.newFs === 'NTFS' ? 'selected' : ''}>NTFS (แนะนำสำหรับ Windows)</option>
                  <option value="FAT32" ${st.newFs === 'FAT32' ? 'selected' : ''}>FAT32 (จำกัดไฟล์ 4GB)</option>
                  <option value="exFAT" ${st.newFs === 'exFAT' ? 'selected' : ''}>exFAT</option>
                </select>
              </label>
              <label style="font-size:13px;">Volume Label:
                <input type="text" id="part-new-label" class="px-input" value="${st.newLabel}" style="width:130px;" />
              </label>
            </div>
            <div class="vlab-form-row">
              <button class="px-btn px-btn-success" id="part-new-confirm">💾 Format & สร้างไดรฟ์</button>
              <button class="px-btn" id="part-dialog-cancel">ยกเลิก</button>
            </div>
          </div>
        `;
      }

      win.innerHTML = `
        <div class="vlab-header">
          <div>
            <span class="badge-pill">💾 VIRTUAL LAB 02 • WINDOWS DISK MANAGEMENT</span>
            <h2>ห้องปฏิบัติการแบ่งพาร์ติชันดิสก์ (512GB NVMe SSD)</h2>
          </div>
          <button class="px-btn px-btn-sm" id="vlab-close-btn">✖ ปิด</button>
        </div>

        <div class="vlab-tasks">
          <div class="vlab-task-pill ${step1 ? 'done' : ''}">${step1 ? '✅' : '⬜'} 1. ย่อ Drive C: (Shrink 100–250 GB)</div>
          <div class="vlab-task-pill ${step2 ? 'done' : ''}">${step2 ? '✅' : '⬜'} 2. สร้าง New Simple Volume เป็น Drive D: (NTFS)</div>
        </div>

        <div class="px-inset" style="padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
            <div>
              <strong>Disk 0 — Basic • 512 GB NVMe SSD (GPT)</strong>
              <span class="accent-green" style="font-size:12.5px;margin-left:8px;">● Online</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="px-btn px-btn-sm px-btn-primary" id="btn-part-shrink" ${st.unallocGB > 0 || st.dVol ? 'disabled' : ''}>✂️ Shrink Volume (C:)</button>
              <button class="px-btn px-btn-sm px-btn-success" id="btn-part-new" ${st.unallocGB <= 0 ? 'disabled' : ''}>➕ New Simple Volume</button>
              <button class="px-btn px-btn-sm" id="btn-part-reset">🔄 รีเซ็ตดิสก์</button>
            </div>
          </div>

          <div class="vlab-disk-bar">
            <div class="vlab-part-block" style="width:12%;min-width:78px;cursor:default;">
              <div class="vlab-part-stripe efi"></div>
              <div class="vlab-part-info">
                <strong>EFI</strong>
                <small>${st.efiGB} GB</small>
                <small>FAT32</small>
              </div>
            </div>

            <div class="vlab-part-block ${st.selectedPart === 'c' ? 'selected' : ''}" id="blk-part-c" style="width:${cPct}%;">
              <div class="vlab-part-stripe primary"></div>
              <div class="vlab-part-info">
                <strong>OS (C:)</strong>
                <small>${st.cGB} GB NTFS</small>
                <small>Healthy (Boot, Primary)</small>
              </div>
            </div>

            ${st.unallocGB > 0 ? `
              <div class="vlab-part-block ${st.selectedPart === 'unalloc' ? 'selected' : ''}" id="blk-part-unalloc" style="width:${uPct}%;">
                <div class="vlab-part-stripe unalloc"></div>
                <div class="vlab-part-info">
                  <strong>Unallocated</strong>
                  <small>${st.unallocGB} GB</small>
                  <small style="color:#fbbf24;">คลิก New Simple Volume</small>
                </div>
              </div>
            ` : ''}

            ${st.dVol ? `
              <div class="vlab-part-block ${st.selectedPart === 'd' ? 'selected' : ''}" id="blk-part-d" style="width:${dPct}%;">
                <div class="vlab-part-stripe newvol"></div>
                <div class="vlab-part-info">
                  <strong>${st.dVol.label} (${st.dVol.letter}:)</strong>
                  <small>${st.dVol.sizeGB} GB ${st.dVol.fs}</small>
                  <small>Healthy (Primary Partition)</small>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        ${dialogHtml}
        ${st.error ? `<div class="info-tip" style="border-color:var(--red);color:#fda4af;">⚠️ ${st.error}</div>` : ''}
        ${st.completed ? `
          <div class="vlab-qc-box">
            <strong class="accent-green">🏆 แบ่งพาร์ติชันสำเร็จสมบูรณ์! (C: ${st.cGB} GB NTFS + D: ${st.dVol.sizeGB} GB NTFS)</strong>
            <p style="font-size:13.5px;margin-top:4px;">
              แยกไดรฟ์ระบบปฏิบัติการ (C:) ออกจากไดรฟ์เก็บข้อมูล (D:) เรียบร้อย ช่วยป้องกันไฟล์งานหายเมื่อต้องลง Windows ใหม่
              ${st.saveNote ? `<br/><span class="accent-gold">${st.saveNote}</span>` : ''}
            </p>
          </div>
        ` : ''}
      `;

      win.querySelector('#vlab-close-btn').addEventListener('click', () => { playSfx('click'); closeModal(); });

      const blkC = win.querySelector('#blk-part-c');
      if (blkC) blkC.addEventListener('click', () => { playSfx('select'); st.selectedPart = 'c'; render(); });

      const blkU = win.querySelector('#blk-part-unalloc');
      if (blkU) blkU.addEventListener('click', () => { playSfx('select'); st.selectedPart = 'unalloc'; st.dialog = 'newvol'; render(); });

      win.querySelector('#btn-part-shrink').addEventListener('click', () => {
        playSfx('click');
        st.selectedPart = 'c';
        st.dialog = 'shrink';
        st.error = '';
        render();
      });

      win.querySelector('#btn-part-new').addEventListener('click', () => {
        playSfx('click');
        st.selectedPart = 'unalloc';
        st.dialog = 'newvol';
        st.error = '';
        render();
      });

      win.querySelector('#btn-part-reset').addEventListener('click', () => {
        playSfx('click');
        st.cGB = 511;
        st.unallocGB = 0;
        st.dVol = null;
        st.selectedPart = 'c';
        st.dialog = null;
        st.error = '';
        st.completed = false;
        st.saveNote = '';
        render();
      });

      const cancelBtn = win.querySelector('#part-dialog-cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', () => { playSfx('click'); st.dialog = null; st.error = ''; render(); });

      const shrinkConfirm = win.querySelector('#part-shrink-confirm');
      if (shrinkConfirm) {
        shrinkConfirm.addEventListener('click', () => {
          const val = parseInt(win.querySelector('#part-shrink-val').value, 10);
          if (isNaN(val) || val < 100 || val > 250) {
            playSfx('error');
            st.error = 'กรุณากรอกขนาดพื้นที่ระหว่าง 100 ถึง 250 GB เพื่อเหลือพื้นที่ให้ระบบปฏิบัติการบน Drive C: อย่างเหมาะสม';
            render();
            return;
          }
          playSfx('install');
          st.shrinkInput = val;
          st.cGB = 511 - val;
          st.unallocGB = val;
          st.selectedPart = 'unalloc';
          st.dialog = null;
          st.error = '';
          showToast(`✂️ ย่อ Drive C: สำเร็จ! ได้พื้นที่ Unallocated ${val} GB`, 'gold');
          render();
        });
      }

      const newConfirm = win.querySelector('#part-new-confirm');
      if (newConfirm) {
        newConfirm.addEventListener('click', () => {
          const letter = win.querySelector('#part-new-letter').value;
          const fs = win.querySelector('#part-new-fs').value;
          const label = (win.querySelector('#part-new-label').value || 'Data').trim().slice(0, 16);
          st.newLetter = letter;
          st.newFs = fs;
          st.newLabel = label;

          if (letter !== 'D' || fs !== 'NTFS') {
            playSfx('error');
            st.error = 'ตามโจทย์ปฏิบัติการ กรุณาเลือก Drive Letter เป็น "D:" และระบบไฟล์เป็น "NTFS"';
            render();
            return;
          }

          playSfx('bootSuccess');
          st.dVol = { letter, fs, sizeGB: st.unallocGB, label };
          st.unallocGB = 0;
          st.selectedPart = 'd';
          st.dialog = null;
          st.error = '';
          st.completed = true;
          const elapsed = (Date.now() - labStartTime) / 1000;
          const isDemo = recordLabCompletion('lab_partition', 'Disk Management Partition Lab', 100, elapsed);
          st.saveNote = isDemo
            ? '🎮 โหมดเดโม่: ผ่านการฝึกปฏิบัติแล้ว (ไม่บันทึกลงฐานข้อมูล)'
            : '💾 บันทึกคะแนนปฏิบัติการ 100/100 ลงฐานข้อมูลเรียบร้อยแล้ว!';
          showToast('💾 สร้างพาร์ติชัน Drive D: (NTFS) สำเร็จ!', 'success');
          render();
        });
      }
    }

    render();
  }

  // =========================================================
  // LAB 3: 10-SECOND CPU/GPU STRESS TEST & THERMAL MONITOR
  // =========================================================
  function openStressLab() {
    playSfx('click');
    const DURATION = 10;
    const st = {
      running: false,
      completed: false,
      sec: 0,
      cpuTemp: 36,
      gpuTemp: 34,
      watts: 58,
      cpuFan: 850,
      gpuFan: 0,
      loadPct: 4,
      maxCpuTemp: 36,
      maxGpuTemp: 34,
      peakWatts: 58,
      history: [36],
      saveNote: ''
    };

    const win = openModal('');

    function gaugeColor(temp) {
      if (temp < 55) return '#22d3ee';
      if (temp < 70) return '#4ade80';
      if (temp < 82) return '#fbbf24';
      return '#f43f5e';
    }

    function render() {
      const pct = Math.min(100, Math.round((st.sec / DURATION) * 100));
      const arcLen = 251.2; // semi-circle r=80 (pi * 80)
      const norm = Math.max(0, Math.min(1, (st.cpuTemp - 20) / 80));
      const dashOffset = (arcLen * (1 - norm)).toFixed(1);
      const col = gaugeColor(st.cpuTemp);

      const barsHtml = Array.from({ length: 11 }, (_, i) => {
        const val = st.history[i];
        if (val === undefined) {
          return `<div class="vlab-chart-bar" style="height:6px;opacity:0.2;"></div>`;
        }
        const h = Math.max(12, Math.min(100, Math.round(((val - 20) / 70) * 100)));
        return `<div class="vlab-chart-bar" title="${i}s: ${val}°C" style="height:${h}%;background:${gaugeColor(val)};"></div>`;
      }).join('');

      win.innerHTML = `
        <div class="vlab-header">
          <div>
            <span class="badge-pill">🌡️ VIRTUAL LAB 03 • STRESS TEST & THERMAL QC</span>
            <h2>ห้องปฏิบัติการทดสอบ Stress Test & ตรวจสอบอุณหภูมิ (10 วินาที)</h2>
          </div>
          <button class="px-btn px-btn-sm" id="vlab-close-btn">✖ ปิด</button>
        </div>

        <div class="vlab-stress-grid">
          <div class="vlab-gauge-card">
            <svg viewBox="0 0 200 120" width="210" height="126" aria-label="CPU Temperature Gauge">
              <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="14" stroke-linecap="round"/>
              <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round"
                    stroke-dasharray="${arcLen}" stroke-dashoffset="${dashOffset}" style="transition:stroke-dashoffset 0.35s ease, stroke 0.35s ease;"/>
              <text x="100" y="78" text-anchor="middle" fill="#f8fafc" font-size="30" font-weight="700" font-family="JetBrains Mono, monospace">${st.cpuTemp}°C</text>
              <text x="100" y="99" text-anchor="middle" fill="#94a3b8" font-size="11" font-family="Chakra Petch, sans-serif">CPU PACKAGE TEMP</text>
            </svg>
            <span style="font-size:12.5px;color:${col};font-weight:700;">
              ${st.running ? '🔥 FULL LOAD TESTING...' : (st.completed ? '✅ QC THERMAL PASS' : '❄️ IDLE READY (36°C)')}
            </span>
          </div>

          <div>
            <div class="vlab-metrics-grid">
              <div class="vlab-metric-card">
                <small>⚡ System Power Draw</small>
                <strong class="accent-cyan">${st.watts} W</strong>
              </div>
              <div class="vlab-metric-card">
                <small>🌀 CPU Fan / GPU Fan</small>
                <strong class="accent-gold">${st.cpuFan} / ${st.gpuFan} RPM</strong>
              </div>
              <div class="vlab-metric-card">
                <small>🎮 GPU Core Temp</small>
                <strong class="accent-green">${st.gpuTemp}°C</strong>
              </div>
              <div class="vlab-metric-card">
                <small>📊 CPU + GPU Load</small>
                <strong>${st.loadPct}%</strong>
              </div>
            </div>

            <div style="margin-top:12px;">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px;">
                <span>ความคืบหน้า Stress Test (10 วินาที)</span>
                <strong>${st.sec} / ${DURATION}s (${pct}%)</strong>
              </div>
              <div class="px-progress-track" style="margin-bottom:0;">
                <div class="px-progress-fill ${st.completed ? '' : 'cyan'}" style="width:${pct}%"></div>
              </div>
            </div>

            <div class="vlab-chart-bars">${barsHtml}</div>
          </div>
        </div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button class="px-btn px-btn-primary px-btn-lg" id="btn-stress-start" ${st.running ? 'disabled' : ''}>
            ${st.completed ? '🔄 ทดสอบ Stress Test อีกครั้ง' : '▶ เริ่มทดสอบ CPU/GPU Stress Test (10s)'}
          </button>
          ${st.running ? '<button class="px-btn px-btn-danger" id="btn-stress-stop">⏹ หยุดทดสอบ</button>' : ''}
        </div>

        ${st.completed ? `
          <div class="vlab-qc-box">
            <strong class="accent-green">🏆 QC PASS REPORT — ระบบระบายความร้อนและภาคจ่ายไฟผ่านเกณฑ์มาตรฐาน!</strong>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px;font-size:13px;">
              <div>• Max CPU Temp: <strong>${st.maxCpuTemp}°C</strong> (เกณฑ์ &lt; 85°C)</div>
              <div>• Max GPU Temp: <strong>${st.maxGpuTemp}°C</strong> (เกณฑ์ &lt; 80°C)</div>
              <div>• Peak Power: <strong>${st.peakWatts}W / 650W PSU</strong></div>
              <div>• Thermal Throttling: <strong class="accent-green">0% (NONE)</strong></div>
            </div>
            ${st.saveNote ? `<div class="accent-gold" style="font-size:13px;margin-top:6px;">${st.saveNote}</div>` : ''}
          </div>
        ` : ''}
      `;

      win.querySelector('#vlab-close-btn').addEventListener('click', () => { playSfx('click'); closeModal(); });

      const startBtn = win.querySelector('#btn-stress-start');
      if (startBtn) {
        startBtn.addEventListener('click', () => {
          playSfx('fanSpin');
          clearActiveTimer();
          st.running = true;
          st.completed = false;
          st.sec = 0;
          st.cpuTemp = 36;
          st.gpuTemp = 34;
          st.watts = 58;
          st.cpuFan = 850;
          st.gpuFan = 900;
          st.loadPct = 100;
          st.maxCpuTemp = 36;
          st.maxGpuTemp = 34;
          st.peakWatts = 58;
          st.history = [36];
          st.saveNote = '';
          render();

          // Smooth realistic thermal curve from 36°C -> 72°C over 10 seconds
          const curve = [36, 45, 53, 59, 64, 67, 69, 70, 71, 72, 72];
          const gpuCurve = [34, 41, 48, 54, 59, 62, 65, 66, 67, 68, 68];

          activeInterval = setInterval(() => {
            st.sec++;
            const idx = Math.min(DURATION, st.sec);
            st.cpuTemp = curve[idx];
            st.gpuTemp = gpuCurve[idx];
            st.watts = Math.min(288, 190 + idx * 10);
            st.cpuFan = Math.min(1850, 1050 + idx * 80);
            st.gpuFan = Math.min(1620, 920 + idx * 70);
            st.maxCpuTemp = Math.max(st.maxCpuTemp, st.cpuTemp);
            st.maxGpuTemp = Math.max(st.maxGpuTemp, st.gpuTemp);
            st.peakWatts = Math.max(st.peakWatts, st.watts);
            st.history.push(st.cpuTemp);

            if (st.sec >= DURATION) {
              clearActiveTimer();
              st.running = false;
              st.completed = true;
              playSfx('bootSuccess');
              const isDemo = recordLabCompletion('lab_stress', 'Stress Test & Thermal Monitor Lab', 100, DURATION);
              st.saveNote = isDemo
                ? '🎮 โหมดเดโม่: ผ่านการทดสอบ QC แล้ว (ไม่บันทึกลงฐานข้อมูล)'
                : '💾 บันทึกผล QC Pass 100/100 ลงฐานข้อมูลเรียบร้อยแล้ว!';
              showToast('🌡️ ผ่านการทดสอบ Stress Test QC Pass (72°C)!', 'success');
            }
            render();
          }, 1000);
        });
      }

      const stopBtn = win.querySelector('#btn-stress-stop');
      if (stopBtn) {
        stopBtn.addEventListener('click', () => {
          playSfx('click');
          clearActiveTimer();
          st.running = false;
          st.loadPct = 4;
          st.cpuTemp = 36;
          st.gpuTemp = 34;
          st.watts = 58;
          st.cpuFan = 850;
          st.gpuFan = 0;
          render();
        });
      }
    }

    render();
  }

  return {
    openBiosLab,
    openPartitionLab,
    openStressLab,
    closeModal
  };
})();
