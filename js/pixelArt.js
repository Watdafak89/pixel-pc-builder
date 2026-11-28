/* =========================================================
   HD 2D GRAPHICS ENGINE — MODERN SMOOTH VECTOR & WORKBENCH RENDERER
   ========================================================= */
window.PixelArt = (function () {
  // Smooth rounded rectangle helper
  function rrect(ctx, x, y, w, h, r = 3) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function fillRound(ctx, x, y, w, h, r, fill, stroke = null, lw = 1) {
    rrect(ctx, x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  // Smooth HSL RGB wave color
  function rgbColor(tick, offset = 0, sat = 90, light = 62) {
    const hue = (tick * 2.2 + offset * 28) % 360;
    return `hsl(${hue}, ${sat}%, ${light}%)`;
  }

  // Smooth aerodynamic rotating fan
  function drawSmoothFan(ctx, x, y, size, tick, spinning, rgb = false, accent = '#22d3ee') {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const r = size / 2;

    // Outer housing
    const frameGrad = ctx.createLinearGradient(x, y, x + size, y + size);
    frameGrad.addColorStop(0, '#27324a');
    frameGrad.addColorStop(1, '#111827');
    fillRound(ctx, x, y, size, size, size * 0.16, frameGrad, '#334155', 0.8);

    // Inner circular cavity
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#090e1a';
    ctx.fill();

    // RGB LED Ring
    if (rgb && spinning) {
      const col = rgbColor(tick, x);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = col;
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.restore();
    }

    // 7 Curved Aerodynamic Blades
    const angle = spinning ? (tick * 0.24) : 0.3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const bladeCount = 7;
    const bladeR = r - 2.6;
    for (let i = 0; i < bladeCount; i++) {
      ctx.rotate((Math.PI * 2) / bladeCount);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(bladeR * 0.45, -bladeR * 0.42, bladeR, -bladeR * 0.1);
      ctx.quadraticCurveTo(bladeR * 0.65, bladeR * 0.22, 0, 0);
      ctx.fillStyle = spinning ? (rgb ? 'rgba(203, 213, 225, 0.82)' : 'rgba(148, 163, 184, 0.78)') : '#475569';
      ctx.fill();
    }
    ctx.restore();

    // Center Hub
    const hubGrad = ctx.createRadialGradient(cx - 1, cy - 1, 0.5, cx, cy, r * 0.34);
    hubGrad.addColorStop(0, spinning ? accent : '#64748b');
    hubGrad.addColorStop(1, '#1e293b');
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2.2, r * 0.3), 0, Math.PI * 2);
    ctx.fillStyle = hubGrad;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // Smooth curved Bezier braided cable
  function drawSmoothCable(ctx, points, color, stripe, width = 3) {
    if (points.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length - 1; i++) {
        const xc = (points[i][0] + points[i + 1][0]) / 2;
        const yc = (points[i][1] + points[i + 1][1]) / 2;
        ctx.quadraticCurveTo(points[i][0], points[i][1], xc, yc);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last[0], last[1]);
    };

    // Dark outline shadow
    tracePath();
    ctx.strokeStyle = '#050811';
    ctx.lineWidth = width + 2;
    ctx.stroke();

    // Main cable body
    tracePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();

    // Accent braided sheen
    if (stripe) {
      tracePath();
      ctx.strokeStyle = stripe;
      ctx.lineWidth = Math.max(0.9, width * 0.35);
      ctx.setLineDash([3, 3]);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==================== HD 2D HARDWARE ICON SPRITE RENDERER ====================
  function drawIconSprite(canvas, type, tick = 0) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    // Draw in normalized 100x100 vector space scaled cleanly to canvas size
    ctx.scale(W / 100, H / 100);

    if (type === 'logo' || type === 'pc') {
      const g = ctx.createLinearGradient(14, 10, 86, 90);
      g.addColorStop(0, '#334155');
      g.addColorStop(1, '#0f172a');
      fillRound(ctx, 16, 8, 68, 84, 9, g, '#38bdf8', 2);
      fillRound(ctx, 22, 15, 42, 56, 5, '#090e1a', '#1e293b', 1.5);
      // Motherboard inside
      fillRound(ctx, 26, 20, 32, 34, 3, '#1e293b', '#334155', 1);
      drawSmoothFan(ctx, 31, 24, 15, tick, true, true, '#22d3ee');
      // GPU bar
      fillRound(ctx, 26, 56, 34, 10, 3, '#1e293b', '#4ade80', 1.5);
      // Front RGB fans
      drawSmoothFan(ctx, 67, 17, 13, tick, true, true, '#38bdf8');
      drawSmoothFan(ctx, 67, 36, 13, tick, true, true, '#a78bfa');
      drawSmoothFan(ctx, 67, 55, 13, tick, true, true, '#f472b6');
      // PSU shroud
      fillRound(ctx, 22, 74, 56, 12, 4, '#0f172a', '#334155', 1);
      fillRound(ctx, 28, 78, 22, 4, 2, '#fbbf24');
      ctx.restore();
      return;
    }

    if (type === 'mb') {
      const bg = ctx.createLinearGradient(10, 10, 90, 90);
      bg.addColorStop(0, '#1e293b');
      bg.addColorStop(1, '#0f172a');
      fillRound(ctx, 10, 10, 80, 80, 8, bg, '#38bdf8', 2);
      // Traces
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(26, 56); ctx.lineTo(62, 56); ctx.lineTo(74, 44);
      ctx.moveTo(26, 62); ctx.lineTo(56, 62);
      ctx.stroke();
      // Rear I/O + VRM
      fillRound(ctx, 15, 16, 12, 32, 3, '#475569', '#94a3b8', 1);
      // CPU Socket
      fillRound(ctx, 32, 20, 26, 26, 4, '#334155', '#94a3b8', 1.5);
      fillRound(ctx, 36, 24, 18, 18, 2, '#ca8a04');
      // RAM Slots
      for (let i = 0; i < 4; i++) {
        fillRound(ctx, 64 + i * 5.5, 17, 3.2, 32, 1.5, i % 2 === 1 ? '#38bdf8' : '#334155');
      }
      // PCIe Slot
      fillRound(ctx, 18, 64, 48, 7, 2, '#020617', '#cbd5e1', 1.8);
      fillRound(ctx, 18, 76, 30, 5, 2, '#020617', '#64748b', 1);
      // Chipset Heatsink
      const chG = ctx.createLinearGradient(68, 62, 85, 82);
      chG.addColorStop(0, '#0ea5e9');
      chG.addColorStop(1, '#1d4ed8');
      fillRound(ctx, 68, 64, 17, 18, 4, chG, '#7dd3fc', 1);
      ctx.restore();
      return;
    }

    if (type === 'cpu') {
      // Green PCB substrate
      fillRound(ctx, 14, 14, 72, 72, 8, '#15803d', '#4ade80', 2);
      // Metallic IHS
      const ihs = ctx.createLinearGradient(22, 22, 78, 78);
      ihs.addColorStop(0, '#f1f5f9');
      ihs.addColorStop(0.5, '#cbd5e1');
      ihs.addColorStop(1, '#94a3b8');
      fillRound(ctx, 23, 23, 54, 54, 7, ihs, '#475569', 2);
      // Gold triangle corner
      ctx.beginPath();
      ctx.moveTo(18, 82); ctx.lineTo(28, 82); ctx.lineTo(18, 72);
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      // Engraving
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 12px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CPU', 50, 48);
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.fillText('MULTI-CORE', 50, 60);
      ctx.restore();
      return;
    }

    if (type === 'paste' || type === 'tool_paste') {
      ctx.save();
      ctx.translate(50, 50);
      ctx.rotate(-0.55);
      // Plunger
      fillRound(ctx, -10, -42, 20, 6, 3, '#38bdf8');
      fillRound(ctx, -3, -36, 6, 14, 2, '#94a3b8');
      // Barrel
      const bg = ctx.createLinearGradient(-11, -22, 11, 22);
      bg.addColorStop(0, '#f8fafc');
      bg.addColorStop(1, '#cbd5e1');
      fillRound(ctx, -11, -22, 22, 42, 4, bg, '#475569', 1.8);
      // Silver paste inside
      fillRound(ctx, -7, -6, 14, 22, 2, '#64748b');
      // Nozzle tip
      fillRound(ctx, -6, 20, 12, 7, 2, '#475569');
      fillRound(ctx, -2.5, 27, 5, 10, 2, '#94a3b8');
      // Glossy droplet
      ctx.beginPath();
      ctx.arc(0, 41, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    if (type === 'cooler') {
      // Copper heatpipe tips
      [28, 42, 58, 72].forEach((cx) => {
        fillRound(ctx, cx - 3.5, 10, 7, 10, 3, '#ea580c', '#fdba74', 1);
      });
      // Fin stack
      const finG = ctx.createLinearGradient(16, 16, 84, 84);
      finG.addColorStop(0, '#94a3b8');
      finG.addColorStop(1, '#475569');
      fillRound(ctx, 16, 16, 68, 70, 7, finG, '#cbd5e1', 1.5);
      for (let y = 22; y < 82; y += 6) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.fillRect(19, y, 62, 2);
      }
      drawSmoothFan(ctx, 24, 26, 52, tick, true, true, '#22d3ee');
      ctx.restore();
      return;
    }

    if (type === 'ram') {
      [22, 54].forEach((rx, idx) => {
        fillRound(ctx, rx, 12, 24, 74, 5, '#1e293b', '#475569', 1.5);
        // RGB light bar
        const rgb = ctx.createLinearGradient(rx, 14, rx + 24, 30);
        rgb.addColorStop(0, idx === 0 ? '#22d3ee' : '#a78bfa');
        rgb.addColorStop(1, idx === 0 ? '#a78bfa' : '#f472b6');
        fillRound(ctx, rx + 3, 14, 18, 10, 3, rgb);
        // Heatspreader accent
        fillRound(ctx, rx + 5, 30, 14, 42, 2, '#0f172a', '#38bdf8', 1);
        // Gold pins
        fillRound(ctx, rx + 2, 82, 20, 6, 1, '#fbbf24');
      });
      ctx.restore();
      return;
    }

    if (type === 'ssd') {
      const g = ctx.createLinearGradient(8, 30, 92, 70);
      g.addColorStop(0, '#1e293b');
      g.addColorStop(1, '#090e1a');
      fillRound(ctx, 8, 30, 84, 40, 6, g, '#38bdf8', 2);
      // M.2 gold pins
      fillRound(ctx, 8, 35, 9, 30, 2, '#fbbf24');
      // Controller + NAND chips
      fillRound(ctx, 24, 38, 18, 24, 3, '#334155', '#22d3ee', 1.2);
      fillRound(ctx, 47, 38, 18, 24, 3, '#1e293b', '#475569', 1);
      fillRound(ctx, 69, 38, 16, 24, 3, '#1e293b', '#475569', 1);
      // Screw notch
      ctx.beginPath();
      ctx.arc(91, 50, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.restore();
      return;
    }

    if (type === 'gpu') {
      const g = ctx.createLinearGradient(8, 24, 92, 76);
      g.addColorStop(0, '#334155');
      g.addColorStop(1, '#0f172a');
      fillRound(ctx, 8, 24, 84, 48, 8, g, '#64748b', 2);
      // Glowing accent bar
      fillRound(ctx, 14, 27, 72, 5, 2.5, '#4ade80');
      // Dual axial fans
      drawSmoothFan(ctx, 16, 36, 30, tick, true, false, '#22d3ee');
      drawSmoothFan(ctx, 54, 36, 30, tick, true, false, '#22d3ee');
      // PCIe gold edge
      fillRound(ctx, 20, 72, 46, 6, 2, '#fbbf24');
      ctx.restore();
      return;
    }

    if (type === 'psu') {
      const g = ctx.createLinearGradient(10, 20, 90, 80);
      g.addColorStop(0, '#27324a');
      g.addColorStop(1, '#0f172a');
      fillRound(ctx, 10, 20, 80, 60, 8, g, '#475569', 2);
      drawSmoothFan(ctx, 18, 28, 42, tick, false, false, '#94a3b8');
      // 80+ Gold badge
      fillRound(ctx, 66, 28, 18, 16, 4, '#fbbf24', '#fef08a', 1);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 9px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('80+', 75, 39);
      // Red power switch
      fillRound(ctx, 68, 54, 14, 18, 3, '#e11d48', '#fda4af', 1);
      ctx.restore();
      return;
    }

    if (type === 'fans') {
      drawSmoothFan(ctx, 14, 14, 72, tick, true, true, '#22d3ee');
      ctx.restore();
      return;
    }

    if (type === 'cable' || type.startsWith('cable_')) {
      const col = type === 'cable_24' ? '#fbbf24'
        : type === 'cable_cpu' ? '#38bdf8'
        : type === 'cable_gpu' ? '#4ade80'
        : '#f472b6';
      drawSmoothCable(ctx, [[16, 65], [38, 28], [64, 72], [84, 35]], '#1e293b', col, 8);
      fillRound(ctx, 8, 54, 16, 22, 4, '#334155', col, 2);
      fillRound(ctx, 76, 24, 16, 22, 4, '#334155', col, 2);
      ctx.restore();
      return;
    }

    if (type === 'bios') {
      fillRound(ctx, 10, 14, 80, 56, 7, '#1e293b', '#64748b', 2);
      const sg = ctx.createLinearGradient(15, 19, 85, 65);
      sg.addColorStop(0, '#1d4ed8');
      sg.addColorStop(1, '#0f172a');
      fillRound(ctx, 15, 19, 70, 46, 4, sg);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('UEFI BIOS', 50, 44);
      fillRound(ctx, 25, 51, 50, 5, 2.5, '#38bdf8');
      // Stand
      fillRound(ctx, 42, 70, 16, 12, 2, '#475569');
      fillRound(ctx, 28, 82, 44, 6, 3, '#64748b');
      ctx.restore();
      return;
    }

    ctx.restore();
  }

  // ==================== Prof.Watcharapong MODERN 2D ILLUSTRATED PORTRAIT ====================
  function drawMentor(canvas, mood = 'guide', tick = 0) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.scale(W / 100, H / 100);

    // Soft studio radial backdrop
    const bg = ctx.createRadialGradient(50, 42, 8, 50, 50, 56);
    bg.addColorStop(0, '#1e3a5f');
    bg.addColorStop(1, '#0b1120');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 100, 100);

    // Shoulders & Lab Coat
    const coat = ctx.createLinearGradient(15, 68, 85, 100);
    coat.addColorStop(0, '#f8fafc');
    coat.addColorStop(1, '#cbd5e1');
    ctx.beginPath();
    ctx.moveTo(14, 100);
    ctx.quadraticCurveTo(18, 70, 50, 68);
    ctx.quadraticCurveTo(82, 70, 86, 100);
    ctx.closePath();
    ctx.fillStyle = coat;
    ctx.fill();

    // Inner dark shirt & cyan tie
    ctx.beginPath();
    ctx.moveTo(39, 70); ctx.lineTo(61, 70); ctx.lineTo(54, 100); ctx.lineTo(46, 100);
    ctx.closePath();
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(47, 72); ctx.lineTo(53, 72); ctx.lineTo(55, 96); ctx.lineTo(50, 100); ctx.lineTo(45, 96);
    ctx.closePath();
    ctx.fillStyle = '#22d3ee';
    ctx.fill();

    // Neck
    fillRound(ctx, 43, 58, 14, 16, 5, '#f2be99');

    // Head
    const skin = ctx.createRadialGradient(45, 38, 5, 50, 44, 28);
    skin.addColorStop(0, '#fde2c8');
    skin.addColorStop(1, '#f3bf98');
    ctx.beginPath();
    ctx.ellipse(50, 44, 22, 25, 0, 0, Math.PI * 2);
    ctx.fillStyle = skin;
    ctx.fill();

    // Ears
    ctx.beginPath();
    ctx.ellipse(27, 45, 4, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(73, 45, 4, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f3bf98';
    ctx.fill();

    // Styled modern hair
    const hair = ctx.createLinearGradient(25, 14, 75, 42);
    hair.addColorStop(0, '#334155');
    hair.addColorStop(1, '#1e293b');
    ctx.beginPath();
    ctx.moveTo(26, 42);
    ctx.quadraticCurveTo(24, 16, 50, 15);
    ctx.quadraticCurveTo(76, 16, 74, 42);
    ctx.quadraticCurveTo(68, 28, 50, 27);
    ctx.quadraticCurveTo(34, 28, 26, 42);
    ctx.closePath();
    ctx.fillStyle = hair;
    ctx.fill();

    // Eyes (smooth blink)
    const blink = (tick % 130) > 124;
    if (!blink) {
      [40, 60].forEach((ex) => {
        ctx.beginPath();
        ctx.arc(ex, 44, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex - 1, 42.8, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      });
    } else {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(36, 44); ctx.lineTo(44, 44);
      ctx.moveTo(56, 44); ctx.lineTo(64, 44);
      ctx.stroke();
    }

    // Sleek glasses with cyan lens sheen
    fillRound(ctx, 31, 38, 17, 12, 4, 'rgba(34, 211, 238, 0.14)', '#0f172a', 2);
    fillRound(ctx, 52, 38, 17, 12, 4, 'rgba(34, 211, 238, 0.14)', '#0f172a', 2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(48, 43); ctx.lineTo(52, 43);
    ctx.stroke();

    // Mouth by mood
    ctx.lineCap = 'round';
    if (mood === 'celebrate' || mood === 'happy') {
      ctx.beginPath();
      ctx.arc(50, 54, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.fillStyle = '#e11d48';
      ctx.fill();
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (mood === 'warn') {
      ctx.beginPath();
      ctx.arc(50, 60, 5, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Alert badge
      fillRound(ctx, 76, 12, 16, 22, 6, '#f59e0b', '#fef08a', 1.5);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 84, 29);
    } else {
      ctx.beginPath();
      ctx.arc(50, 53, 6, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.strokeStyle = '#9a5b3b';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.restore();
  }

  // ==================== CLIENT MODERN 2D AVATARS ====================
  function drawClientAvatar(canvas, type = 'student') {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    ctx.scale(W / 100, H / 100);

    const presets = {
      student:   { bg1: '#1e3a5f', bg2: '#0f172a', hair: '#292524', shirt: '#38bdf8', acc: '#f472b6' },
      gamer:     { bg1: '#2e1065', bg2: '#0f172a', hair: '#7c3aed', shirt: '#10b981', acc: '#fbbf24' },
      teacher:   { bg1: '#1e293b', bg2: '#0f172a', hair: '#334155', shirt: '#f59e0b', acc: '#e2e8f0' },
      creator:   { bg1: '#4c0519', bg2: '#0f172a', hair: '#e11d48', shirt: '#a855f7', acc: '#22d3ee' },
      scientist: { bg1: '#0c4a6e', bg2: '#0f172a', hair: '#cbd5e1', shirt: '#f8fafc', acc: '#38bdf8' }
    };
    const p = presets[type] || presets.student;

    const bg = ctx.createRadialGradient(50, 42, 8, 50, 50, 55);
    bg.addColorStop(0, p.bg1);
    bg.addColorStop(1, p.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 100, 100);

    // Shirt
    ctx.beginPath();
    ctx.moveTo(15, 100);
    ctx.quadraticCurveTo(20, 70, 50, 68);
    ctx.quadraticCurveTo(80, 70, 85, 100);
    ctx.closePath();
    ctx.fillStyle = p.shirt;
    ctx.fill();

    // Accent collar
    fillRound(ctx, 41, 70, 18, 12, 5, p.acc);

    // Head
    ctx.beginPath();
    ctx.ellipse(50, 45, 21, 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fdd5b1';
    ctx.fill();

    // Hair
    ctx.beginPath();
    ctx.arc(50, 39, 23, Math.PI, Math.PI * 2);
    ctx.fillStyle = p.hair;
    ctx.fill();

    // Gamer headphones
    if (type === 'gamer') {
      ctx.strokeStyle = p.acc;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(50, 42, 26, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      fillRound(ctx, 20, 38, 8, 18, 4, p.acc);
      fillRound(ctx, 72, 38, 8, 18, 4, p.acc);
    }

    // Eyes & Smile
    [41, 59].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, 45, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex - 1, 44, 1, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(50, 54, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#9a5b3b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.restore();
  }

  // ==================== HERO ANIMATED HD 2D PC SHOWCASE ====================
  function drawHeroPC(canvas, tick) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    // Draw in crisp 200x160 logical coordinates scaled 3x to 600x480 HD
    ctx.scale(W / 200, H / 160);

    // Ambient studio backdrop
    const bg = ctx.createRadialGradient(130, 70, 10, 100, 80, 130);
    bg.addColorStop(0, '#172544');
    bg.addColorStop(1, '#090e1c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 200, 160);

    // Subtle desk surface with glossy edge
    const desk = ctx.createLinearGradient(0, 133, 0, 160);
    desk.addColorStop(0, '#1e293b');
    desk.addColorStop(1, '#0f172a');
    ctx.fillStyle = desk;
    ctx.fillRect(0, 133, 200, 27);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.fillRect(0, 133, 200, 1.5);

    // Ultrawide Monitor (left)
    fillRound(ctx, 10, 38, 86, 58, 5, '#0f172a', '#475569', 1.5);
    const scr = ctx.createLinearGradient(14, 42, 92, 92);
    scr.addColorStop(0, '#0c1f44');
    scr.addColorStop(1, '#081229');
    fillRound(ctx, 14, 42, 78, 50, 3, scr);

    // Screen UI telemetry
    fillRound(ctx, 17, 45, 72, 7, 2, 'rgba(37, 99, 235, 0.65)');
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 4px "Inter", sans-serif';
    ctx.fillText('SYSTEM TELEMETRY • 38°C', 20, 50);

    // Smooth animated frequency bars
    for (let i = 0; i < 9; i++) {
      const bh = 6 + Math.abs(Math.sin(tick * 0.05 + i * 0.6)) * 22;
      const barG = ctx.createLinearGradient(0, 88 - bh, 0, 88);
      barG.addColorStop(0, i % 2 === 0 ? '#22d3ee' : '#a78bfa');
      barG.addColorStop(1, 'rgba(34, 211, 238, 0.2)');
      fillRound(ctx, 19 + i * 7.6, 88 - bh, 5.2, bh, 2, barG);
    }

    // Monitor Stand
    fillRound(ctx, 49, 96, 8, 28, 2, '#334155');
    fillRound(ctx, 35, 123, 36, 5, 2.5, '#475569', '#64748b', 0.8);

    // RGB Mechanical Keyboard
    fillRound(ctx, 14, 137, 74, 12, 3, '#1e293b', '#334155', 1);
    for (let i = 0; i < 12; i++) {
      fillRound(ctx, 18 + i * 5.6, 140, 4, 2.5, 1, rgbColor(tick, i));
      fillRound(ctx, 18 + i * 5.6, 144, 4, 2.5, 1, '#64748b');
    }

    // Sleek Tempered-Glass Gaming PC Tower (right)
    const caseG = ctx.createLinearGradient(106, 20, 190, 134);
    caseG.addColorStop(0, '#27344f');
    caseG.addColorStop(1, '#0f172a');
    fillRound(ctx, 106, 22, 84, 111, 7, caseG, '#475569', 1.5);

    // Glass interior window
    fillRound(ctx, 112, 28, 54, 78, 4, '#090e1a', '#1e293b', 1);
    // Motherboard
    fillRound(ctx, 115, 32, 44, 56, 3, '#1e293b', '#334155', 0.8);
    // CPU RGB Cooler
    drawSmoothFan(ctx, 121, 38, 19, tick, true, true, '#22d3ee');
    // RGB RAM
    fillRound(ctx, 145, 37, 3.5, 19, 1.5, rgbColor(tick, 1));
    fillRound(ctx, 151, 37, 3.5, 19, 1.5, rgbColor(tick, 3));
    // GPU with LED strip
    fillRound(ctx, 117, 66, 44, 14, 3, '#27324a', '#4ade80', 1);
    fillRound(ctx, 121, 69, 36, 2.5, 1, rgbColor(tick, 5));
    // PSU Shroud
    fillRound(ctx, 112, 108, 54, 20, 3, '#0f172a', '#334155', 1);
    fillRound(ctx, 118, 115, 22, 6, 2, '#fbbf24');

    // Front 3 RGB Fans
    drawSmoothFan(ctx, 170, 32, 16, tick, true, true, '#22d3ee');
    drawSmoothFan(ctx, 170, 56, 16, tick, true, true, '#a78bfa');
    drawSmoothFan(ctx, 170, 80, 16, tick, true, true, '#f472b6');

    // Soft glass glare reflection
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(114, 30); ctx.lineTo(138, 30); ctx.lineTo(114, 76);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  // ==================== WORKBENCH HITBOXES (320x220 LOGICAL SPACE) ====================
  const ZONES = {
    mb:        { x: 62,  y: 24,  w: 150, h: 128, label: 'ช่องเมนบอร์ด (Motherboard)' },
    cpu:       { x: 96,  y: 42,  w: 40,  h: 40,  label: 'ซ็อกเก็ตซีพียู (CPU Socket)' },
    ram:       { x: 150, y: 34,  w: 38,  h: 56,  label: 'สล็อตแรม Dual Channel (A2/B2)' },
    ssd:       { x: 94,  y: 86,  w: 58,  h: 16,  label: 'สล็อต M.2 NVMe SSD' },
    gpu:       { x: 60,  y: 108, w: 154, h: 30,  label: 'สล็อตการ์ดจอ PCIe x16' },
    psu:       { x: 46,  y: 160, w: 96,  h: 40,  label: 'ช่องพาวเวอร์ซัพพลาย (PSU)' },
    fans:      { x: 248, y: 30,  w: 32,  h: 112, label: 'จุดติดพัดลมเคส (Case Fans)' },
    fansRear:  { x: 36,  y: 34,  w: 24,  h: 48,  label: 'พัดลมหลังเคส (Rear Exhaust)' },
    cable_24:  { x: 193, y: 46,  w: 18,  h: 40,  label: 'หัวต่อไฟเมนบอร์ด 24-Pin ATX' },
    cable_cpu: { x: 74,  y: 22,  w: 22,  h: 14,  label: 'หัวต่อไฟซีพียู 8-Pin EPS' },
    cable_fan: { x: 134, y: 24,  w: 18,  h: 14,  label: 'หัวต่อพัดลม CPU_FAN' },
    cable_gpu: { x: 182, y: 102, w: 22,  h: 16,  label: 'หัวต่อไฟการ์ดจอ 8-Pin PCIe' }
  };

  // ==================== MAIN HD 2D WORKBENCH RENDERER (960x660 -> 3x 320x220) ====================
  function drawWorkbench(ctx, state, tick, particles) {
    ctx.imageSmoothingEnabled = true;
    const CW = ctx.canvas.width;
    const CH = ctx.canvas.height;
    ctx.clearRect(0, 0, CW, CH);

    ctx.save();
    ctx.scale(CW / 320, CH / 220);

    // 1. Modern Studio Workbench Backdrop
    const bg = ctx.createRadialGradient(160, 100, 20, 160, 110, 200);
    bg.addColorStop(0, '#131d35');
    bg.addColorStop(1, '#080c17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 320, 220);

    // Subtle engineering grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x < 320; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 220); ctx.stroke();
    }
    for (let y = 0; y < 220; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(320, y); ctx.stroke();
    }

    // Anti-static ESD Workbench Mat
    fillRound(ctx, 16, 206, 288, 10, 3, '#1e293b', '#334155', 0.8);

    // 2. PC Case Outer Chassis (x:34, y:12, w:252, h:196)
    fillRound(ctx, 44, 205, 24, 5, 2, '#090d16');
    fillRound(ctx, 252, 205, 24, 5, 2, '#090d16');

    const chassisG = ctx.createLinearGradient(34, 12, 286, 208);
    chassisG.addColorStop(0, '#28344f');
    chassisG.addColorStop(0.5, '#1a2338');
    chassisG.addColorStop(1, '#0f172a');
    fillRound(ctx, 34, 12, 252, 196, 8, chassisG, '#475569', 1.4);

    // Interior recessed chamber
    fillRound(ctx, 42, 20, 236, 180, 4, '#0c1220', '#1e293b', 1);

    // Top mesh vents
    for (let x = 76; x < 240; x += 7) {
      fillRound(ctx, x, 14, 4.5, 3.5, 1.5, '#090e1a');
    }
    // Front mesh ventilation (right edge)
    fillRound(ctx, 279, 25, 4.5, 170, 2, '#090e1a');
    for (let y = 29; y < 190; y += 5) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(280, y, 2.5, 2);
    }

    // Power LED indicator (top-right)
    const ledCol = state.poweredOn ? '#4ade80' : (state.psuSwitch ? '#fbbf24' : '#334155');
    ctx.save();
    if (state.poweredOn || state.psuSwitch) {
      ctx.shadowColor = ledCol;
      ctx.shadowBlur = 5;
    }
    fillRound(ctx, 266, 14, 10, 3.5, 1.5, ledCol);
    ctx.restore();

    // PSU Shroud Divider
    const shroudG = ctx.createLinearGradient(42, 155, 278, 162);
    shroudG.addColorStop(0, '#26324d');
    shroudG.addColorStop(1, '#151e33');
    fillRound(ctx, 42, 155, 236, 6, 1.5, shroudG, '#334155', 0.7);
    fillRound(ctx, 42, 161, 236, 39, 3, '#080d18');

    // Rubber cable routing grommets
    [[218, 48, 10, 26], [218, 96, 10, 26], [156, 148, 22, 6]].forEach(([gx, gy, gw, gh]) => {
      fillRound(ctx, gx, gy, gw, gh, 3, '#050811', '#27344f', 1);
    });

    // Brass Motherboard Standoffs (when MB not installed)
    if (!state.installed.mb) {
      const sx = [68, 136, 204];
      const sy = [30, 86, 144];
      sx.forEach((x) => sy.forEach((y) => {
        const sg = ctx.createRadialGradient(x - 0.5, y - 0.5, 0.3, x, y, 2.8);
        sg.addColorStop(0, '#fef08a');
        sg.addColorStop(0.6, '#d97706');
        sg.addColorStop(1, '#78350f');
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = sg;
        ctx.fill();
      }));
    }

    // 3. Installed Motherboard
    const mbPart = state.parts.mb;
    if (state.installed.mb) {
      const mbCol = mbPart.color || '#1e293b';
      const mbAcc = mbPart.accent || '#38bdf8';
      const mbG = ctx.createLinearGradient(62, 24, 212, 152);
      mbG.addColorStop(0, mbCol);
      mbG.addColorStop(1, '#0f172a');
      fillRound(ctx, 62, 24, 150, 128, 4, mbG, '#475569', 1.2);

      // Subtle PCB circuit traces
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(84, 82); ctx.lineTo(146, 82);
      ctx.moveTo(84, 85); ctx.lineTo(132, 85);
      ctx.moveTo(148, 96); ctx.lineTo(188, 96);
      ctx.moveTo(190, 86); ctx.lineTo(190, 130);
      ctx.stroke();

      // Rear I/O Shroud + VRM Metallic Heatsinks
      fillRound(ctx, 64, 28, 16, 48, 3, '#0f172a', mbAcc, 1);
      fillRound(ctx, 67, 34, 10, 3, 1.5, mbAcc);
      const vrmG = ctx.createLinearGradient(84, 28, 130, 38);
      vrmG.addColorStop(0, '#475569');
      vrmG.addColorStop(1, '#1e293b');
      fillRound(ctx, 84, 28, 46, 10, 2, vrmG, '#64748b', 0.8);
      fillRound(ctx, 82, 42, 10, 34, 2, vrmG, '#64748b', 0.8);

      // 8-Pin CPU EPS Header
      fillRound(ctx, 76, 24, 14, 7, 1.5, '#0f172a', state.cables.cpu ? '#4ade80' : '#fbbf24', 1);
      // CPU_FAN Header
      fillRound(ctx, 136, 26, 12, 6, 1.5, '#0f172a', state.cables.fan ? '#4ade80' : '#f472b6', 1);

      // CPU Socket
      fillRound(ctx, 98, 44, 36, 36, 3, '#334155', '#94a3b8', 1.1);
      fillRound(ctx, 102, 48, 28, 28, 2, '#1e293b');
      ctx.fillStyle = '#ca8a04';
      for (let py = 50; py < 74; py += 3) {
        for (let px0 = 104; px0 < 128; px0 += 3) {
          ctx.fillRect(px0, py, 1.6, 1.6);
        }
      }
      // Alignment corner triangle
      ctx.beginPath();
      ctx.moveTo(102, 76); ctx.lineTo(108, 76); ctx.lineTo(102, 70);
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();

      // 4 RAM DIMM Slots (A1, A2, B1, B2)
      const slotLabels = ['A1', 'A2', 'B1', 'B2'];
      for (let i = 0; i < 4; i++) {
        const rx = 154 + i * 8;
        const isDualSlot = (i === 1 || i === 3);
        fillRound(ctx, rx, 36, 5, 50, 1.5, isDualSlot ? '#0c4a6e' : '#0f172a', isDualSlot ? '#38bdf8' : '#334155', 0.9);
        fillRound(ctx, rx + 0.8, 33.5, 3.4, 2.5, 0.8, '#94a3b8');
        fillRound(ctx, rx + 0.8, 86, 3.4, 2.5, 0.8, '#94a3b8');
        ctx.fillStyle = isDualSlot ? '#38bdf8' : '#64748b';
        ctx.font = 'bold 3.6px "Inter", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(slotLabels[i], rx + 2.5, 93);
      }

      // 24-Pin ATX Header
      fillRound(ctx, 198, 50, 9, 32, 2, '#0f172a', state.cables.atx24 ? '#4ade80' : '#fbbf24', 1);

      // M.2 NVMe Slot
      fillRound(ctx, 96, 89, 54, 10, 2, '#0f172a', '#475569', 0.9);
      fillRound(ctx, 97.5, 91, 5, 6, 1, '#fbbf24');
      ctx.beginPath();
      ctx.arc(147, 94, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();

      // PCIe x16 Reinforced Steel Slot
      fillRound(ctx, 74, 114, 78, 8, 2, '#020617', '#cbd5e1', 1.4);
      fillRound(ctx, 76, 117, 74, 2, 1, '#1e293b');
      // Secondary PCIe x4 slot
      fillRound(ctx, 74, 134, 44, 6, 1.5, '#020617', '#475569', 1);

      // Chipset Heatsink + CMOS Coin Battery
      fillRound(ctx, 174, 116, 28, 24, 3, '#0f172a', mbAcc, 1);
      fillRound(ctx, 178, 121, 20, 4, 2, mbAcc);
      const batG = ctx.createRadialGradient(160, 132, 1, 161, 133, 5.5);
      batG.addColorStop(0, '#f8fafc');
      batG.addColorStop(1, '#64748b');
      ctx.beginPath();
      ctx.arc(161, 133, 5, 0, Math.PI * 2);
      ctx.fillStyle = batG;
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Corner mounting screws
      [[66, 28], [206, 28], [66, 146], [206, 146]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx + 1.5, sy + 1.5, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#cbd5e1';
        ctx.fill();
      });
    }

    // 4. Installed CPU
    if (state.installed.cpu) {
      fillRound(ctx, 101, 47, 30, 30, 3, '#15803d', '#4ade80', 1);
      const ihs = ctx.createLinearGradient(105, 51, 127, 73);
      ihs.addColorStop(0, '#f8fafc');
      ihs.addColorStop(0.5, '#cbd5e1');
      ihs.addColorStop(1, '#94a3b8');
      fillRound(ctx, 105, 51, 22, 22, 3, ihs, '#475569', 0.9);
      ctx.beginPath();
      ctx.moveTo(103, 75); ctx.lineTo(108, 75); ctx.lineTo(103, 70);
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 4.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CPU', 116, 63.5);
    }

    // 5. Glossy Silver Thermal Paste Dab
    if (state.installed.cpu && !state.installed.cooler && state.pasteAmount > 0) {
      const r = Math.max(2.2, Math.min(10.5, state.pasteAmount / 9.2));
      const pg = ctx.createRadialGradient(116 - r * 0.3, 62 - r * 0.3, 0.5, 116, 62, r);
      pg.addColorStop(0, '#f8fafc');
      pg.addColorStop(0.5, '#cbd5e1');
      pg.addColorStop(1, '#64748b');
      ctx.beginPath();
      ctx.arc(116, 62, r, 0, Math.PI * 2);
      ctx.fillStyle = pg;
      ctx.fill();
    }

    // 6. Installed M.2 NVMe SSD
    if (state.installed.ssd) {
      const sg = ctx.createLinearGradient(98, 89, 149, 99);
      sg.addColorStop(0, '#1e293b');
      sg.addColorStop(1, '#090e1a');
      fillRound(ctx, 98, 89, 51, 10, 2, sg, '#38bdf8', 1);
      fillRound(ctx, 104, 91, 12, 6, 1.5, '#334155');
      fillRound(ctx, 120, 91, 20, 6, 1.5, '#1e293b', '#22d3ee', 0.7);
      ctx.beginPath();
      ctx.arc(147, 94, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
    }

    // 7. Installed RAM Sticks (Dual Channel A2 & B2)
    if (state.installed.ram) {
      const ramPart = state.parts.ram;
      [154 + 8, 154 + 24].forEach((rx, idx) => {
        fillRound(ctx, rx, 35, 6, 52, 2, '#1e293b', '#475569', 0.9);
        const led = ramPart.rgb && state.poweredOn
          ? rgbColor(tick, idx * 3)
          : (ramPart.rgb ? '#38bdf8' : '#64748b');
        ctx.save();
        if (ramPart.rgb && state.poweredOn) {
          ctx.shadowColor = led;
          ctx.shadowBlur = 6;
        }
        fillRound(ctx, rx + 1.2, 37, 3.6, 48, 1.5, led);
        ctx.restore();
        fillRound(ctx, rx + 2.2, 41, 1.6, 40, 0.8, '#0f172a');
      });
    }

    // 8. Installed CPU Cooler
    if (state.installed.cooler) {
      const style = state.parts.cooler.style || 'tower';
      const fanSpin = state.poweredOn && state.cables.fan;
      if (style === 'aio') {
        // Top 240mm Radiator
        fillRound(ctx, 92, 20, 100, 11, 2.5, '#1e293b', '#475569', 1);
        for (let x = 96; x < 188; x += 4.5) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(x, 22, 2, 7);
        }
        // Smooth curved AIO hoses
        drawSmoothCable(ctx, [[128, 56], [148, 46], [154, 31]], '#1e293b', '#475569', 3.4);
        drawSmoothCable(ctx, [[124, 52], [138, 40], [144, 31]], '#1e293b', '#475569', 3.4);
        // Infinity-Mirror Pump Block
        fillRound(ctx, 100, 46, 32, 32, 6, '#0f172a', '#22d3ee', 1.2);
        const ringCol = fanSpin ? rgbColor(tick, 2) : '#334155';
        ctx.save();
        if (fanSpin) { ctx.shadowColor = ringCol; ctx.shadowBlur = 7; }
        ctx.beginPath();
        ctx.arc(116, 62, 10, 0, Math.PI * 2);
        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(116, 62, 5, 0, Math.PI * 2);
        ctx.fillStyle = fanSpin ? '#22d3ee' : '#475569';
        ctx.fill();
      } else if (style === 'tower') {
        // Copper Heatpipe tips
        [102, 110, 118, 126].forEach((cx) => fillRound(ctx, cx, 37.5, 3.2, 4, 1.5, '#ea580c', '#fdba74', 0.6));
        // Brushed Aluminum Heatsink
        const tg = ctx.createLinearGradient(96, 40, 136, 84);
        tg.addColorStop(0, '#94a3b8');
        tg.addColorStop(1, '#475569');
        fillRound(ctx, 96, 40, 40, 44, 4, tg, '#cbd5e1', 1);
        for (let y = 43; y < 82; y += 3) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.fillRect(98, y, 36, 1);
        }
        drawSmoothFan(ctx, 101, 47, 30, tick, fanSpin, true, '#22d3ee');
      } else {
        drawSmoothFan(ctx, 100, 46, 32, tick, fanSpin, false, '#38bdf8');
      }
    }

    // 9. Installed PSU (bottom left)
    if (state.installed.psu) {
      const pg = ctx.createLinearGradient(46, 164, 140, 198);
      pg.addColorStop(0, '#27324a');
      pg.addColorStop(1, '#0f172a');
      fillRound(ctx, 46, 164, 94, 34, 4, pg, '#475569', 1.1);
      // Vent grille
      for (let gx = 52; gx < 84; gx += 4.5) {
        for (let gy = 170; gy < 192; gy += 4.5) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.3, 0, Math.PI * 2);
          ctx.fillStyle = '#080c17';
          ctx.fill();
        }
      }
      // Wattage metallic badge
      fillRound(ctx, 92, 170, 42, 18, 3, '#0f172a', '#fbbf24', 1);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 5.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.parts.psu.capacity + 'W', 113, 179);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 3.6px "Inter", sans-serif';
      ctx.fillText('80+ POWER', 113, 185);
      // Rear I/O Switch
      fillRound(ctx, 36.5, 175, 9, 13, 2, '#090e1a', '#475569', 0.9);
      fillRound(ctx, 38.5, 177.5, 5, 8, 1.5, state.psuSwitch ? '#4ade80' : '#f43f5e');
    }

    // 10. Smooth Curved Braided Power Cables
    if (state.cables.atx24) {
      drawSmoothCable(ctx, [[140, 176], [224, 176], [224, 66], [204, 66]], '#1e293b', '#fbbf24', 4.2);
      fillRound(ctx, 198, 52, 9, 28, 2, '#1e293b', '#fbbf24', 1);
    }
    if (state.cables.cpu) {
      drawSmoothCable(ctx, [[132, 164], [228, 152], [228, 22], [83, 22], [83, 28]], '#1e293b', '#38bdf8', 3.2);
      fillRound(ctx, 77, 24, 12, 7, 1.5, '#0c4a6e', '#38bdf8', 1);
    }
    if (state.cables.fan) {
      drawSmoothCable(ctx, [[128, 46], [136, 36], [142, 30]], '#334155', '#f472b6', 2);
      fillRound(ctx, 137, 26, 10, 6, 1.5, '#831843', '#f472b6', 1);
    }

    // 11. Installed GPU (PCIe x16)
    if (state.installed.gpu) {
      const g = state.parts.gpu;
      const gw = g.fans === 3 ? 156 : (g.fans === 2 ? 136 : 104);
      const gg = ctx.createLinearGradient(60, 110, 60 + gw, 136);
      gg.addColorStop(0, '#334155');
      gg.addColorStop(1, g.color || '#0f172a');
      fillRound(ctx, 60, 110, gw, 26, 4, gg, '#64748b', 1.2);

      // Glowing RGB Side Strip
      const stripCol = state.poweredOn && state.cables.gpu ? (g.accent || '#4ade80') : '#334155';
      ctx.save();
      if (state.poweredOn && state.cables.gpu) { ctx.shadowColor = stripCol; ctx.shadowBlur = 6; }
      fillRound(ctx, 64, 113, gw - 12, 3, 1.5, stripCol);
      ctx.restore();

      // Rear steel bracket
      fillRound(ctx, 56, 108, 4, 30, 1, '#94a3b8');

      // GPU fans
      const fCount = g.fans || 2;
      for (let i = 0; i < fCount; i++) {
        const fx = 72 + i * 38;
        if (fx + 18 < 60 + gw) {
          drawSmoothFan(ctx, fx, 118, 16, tick, state.poweredOn && state.cables.gpu, false, g.accent);
        }
      }
      // 8-Pin PCIe Power Port
      fillRound(ctx, 60 + gw - 24, 107, 14, 6, 1.5, '#090e1a', state.cables.gpu ? '#4ade80' : '#f43f5e', 1);
    }

    // 12. GPU 8-Pin PCIe Cable
    if (state.cables.gpu && state.installed.gpu) {
      const g = state.parts.gpu;
      const gw = g.fans === 3 ? 156 : (g.fans === 2 ? 136 : 104);
      const gx = 60 + gw - 18;
      drawSmoothCable(ctx, [[140, 184], [190, 184], [190, 146], [gx, 136], [gx, 112]], '#1e293b', '#4ade80', 3.2);
      fillRound(ctx, gx - 5, 107, 12, 6, 1.5, '#14532d', '#4ade80', 1);
    }

    // 13. Case Airflow Fans (Rear Exhaust + 3 Front Intake)
    if (state.installed.fans) {
      const spin = state.poweredOn;
      drawSmoothFan(ctx, 40, 42, 20, tick, spin, true, '#fb923c');
      drawSmoothFan(ctx, 254, 42, 22, tick, spin, true, '#38bdf8');
      drawSmoothFan(ctx, 254, 72, 22, tick, spin, true, '#38bdf8');
      drawSmoothFan(ctx, 254, 102, 22, tick, spin, true, '#38bdf8');
    }

    // 14. Smooth Airflow Visualization Streams
    if (state.showAirflow) {
      const offset = (tick * 1.6) % 44;
      ctx.save();
      ctx.lineCap = 'round';
      for (let row = 0; row < 3; row++) {
        const y = 52 + row * 30;
        for (let k = 0; k < 3; k++) {
          const ax = 266 - ((offset + k * 42) % 120);
          const ag = ctx.createLinearGradient(ax, y, ax + 14, y);
          ag.addColorStop(0, '#22d3ee');
          ag.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.strokeStyle = ag;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(ax + 14, y); ctx.stroke();
        }
      }
      for (let k = 0; k < 2; k++) {
        const ax = 128 - ((offset + k * 48) % 90);
        const hg = ctx.createLinearGradient(ax, 50, ax + 14, 50);
        hg.addColorStop(0, '#f43f5e');
        hg.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.strokeStyle = hg;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(ax, 50); ctx.lineTo(ax + 14, 50); ctx.stroke();

        const ay = 104 - ((offset + k * 42) % 86);
        const vg = ctx.createLinearGradient(140 + k * 34, ay, 140 + k * 34, ay + 12);
        vg.addColorStop(0, '#fb923c');
        vg.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.strokeStyle = vg;
        ctx.beginPath(); ctx.moveTo(140 + k * 34, ay); ctx.lineTo(140 + k * 34, ay + 12); ctx.stroke();
      }
      ctx.restore();
    }

    // 15. Tempered Glass Side Panel Overlay
    if (state.glassClosed) {
      fillRound(ctx, 42, 20, 236, 180, 4, 'rgba(148, 210, 255, 0.08)', 'rgba(186, 230, 253, 0.25)', 1);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(50, 22); ctx.lineTo(118, 22); ctx.lineTo(44, 128); ctx.lineTo(44, 60);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
      ctx.restore();
      // Brushed thumbscrews
      [[47, 25], [273, 25], [47, 195], [273, 195]].forEach(([tx, ty]) => {
        ctx.beginPath();
        ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#94a3b8';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      });
    }

    // 16. Interactive Drop Zone Highlights
    const activeZones = state.highlightZones || [];
    const pulseAlpha = 0.16 + Math.sin(tick * 0.12) * 0.08;
    activeZones.forEach((zk) => {
      const z = ZONES[zk];
      if (!z) return;
      ctx.save();
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 6;
      fillRound(ctx, z.x, z.y, z.w, z.h, 4, `rgba(34, 211, 238, ${pulseAlpha})`, '#22d3ee', 1.6);
      ctx.restore();
    });

    if (state.hoverZone && ZONES[state.hoverZone]) {
      const hz = ZONES[state.hoverZone];
      fillRound(ctx, hz.x, hz.y, hz.w, hz.h, 4, null, 'rgba(255, 255, 255, 0.75)', 1);
    }

    // 17. Smooth Spark / Confetti Particles
    if (particles && particles.length) {
      particles.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });
    }

    ctx.restore();
  }

  // ==================== MODERN HD DIGITAL CERTIFICATE RENDERER ====================
  function drawCertificate(canvas, data) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    const CW = canvas.width;
    const CH = canvas.height;
    ctx.clearRect(0, 0, CW, CH);

    ctx.save();
    // Draw in logical 720x440 scaled smoothly to 1080x660 (1.5x Retina HD)
    const W = 720;
    const H = 440;
    ctx.scale(CW / W, CH / H);

    // 1. Deep navy modern gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.5, '#131d38');
    bg.addColorStop(1, '#090e1a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft ambient radial glow
    const glow = ctx.createRadialGradient(W / 2, 120, 20, W / 2, 140, 320);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 2. Elegant Double Gold & Cyan Rounded Frame
    fillRound(ctx, 12, 12, W - 24, H - 24, 14, null, '#f59e0b', 2.5);
    fillRound(ctx, 20, 20, W - 40, H - 40, 10, null, 'rgba(56, 189, 248, 0.55)', 1.5);

    // Corner gold accents
    [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
    });

    // 3. Header Banner
    const hdrG = ctx.createLinearGradient(110, 30, W - 110, 74);
    hdrG.addColorStop(0, 'rgba(14, 165, 233, 0.18)');
    hdrG.addColorStop(1, 'rgba(124, 58, 237, 0.18)');
    fillRound(ctx, 90, 28, W - 180, 46, 10, hdrG, 'rgba(56, 189, 248, 0.5)', 1.2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 18px "Inter", sans-serif';
    ctx.fillText('PC BUILDER ACADEMY', W / 2, 49);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px "Chakra Petch", sans-serif';
    ctx.fillText('ใบรับรองผลการเรียนรู้และการฝึกปฏิบัติการประกอบคอมพิวเตอร์ (CERTIFICATE OF MASTERY)', W / 2, 67);

    // 4. Student Info
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px "Chakra Petch", sans-serif';
    ctx.fillText('ขอมอบเกียรติบัตรฉบับนี้ให้แก่', W / 2, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px "Chakra Petch", sans-serif';
    ctx.fillText(data.studentName || 'นักเรียน / ผู้เรียน (ยังไม่ระบุชื่อ)', W / 2, 126);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 13.5px "Chakra Petch", sans-serif';
    const idText = data.studentId ? `รหัสนักเรียน: ${data.studentId}` : 'รหัสนักเรียน: -';
    const roomText = data.studentRoom ? `ชั้น/ห้อง: ${data.studentRoom}` : 'ชั้น/ห้อง: -';
    const diffText = `ระดับความยาก: ${data.difficultyLabel || 'NORMAL'}`;
    ctx.fillText(`${idText}   •   ${roomText}   •   ${diffText}`, W / 2, 150);

    // Divider
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(56, 164, W - 112, 1.2);

    // 5. Left HD PC Icon + Right Grade Seal
    const offPc = document.createElement('canvas');
    offPc.width = 144;
    offPc.height = 144;
    drawIconSprite(offPc, 'pc');
    ctx.drawImage(offPc, 46, 178, 72, 72);

    const sealG = ctx.createLinearGradient(W - 134, 176, W - 48, 256);
    sealG.addColorStop(0, 'rgba(245, 158, 11, 0.2)');
    sealG.addColorStop(1, 'rgba(15, 23, 42, 0.9)');
    fillRound(ctx, W - 134, 176, 86, 80, 12, sealG, '#fbbf24', 1.8);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11px "Chakra Petch", sans-serif';
    ctx.fillText('เกรดรวม', W - 91, 194);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 36px "Inter", sans-serif';
    ctx.fillText(data.overallGrade || 'B', W - 91, 232);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 12px "Chakra Petch", sans-serif';
    ctx.fillText(`Mastery ${data.mastery}%`, W - 91, 249);

    // Summary lines
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 14px "Chakra Petch", sans-serif';
    ctx.fillText('ผลการประเมินรายโหมดการเรียนรู้ (5 MODES SUMMARY)', 136, 192);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px "Chakra Petch", sans-serif';
    ctx.fillText(`• โหมด 1 ฝึกสอน 12 ขั้นตอน: ${data.tutorialText}`, 136, 214);
    ctx.fillText(`• โหมด 2 ทดสอบจับเวลา: ${data.challengeText}`, 136, 234);
    ctx.fillText(`• โหมด 3 ภารกิจจัดสเปก: ${data.missionsText}   |   โหมด 4 ศูนย์ซ่อม: ${data.repairsText}`, 136, 254);

    // 6. Five Metric Cards
    const metrics = [
      { label: 'โหมดฝึกสอน', val: data.tutorialShort, col: '#4ade80' },
      { label: 'จับเวลาดีที่สุด', val: data.bestTimeText, col: '#38bdf8' },
      { label: 'ภารกิจจัดสเปก', val: data.missionsShort, col: '#fbbf24' },
      { label: 'ศูนย์ซ่อม BIOS', val: data.repairsShort, col: '#f472b6' },
      { label: 'แบบทดสอบวัดผล', val: data.quizShort, col: '#a78bfa' }
    ];
    const boxW = 118;
    const gap = 10;
    const startX = Math.floor((W - (metrics.length * boxW + (metrics.length - 1) * gap)) / 2);

    metrics.forEach((m, idx) => {
      const bx = startX + idx * (boxW + gap);
      fillRound(ctx, bx, 272, boxW, 56, 8, 'rgba(30, 41, 59, 0.75)', 'rgba(148, 163, 184, 0.25)', 1);
      fillRound(ctx, bx + 12, 273, boxW - 24, 3, 1.5, m.col);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px "Chakra Petch", sans-serif';
      ctx.fillText(m.label, bx + boxW / 2, 293);
      ctx.fillStyle = m.col;
      ctx.font = 'bold 15px "Chakra Petch", sans-serif';
      ctx.fillText(m.val, bx + boxW / 2, 316);
    });

    // 7. Footer: Verification Code + Instructor Sign-off
    const offProf = document.createElement('canvas');
    offProf.width = 128;
    offProf.height = 128;
    drawMentor(offProf, 'celebrate', 0);
    ctx.save();
    ctx.beginPath();
    ctx.arc(W - 190, 370, 26, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(offProf, W - 216, 344, 52, 52);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(W - 190, 370, 26, 0, Math.PI * 2);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px "Chakra Petch", sans-serif';
    ctx.fillText(`รหัสตรวจสอบ (Verify Code): ${data.verifyCode}`, 42, 362);
    ctx.fillText(`วันที่ออกรายงาน: ${data.dateStr}`, 42, 381);
    ctx.fillStyle = '#4ade80';
    ctx.fillText(`เหรียญตราที่ปลดล็อก: ${data.badgesText}`, 42, 400);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 13px "Chakra Petch", sans-serif';
    ctx.fillText('Prof.Watcharapong', W - 154, 366);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px "Chakra Petch", sans-serif';
    ctx.fillText('หัวหน้าห้องปฏิบัติการ', W - 154, 384);
    ctx.fillText('Pixel PC Academy', W - 154, 400);

    ctx.restore();
  }

  return {
    ZONES,
    drawIconSprite,
    drawMentor,
    drawClientAvatar,
    drawHeroPC,
    drawWorkbench,
    drawCertificate
  };
})();
