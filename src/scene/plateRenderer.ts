import type { CaseItem } from '../data/cases';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawGlassNav(
  ctx: CanvasRenderingContext2D,
  w: number,
  brand: string,
  links: string[],
  isLightPaper: boolean
) {
  const ink = isLightPaper ? '#14171f' : '#ffffff';
  const inkSoft = isLightPaper ? '#2f3542' : '#e2e8f2';

  ctx.save();
  if (!isLightPaper) {
    ctx.shadowColor = 'rgba(7, 10, 18, 0.85)';
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = ink;
  ctx.font = '600 18px "Geist Variable", sans-serif';
  ctx.fillText(brand.toLowerCase().split(' ')[0], 42, 48);

  ctx.shadowBlur = 0;
  const pillW = Math.min(410, links.length * 64 + 34);
  const pillX = (w - pillW) * 0.5;
  roundRectPath(ctx, pillX, 26, pillW, 30, 15);
  ctx.fillStyle = isLightPaper ? 'rgba(20,23,31,0.08)' : 'rgba(7,10,18,0.74)';
  ctx.fill();
  ctx.strokeStyle = isLightPaper ? 'rgba(20,23,31,0.28)' : 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = '500 11px "Geist Variable", sans-serif';
  ctx.fillStyle = inkSoft;
  ctx.textAlign = 'center';
  const step = pillW / (links.length + 0.5);
  links.forEach((lbl, idx) => {
    ctx.fillText(lbl, pillX + step * (idx + 0.75), 45);
  });

  roundRectPath(ctx, w - 98, 26, 56, 30, 15);
  ctx.fillStyle = isLightPaper ? 'rgba(20,23,31,0.10)' : 'rgba(7,10,18,0.74)';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fillText('menu', w - 70, 45);
  ctx.restore();
}

function drawMossBranch(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  // Vibrant cerulean sky matching EasyLog showcase plate
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#124aa3');
  sky.addColorStop(0.55, '#3b88e2');
  sky.addColorStop(1, '#9cd0fb');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient cloud wash right behind headline
  const haze = ctx.createRadialGradient(w * 0.25, h * 0.25, 20, w * 0.35, h * 0.3, w * 0.6);
  haze.addColorStop(0, 'rgba(255,255,255,0.16)');
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, w, h);

  // Giant white serif italic headline sized safely to never collide with right-hand caption
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(10,36,82,0.28)';
  ctx.shadowBlur = 18;
  ctx.font = 'italic 400 84px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroHeading, 46, 162);
  ctx.fillText(item.heroItalic, 46, 236);
  ctx.restore();

  // Top right caption tucked cleanly clear of headline
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.textAlign = 'right';
  ctx.font = '400 13.5px "Geist Variable", sans-serif';
  ctx.fillText('Turn scattered telemetry and', w - 46, 114);
  ctx.fillText('silent logs into living strata.', w - 46, 134);
  ctx.restore();

  // Sweeping gnarled curved wooden limb (parametric S-curve spline + natural forks)
  const sampleBranch = (t: number): [number, number, number] => {
    const x = 60 + t * (w + 40);
    const base = h * 0.88 - t * h * 0.56;
    const wave = Math.sin(t * Math.PI * 2.15) * 44 - Math.cos(t * Math.PI * 4.2) * 14;
    const rad = 52 * (1 - t * 0.42) + Math.sin(t * 14) * 5;
    return [x, base + wave, rad];
  };

  // Drop shadow behind limb
  ctx.save();
  for (let i = 0; i <= 90; i++) {
    const [bx, by, r] = sampleBranch(i / 90);
    ctx.fillStyle = 'rgba(9, 26, 56, 0.24)';
    ctx.beginPath();
    ctx.arc(bx + 10, by + 22, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sculpted weathered bark cross-sections & deep longitudinal grain
  for (let i = 0; i <= 140; i++) {
    const t = i / 140;
    const [bx, by, r] = sampleBranch(t);
    const bark = ctx.createRadialGradient(bx - r * 0.25, by - r * 0.35, 2, bx, by, r);
    bark.addColorStop(0, '#856548');
    bark.addColorStop(0.45, '#59402c');
    bark.addColorStop(0.82, '#332215');
    bark.addColorStop(1, '#1b110a');
    ctx.fillStyle = bark;
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 1.15, r * 0.88, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bark shadow creases along twist
  ctx.strokeStyle = 'rgba(20, 12, 6, 0.55)';
  ctx.lineWidth = 2.4;
  for (let s = 0; s < 5; s++) {
    ctx.beginPath();
    for (let i = 0; i <= 70; i++) {
      const t = i / 70;
      const [bx, by, r] = sampleBranch(t);
      const off = Math.sin(t * 12 + s * 1.3) * r * 0.52;
      if (i === 0) ctx.moveTo(bx, by + off);
      else ctx.lineTo(bx, by + off);
    }
    ctx.stroke();
  }

  // Lush irregular chartreuse & emerald velvet moss cushions clinging to top ridge & crevices
  const seed = item.id * 9.7 + 1.3;
  for (let cluster = 0; cluster < 18; cluster++) {
    const tc = 0.08 + (cluster / 18) * 0.86;
    const [cx, cy, r] = sampleBranch(tc);
    const clumpSpread = 22 + ((cluster * 13) % 18);
    for (let dot = 0; dot < 18; dot++) {
      const ox = (Math.sin(cluster * 5.3 + dot * 2.1 + seed) * 0.85) * clumpSpread;
      const oy = -r * 0.45 - Math.abs(Math.cos(cluster * 3.1 + dot * 1.7 + seed)) * clumpSpread * 0.55;
      const dr = 5 + ((cluster + dot) % 6) * 2.2;
      const g = ctx.createRadialGradient(cx + ox - 2, cy + oy - 2, 1, cx + ox, cy + oy, dr);
      g.addColorStop(0, dot % 3 === 0 ? '#d8f444' : '#9ed424');
      g.addColorStop(0.55, '#599816');
      g.addColorStop(1, '#264f0a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Bottom-right caption & acid-lime pill CTA
  ctx.save();
  roundRectPath(ctx, w * 0.72 - 12, h - 178, 198, 50, 10);
  ctx.fillStyle = 'rgba(8, 22, 46, 0.80)';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '400 13px "Geist Variable", sans-serif';
  ctx.fillText('Structured insight without', w * 0.72, h - 158);
  ctx.fillText('losing the story behind it.', w * 0.72, h - 140);

  roundRectPath(ctx, w * 0.72, h - 118, 174, 44, 22);
  ctx.fillStyle = item.accent;
  ctx.fill();
  ctx.fillStyle = '#0c1606';
  ctx.font = '600 13px "Geist Variable", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Start uncovering', w * 0.72 + 87, h - 91);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Main', 'Platform', 'Use', 'Cases', 'Contact'], false);
}

function drawMacroIris(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  // Dramatic blue-black atmospheric macro gradient
  const bg = ctx.createRadialGradient(w * 0.58, h * 0.44, 15, w * 0.55, h * 0.48, w * 0.68);
  bg.addColorStop(0, '#1e3252');
  bg.addColorStop(0.45, '#0d1526');
  bg.addColorStop(1, '#060911');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle warm cheekbone illumination on right
  const faceGlow = ctx.createRadialGradient(w * 0.78, h * 0.56, 20, w * 0.74, h * 0.52, 290);
  faceGlow.addColorStop(0, 'rgba(165, 125, 108, 0.42)');
  faceGlow.addColorStop(0.55, 'rgba(84, 65, 58, 0.16)');
  faceGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = faceGlow;
  ctx.fillRect(0, 0, w, h);

  // Macro Almond Eye & Deep Blue Optical Iris
  const ex = w * 0.59;
  const ey = h * 0.43;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex - 185, ey + 6);
  ctx.quadraticCurveTo(ex, ey - 118, ex + 185, ey);
  ctx.quadraticCurveTo(ex, ey + 105, ex - 185, ey + 6);
  ctx.closePath();
  ctx.clip();

  const sclera = ctx.createRadialGradient(ex, ey, 35, ex, ey, 190);
  sclera.addColorStop(0, '#d8e2ee');
  sclera.addColorStop(0.65, '#4e5d72');
  sclera.addColorStop(1, '#0a0f18');
  ctx.fillStyle = sclera;
  ctx.fillRect(ex - 200, ey - 130, 400, 260);

  const irisR = 84;
  const irisGrad = ctx.createRadialGradient(ex, ey, 18, ex, ey, irisR);
  irisGrad.addColorStop(0, '#0f2c66');
  irisGrad.addColorStop(0.38, item.accent);
  irisGrad.addColorStop(0.76, '#144294');
  irisGrad.addColorStop(1, '#040a16');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(ex, ey, irisR, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 140; i++) {
    const a = (i / 140) * Math.PI * 2;
    const len = 26 + ((i * 19) % 50);
    ctx.strokeStyle = i % 3 === 0 ? item.accent2 : 'rgba(98,176,255,0.52)';
    ctx.lineWidth = i % 5 === 0 ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a) * 24, ey + Math.sin(a) * 24);
    ctx.lineTo(ex + Math.cos(a) * len, ey + Math.sin(a) * len);
    ctx.stroke();
  }

  ctx.fillStyle = '#020408';
  ctx.beginPath();
  ctx.arc(ex, ey, 25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.ellipse(ex - 16, ey - 18, 9, 5.5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ex + 20, ey + 16, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.setLineDash([4, 6]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ex, ey, 126, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '400 44px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading, 46, 176);
  ctx.fillText(item.heroItalic, 46, 224);

  roundRectPath(ctx, w - 216, 124, 170, 58, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.stroke();
  ctx.fillStyle = item.accent;
  ctx.beginPath();
  ctx.arc(w - 184, 153, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 11px "Geist Variable", sans-serif';
  ctx.fillText(item.eyebrow, w - 156, 157);

  ctx.fillStyle = '#ffffff';
  ctx.font = '500 126px "Geist Variable", sans-serif';
  ctx.fillText(item.title, 42, h - 38);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Overview', 'Optics', 'Care', 'Consult'], false);
}

function drawOceanVortex(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  const cx = w * 0.5;
  const cy = h * 0.54;

  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, w * 0.68);
  bg.addColorStop(0, '#0d3659');
  bg.addColorStop(0.55, '#0a4d82');
  bg.addColorStop(1, '#040a16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  for (let ring = 0; ring < 46; ring++) {
    const r = 90 + ring * 10.5;
    const startA = ring * 0.42;
    const span = 1.6 + (ring % 4) * 0.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + span);
    ctx.strokeStyle =
      ring % 3 === 0 ? 'rgba(165, 234, 255, 0.34)' : 'rgba(54, 178, 245, 0.28)';
    ctx.lineWidth = ring % 5 === 0 ? 5.5 : 2.2;
    ctx.stroke();
  }

  const portal = ctx.createRadialGradient(cx, cy, 12, cx, cy, 160);
  portal.addColorStop(0, '#85d2ff');
  portal.addColorStop(0.55, '#2272ad');
  portal.addColorStop(1, 'rgba(3, 12, 26, 0)');
  ctx.fillStyle = portal;
  ctx.beginPath();
  ctx.arc(cx, cy, 160, 0, Math.PI * 2);
  ctx.fill();

  // Silhouette sailboat
  ctx.fillStyle = '#030811';
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 52);
  ctx.lineTo(cx + 46, cy + 52);
  ctx.lineTo(cx + 34, cy + 68);
  ctx.lineTo(cx - 32, cy + 68);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 2, cy - 84);
  ctx.lineTo(cx - 34, cy + 44);
  ctx.lineTo(cx - 2, cy + 44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy - 66);
  ctx.lineTo(cx + 4, cy + 44);
  ctx.lineTo(cx + 34, cy + 44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '400 32px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading, 46, 200);
  ctx.font = 'italic 400 38px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, 238);

  ctx.textAlign = 'right';
  ctx.font = '400 28px "Geist Variable", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText('and every horizon', w - 46, 202);
  ctx.font = 'italic 400 34px "Instrument Serif", Georgia, serif';
  ctx.fillText('feels infinite.', w - 46, 238);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Routes', 'Vessels', 'Journal', 'Book'], false);
}

function drawIsoArchitecture(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  ctx.fillStyle = item.bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(20,24,34,0.06)';
  ctx.lineWidth = 1;
  for (let x = 40; x < w; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 70); ctx.lineTo(x, h - 32); ctx.stroke();
  }
  for (let y = 70; y < h; y += 48) {
    ctx.beginPath(); ctx.moveTo(32, y); ctx.lineTo(w - 32, y); ctx.stroke();
  }

  const cx = w * 0.52;
  const drawIsoBox = (bx: number, by: number, bw: number, bd: number, bh: number, fillTop: string, fillL: string, fillR: string) => {
    const dx = bw * 0.866;
    const dy = bw * 0.5;
    const dx2 = bd * 0.866;
    const dy2 = bd * 0.5;
    const topY = by - bh;

    ctx.beginPath();
    ctx.moveTo(bx, topY);
    ctx.lineTo(bx + dx, topY + dy);
    ctx.lineTo(bx + dx - dx2, topY + dy + dy2);
    ctx.lineTo(bx - dx2, topY + dy2);
    ctx.closePath();
    ctx.fillStyle = fillTop;
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,28,38,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bx - dx2, topY + dy2);
    ctx.lineTo(bx + dx - dx2, topY + dy + dy2);
    ctx.lineTo(bx + dx - dx2, topY + dy + dy2 + bh);
    ctx.lineTo(bx - dx2, topY + dy2 + bh);
    ctx.closePath();
    ctx.fillStyle = fillL;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bx + dx - dx2, topY + dy + dy2);
    ctx.lineTo(bx + dx, topY + dy);
    ctx.lineTo(bx + dx, topY + dy + bh);
    ctx.lineTo(bx + dx - dx2, topY + dy + dy2 + bh);
    ctx.closePath();
    ctx.fillStyle = fillR;
    ctx.fill();
    ctx.stroke();
  };

  drawIsoBox(cx + 12, 415, 165, 165, 58, '#f5f6f4', '#dcded9', '#c4c7c0');
  drawIsoBox(cx + 4, 355, 130, 130, 82, '#f9f9f8', '#e2e4df', '#cbcec7');
  drawIsoBox(cx - 4, 272, 95, 95, 94, '#ffffff', '#e8e9e5', '#d0d2cb');
  drawIsoBox(cx - 10, 178, 62, 62, 66, '#ffffff', item.accent, '#2a4168');

  const drawCalloutCard = (x: number, y: number, cw: number, ch: number, bgCol: string, title: string, txtCol: string) => {
    roundRectPath(ctx, x, y, cw, ch, 8);
    ctx.fillStyle = bgCol;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,34,0.20)';
    ctx.stroke();
    ctx.fillStyle = txtCol;
    ctx.font = '600 13px "Geist Variable", sans-serif';
    ctx.fillText(title, x + 16, y + 28);
    ctx.fillStyle = txtCol === '#ffffff' ? '#f4ebe7' : '#3d4352';
    ctx.font = '400 11px "Geist Variable", sans-serif';
    ctx.fillText('Structural Tolerance · 0.4mm', x + 16, y + 48);
  };

  drawCalloutCard(52, 138, 224, 72, '#14223b', `${item.heroHeading} ${item.heroItalic}`, '#ffffff');
  drawCalloutCard(w - 266, 194, 214, 70, '#a83b1d', item.scope, '#ffffff');
  drawCalloutCard(w - 280, 424, 228, 72, '#ffffff', `${item.eyebrow} · ${item.year}`, '#14171f');

  ctx.strokeStyle = 'rgba(20,24,34,0.34)';
  ctx.beginPath();
  ctx.moveTo(276, 174);
  ctx.lineTo(cx - 32, 232);
  ctx.moveTo(w - 266, 228);
  ctx.lineTo(cx + 76, 304);
  ctx.stroke();

  drawGlassNav(ctx, w, item.title, ['Practice', 'Works', 'Drawings', 'Contact'], true);
}

function drawSilkRibbon(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, item.bg);
  bg.addColorStop(0.5, '#111626');
  bg.addColorStop(1, '#080b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.60, h * 0.48, 24, w * 0.56, h * 0.5, w * 0.62);
  glow.addColorStop(0, item.accent + '88');
  glow.addColorStop(0.45, item.accent2 + '33');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '500 120px "Geist Variable", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(item.heroHeading, w * 0.48, h * 0.52);
  ctx.restore();

  const seed = item.id * 1.3;
  ctx.save();
  for (let p = 0; p < 18; p++) {
    const off = (p - 9) * 5.2;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const x = t * (w + 80) - 40;
      const y =
        h * 0.54 +
        Math.sin(t * Math.PI * 2.2 + seed + p * 0.08) * 145 +
        Math.cos(t * Math.PI * 4.0 - seed) * 44 +
        off;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = p % 4 === 0 ? '#ffffff' : p % 2 === 0 ? item.accent : item.accent2;
    ctx.globalAlpha = p === 9 ? 0.95 : 0.28;
    ctx.lineWidth = p === 9 ? 11 : 3.5;
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#dce1eb';
  ctx.font = 'italic 400 44px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, h - 52);
  ctx.textAlign = 'right';
  ctx.font = '500 14px "Geist Variable", sans-serif';
  ctx.fillText(item.eyebrow.toUpperCase(), w - 46, h - 56);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Vision', 'Lab', 'Work', 'Contact'], false);
}

function drawSoundWave(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  const bg = ctx.createRadialGradient(w * 0.52, h * 0.65, 30, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, item.accent + '44');
  bg.addColorStop(0.55, '#0a1024');
  bg.addColorStop(1, '#060812');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.52;
  const cy = h * 0.66;

  for (let ring = 2; ring < 26; ring++) {
    const rX = ring * 19;
    const rY = ring * 7.8;
    const dots = 26 + ring * 4;
    const bright = Math.exp(-Math.pow((ring - 12) / 6, 2));
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * Math.PI * 2;
      const px = cx + Math.cos(a) * rX;
      const py = cy + Math.sin(a) * rY - Math.sin(ring * 0.55) * 8;
      ctx.fillStyle = ring % 2 === 0 ? item.accent : item.accent2;
      ctx.globalAlpha = 0.18 + bright * 0.75;
      ctx.beginPath();
      ctx.arc(px, py, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const orbR = 38;
  const orb = ctx.createRadialGradient(cx - 10, cy - 12, 4, cx, cy, orbR * 2.4);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.28, item.accent2);
  orb.addColorStop(0.58, item.accent);
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(cx, cy, orbR * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 62px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading.toUpperCase(), 46, 162);
  ctx.fillStyle = item.accent2;
  ctx.font = 'italic 400 66px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, 224);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Product', 'Models', 'Latency', 'Docs'], false);
}

function drawHardwareMacro(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  // Rich brushed-gunmetal vignette with warm glowing hardware radiance
  const bg = ctx.createRadialGradient(w * 0.66, h * 0.54, 40, w * 0.52, h * 0.5, w * 0.7);
  bg.addColorStop(0, item.accent + '66');
  bg.addColorStop(0.45, '#131722');
  bg.addColorStop(1, '#090b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.66;
  const cy = h * 0.54;

  // Machined anodized rectangular chassis plate tilted cleanly
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.18);
  roundRectPath(ctx, -195, -142, 390, 284, 30);
  const metal = ctx.createLinearGradient(-195, -142, 195, 142);
  metal.addColorStop(0, '#3a4256');
  metal.addColorStop(0.45, '#1b202e');
  metal.addColorStop(1, '#0d1018');
  ctx.fillStyle = metal;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner metallic brushed ring + warm LED halo
  const led = ctx.createRadialGradient(0, 0, 56, 0, 0, 122);
  led.addColorStop(0, item.accent);
  led.addColorStop(0.65, item.accent + '55');
  led.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = led;
  ctx.beginPath();
  ctx.arc(0, 0, 122, 0, Math.PI * 2);
  ctx.fill();

  const dial = ctx.createLinearGradient(-72, -72, 72, 72);
  dial.addColorStop(0, '#5a647a');
  dial.addColorStop(0.5, '#252b38');
  dial.addColorStop(1, '#0e1118');
  ctx.fillStyle = dial;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = item.accent2;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Specular cap highlight
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(-20, -24, 36, 18, -0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 84, Math.sin(a) * 84);
    ctx.lineTo(Math.cos(a) * 95, Math.sin(a) * 95);
    ctx.stroke();
  }
  ctx.restore();

  // Left vertical/editorial bold product statement
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 58px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading, 46, h * 0.44);
  ctx.fillStyle = item.accent2;
  ctx.font = 'italic 400 62px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, h * 0.55);

  ctx.fillStyle = '#dce1eb';
  ctx.font = '400 14px "Geist Variable", sans-serif';
  ctx.fillText(item.scope, 46, h * 0.64);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Specs', 'Acoustics', 'Hardware', 'Pre-Order'], false);
}

function drawCloudSunburst(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  const sky = ctx.createRadialGradient(w * 0.52, h * 0.38, 12, w * 0.52, h * 0.38, w * 0.62);
  sky.addColorStop(0, '#ffffff');
  sky.addColorStop(0.14, '#8dbcf8');
  sky.addColorStop(0.46, '#1c4bb8');
  sky.addColorStop(1, '#0c1d58');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const cx = w * 0.52;
  const cy = h * 0.38;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - 0.04) * 650, cy + Math.sin(a - 0.04) * 650);
    ctx.lineTo(cx + Math.cos(a + 0.04) * 650, cy + Math.sin(a + 0.04) * 650);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.fill();
  }
  ctx.restore();

  const lowerScrim = ctx.createLinearGradient(0, h * 0.52, 0, h);
  lowerScrim.addColorStop(0, 'rgba(10, 26, 78, 0)');
  lowerScrim.addColorStop(0.5, 'rgba(10, 26, 78, 0.55)');
  lowerScrim.addColorStop(1, 'rgba(7, 18, 56, 0.84)');
  ctx.fillStyle = lowerScrim;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(7, 18, 56, 0.85)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 72px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading, w * 0.5, h * 0.72);
  ctx.font = 'italic 400 78px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, w * 0.5, h * 0.84);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Storage', 'Pricing', 'Nodes', 'Launch'], false);
}

function drawBankingSlab(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, item.bg);
  bg.addColorStop(0.55, '#0c1532');
  bg.addColorStop(1, '#060a18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const aura = ctx.createRadialGradient(w * 0.68, h * 0.55, 20, w * 0.65, h * 0.55, 390);
  aura.addColorStop(0, item.accent + 'dd');
  aura.addColorStop(0.55, item.accent2 + '33');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.66, h * 0.56);
  ctx.rotate(-0.24);
  roundRectPath(ctx, -185, -114, 370, 228, 22);
  const slab = ctx.createLinearGradient(-185, -114, 185, 114);
  slab.addColorStop(0, item.accent + 'ee');
  slab.addColorStop(0.45, 'rgba(255,255,255,0.24)');
  slab.addColorStop(1, 'rgba(10,16,32,0.92)');
  ctx.fillStyle = slab;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 2;
  ctx.stroke();

  roundRectPath(ctx, -142, -32, 48, 36, 6);
  ctx.fillStyle = item.accent2;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 54px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading, 46, 178);
  ctx.fillStyle = item.accent2;
  ctx.font = 'italic 400 58px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, 234);

  ctx.fillStyle = '#dce1eb';
  ctx.font = '400 13px "Geist Variable", sans-serif';
  ctx.fillText(item.eyebrow, 46, h - 54);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Treasury', 'Yield', 'Security', 'Access'], false);
}

function drawKineticStreak(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  ctx.fillStyle = item.bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const ray = ctx.createLinearGradient(0, h, w, 0);
  ray.addColorStop(0, 'rgba(0,0,0,0)');
  ray.addColorStop(0.45, item.accent + 'cc');
  ray.addColorStop(0.55, item.accent2 + 'ff');
  ray.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.55);
  ctx.fillStyle = ray;
  ctx.fillRect(-650, -90, 1300, 180);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = item.accent2;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(w * 0.66, h * 0.48, 128, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.arc(w * 0.66, h * 0.48, 172, 0.3, 4.9);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 62px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading.toUpperCase(), 46, h * 0.46);
  ctx.fillStyle = item.accent2;
  ctx.font = 'italic 400 66px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, h * 0.58);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 18px "Geist Variable", sans-serif';
  ctx.fillText(item.eyebrow, w * 0.66 - 68, h * 0.49);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Aero', 'Carbon', 'Benchmarks', 'Order'], false);
}

function drawDuskVoyage(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  const horiz = h * 0.62;
  const sky = ctx.createLinearGradient(0, 0, 0, horiz);
  sky.addColorStop(0, item.bg);
  sky.addColorStop(0.55, item.accent + '88');
  sky.addColorStop(1, item.accent2);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horiz);

  const sea = ctx.createLinearGradient(0, horiz, 0, h);
  sea.addColorStop(0, '#0f1622');
  sea.addColorStop(1, '#06090f');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horiz, w, h - horiz);

  const refl = ctx.createRadialGradient(w * 0.62, horiz + 14, 10, w * 0.62, horiz + 36, 260);
  refl.addColorStop(0, item.accent + 'dd');
  refl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = refl;
  ctx.fillRect(0, horiz - 80, w, 280);

  ctx.fillStyle = '#120d0a';
  ctx.beginPath();
  ctx.moveTo(0, horiz + 12);
  ctx.quadraticCurveTo(w * 0.3, horiz - 28, w * 0.56, horiz + 8);
  ctx.quadraticCurveTo(w * 0.78, horiz + 24, w, horiz - 18);
  ctx.lineTo(w, horiz + 40);
  ctx.lineTo(0, horiz + 40);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '400 54px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading, 46, 178);
  ctx.font = 'italic 400 62px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, 238);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '500 22px "Geist Variable", sans-serif';
  ctx.fillText(item.eyebrow, 46, h - 52);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Origin', 'Chapters', 'Journal', 'Visit'], false);
}

function drawGalleryWarm(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  // Architectural sunlit plaster room with dramatic travertine shadow play
  const wall = ctx.createLinearGradient(0, 0, w, h);
  wall.addColorStop(0, item.bg);
  wall.addColorStop(0.65, '#26211c');
  wall.addColorStop(1, '#141210');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  // Diagonal architectural sunlight window projection
  const beam = ctx.createLinearGradient(w * 0.34, 60, w * 0.92, h);
  beam.addColorStop(0, item.accent + '88');
  beam.addColorStop(0.5, item.accent2 + '33');
  beam.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(w * 0.42, 70);
  ctx.lineTo(w * 0.96, 70);
  ctx.lineTo(w * 0.78, h);
  ctx.lineTo(w * 0.24, h);
  ctx.closePath();
  ctx.fill();

  // Warm sculpted architectural column & pedestal
  const colGrad = ctx.createLinearGradient(w * 0.64, 128, w * 0.88, h - 60);
  colGrad.addColorStop(0, item.accent + '44');
  colGrad.addColorStop(1, '#12100e');
  ctx.fillStyle = colGrad;
  ctx.fillRect(w * 0.64, 128, w * 0.24, h - 188);
  ctx.fillStyle = item.accent;
  ctx.fillRect(w * 0.64, 128, 3.5, h - 188);

  // Botanical / architectural framed vignette card bottom right
  roundRectPath(ctx, w * 0.52, h * 0.32, 164, 212, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 58px "Geist Variable", sans-serif';
  ctx.fillText(item.heroHeading, 46, h - 152);
  ctx.fillStyle = item.accent2;
  ctx.font = 'italic 400 64px "Instrument Serif", Georgia, serif';
  ctx.fillText(item.heroItalic, 46, h - 94);
  ctx.fillStyle = '#dce1eb';
  ctx.font = '400 13px "Geist Variable", sans-serif';
  ctx.fillText(item.eyebrow, 46, h - 52);
  ctx.restore();

  drawGlassNav(ctx, w, item.title, ['Spaces', 'Index', 'Archive', 'Press'], false);
}

function drawStudioManifesto(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  // Deep graphite-obsidian architectural manifesto plate (zero white blowout)
  ctx.fillStyle = '#14161d';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural drafting rules
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 64; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 64; y < h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Crisp 1px hairline off-white architectural border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Top monospace metadata row
  ctx.fillStyle = '#b4bac6';
  ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('[ 00 / MANIFESTO ]', 58, 78);

  ctx.textAlign = 'right';
  ctx.font = '500 12.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('ZERO HANDOFFS · DIRECT PRODUCTION', w - 58, 78);
  ctx.textAlign = 'left';

  // Horizontal hairline rule
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(58, 102);
  ctx.lineTo(w - 58, 102);
  ctx.lineWidth = 1;
  ctx.stroke();

  // Crisp off-white headline typography
  ctx.fillStyle = '#ededed';
  ctx.font = '500 80px "Geist Variable", sans-serif';
  ctx.fillText('Direct', 58, 276);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 400 92px "Instrument Serif", Georgia, serif';
  ctx.fillText('Engineering.', 58, 366);

  // Manifesto statement & spec bar
  ctx.fillStyle = '#b4bac6';
  ctx.font = '400 20px "Geist Variable", sans-serif';
  ctx.fillText(item.line, 58, 444);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(58, h - 114, 242, 40);
  ctx.fillStyle = '#ededed';
  ctx.font = '500 12.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('SHADER → PRODUCTION', 78, h - 89);

  ctx.fillStyle = '#b4bac6';
  ctx.textAlign = 'right';
  ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('60 FPS DETERMINISTIC', w - 58, h - 89);
  ctx.restore();
}

function drawStudioEngine(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  ctx.fillStyle = '#14161d';
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient platinum radial gradient
  const glow = ctx.createRadialGradient(w * 0.72, h * 0.45, 20, w * 0.72, h * 0.45, 360);
  glow.addColorStop(0, 'rgba(237, 237, 237, 0.12)');
  glow.addColorStop(0.6, 'rgba(138, 143, 152, 0.03)');
  glow.addColorStop(1, 'rgba(20, 22, 29, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Wireframe geometric globe / manifold on right side
  const cx = w * 0.74;
  const cy = h * 0.48;
  const rad = 186;
  ctx.strokeStyle = 'rgba(237, 237, 237, 0.24)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    const ry = rad * (1 - Math.abs(i) * 0.22);
    ctx.beginPath();
    ctx.ellipse(cx, cy + i * 32, Math.max(24, ry * 0.92), 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let j = 0; j < 6; j++) {
    const rot = (j / 6) * Math.PI;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad * Math.abs(Math.cos(rot)), rad, 0.18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Scrolling GLSL kernel snippet block
  const glslLines = [
    'precision highp float;',
    'uniform float uTime, uHover;',
    'uniform vec2 uResolution;',
    'vec3 traceObsidian(vec3 ro, vec3 rd) {',
    '  float d = length(cross(rd, ro));',
    '  float fres = pow(1.0 - max(dot(-rd, n), 0.0), 4.0);',
    '  vec3 spec = vec3(0.93) * fres * 0.85;',
    '  return mix(vec3(0.027, 0.031, 0.043), spec, 0.65);',
    '}',
    '// 60 FPS LOCKED · WEBGPU STAGED',
  ];
  ctx.fillStyle = '#8e95a2';
  ctx.font = '400 13px "JetBrains Mono", ui-monospace, monospace';
  glslLines.forEach((line, idx) => {
    ctx.fillText(line, 56, 126 + idx * 24);
  });

  // Core metadata & bold title
  ctx.fillStyle = '#b4bac6';
  ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('[ 01 / CORE ]', 56, 74);

  ctx.fillStyle = '#ededed';
  ctx.font = '500 62px "Geist Variable", sans-serif';
  ctx.fillText('Shaderwright', 54, h - 150);
  ctx.fillStyle = '#c8cdd6';
  ctx.font = 'italic 400 68px "Instrument Serif", Georgia, serif';
  ctx.fillText('Engine', 54, h - 90);

  ctx.fillStyle = '#b4bac6';
  ctx.font = '500 13.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(item.line, 54, h - 50);
  ctx.restore();
}

function drawStudioPersonnel(ctx: CanvasRenderingContext2D, w: number, h: number, item: CaseItem) {
  ctx.fillStyle = '#14161d';
  ctx.fillRect(0, 0, w, h);

  // Studio rim light halo behind monochrome silhouette
  const halo = ctx.createRadialGradient(w * 0.68, h * 0.44, 18, w * 0.68, h * 0.44, 290);
  halo.addColorStop(0, 'rgba(237, 237, 237, 0.22)');
  halo.addColorStop(0.55, 'rgba(140, 146, 158, 0.07)');
  halo.addColorStop(1, 'rgba(20, 22, 29, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Stylized high-contrast sculpted portrait / torso silhouette
  const px = w * 0.68;
  const py = h * 0.42;
  ctx.fillStyle = '#101218';
  ctx.strokeStyle = 'rgba(237, 237, 237, 0.34)';
  ctx.lineWidth = 1.5;

  // Shoulders bust
  ctx.beginPath();
  ctx.moveTo(px - 150, h - 48);
  ctx.quadraticCurveTo(px - 120, py + 95, px - 36, py + 72);
  ctx.lineTo(px + 36, py + 72);
  ctx.quadraticCurveTo(px + 120, py + 95, px + 150, h - 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head silhouette with sharp directional studio rim key
  ctx.beginPath();
  ctx.ellipse(px, py - 8, 54, 68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fine camera reticle crosshair around portrait
  ctx.strokeStyle = 'rgba(237, 237, 237, 0.28)';
  ctx.beginPath();
  ctx.arc(px, py - 4, 128, 0, Math.PI * 2);
  ctx.moveTo(px - 154, py - 4);
  ctx.lineTo(px - 102, py - 4);
  ctx.moveTo(px + 102, py - 4);
  ctx.lineTo(px + 154, py - 4);
  ctx.stroke();

  // Fine analog film grain speckles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  for (let i = 0; i < 650; i++) {
    const gx = ((i * 7919) % w);
    const gy = ((i * 6271) % h);
    ctx.fillRect(gx, gy, 1.5, 1.5);
  }

  ctx.fillStyle = '#b4bac6';
  ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('[ 02 / STUDIO ]', 56, 74);

  ctx.fillStyle = '#ededed';
  ctx.font = '500 58px "Geist Variable", sans-serif';
  ctx.fillText('Lead Wright', 54, h - 150);
  ctx.fillStyle = '#c8cdd6';
  ctx.font = 'italic 400 66px "Instrument Serif", Georgia, serif';
  ctx.fillText('& Personnel', 54, h - 90);

  ctx.fillStyle = '#b4bac6';
  ctx.font = '400 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(item.line, 54, h - 50);
  ctx.restore();
}

export interface RenderPlateOptions {
  width?: number;
  height?: number;
}

/**
 * Generates sharp bespoke case plates (default 1024x640, or 512x320 in `lite` tier)
 * for curved screens, hover preview thumbnails, and full-bleed fallback plates.
 */
export function renderCasePlate(item: CaseItem, options?: RenderPlateOptions): HTMLCanvasElement {
  const targetW = options?.width ?? 1024;
  const targetH = options?.height ?? 640;
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  if (targetW !== w || targetH !== h) {
    ctx.scale(targetW / w, targetH / h);
  }

  switch (item.style) {
    case 'studio-manifesto':
      drawStudioManifesto(ctx, w, h, item);
      break;
    case 'studio-engine':
      drawStudioEngine(ctx, w, h, item);
      break;
    case 'studio-personnel':
      drawStudioPersonnel(ctx, w, h, item);
      break;
    case 'moss-branch':
      drawMossBranch(ctx, w, h, item);
      break;
    case 'macro-iris':
      drawMacroIris(ctx, w, h, item);
      break;
    case 'ocean-vortex':
      drawOceanVortex(ctx, w, h, item);
      break;
    case 'iso-architecture':
      drawIsoArchitecture(ctx, w, h, item);
      break;
    case 'silk-ribbon':
      drawSilkRibbon(ctx, w, h, item);
      break;
    case 'sound-wave':
      drawSoundWave(ctx, w, h, item);
      break;
    case 'hardware-macro':
      drawHardwareMacro(ctx, w, h, item);
      break;
    case 'cloud-sunburst':
      drawCloudSunburst(ctx, w, h, item);
      break;
    case 'banking-slab':
      drawBankingSlab(ctx, w, h, item);
      break;
    case 'kinetic-streak':
      drawKineticStreak(ctx, w, h, item);
      break;
    case 'dusk-voyage':
      drawDuskVoyage(ctx, w, h, item);
      break;
    case 'gallery-warm':
      drawGalleryWarm(ctx, w, h, item);
      break;
  }

  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.36, w * 0.5, h * 0.5, w * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(
    1,
    item.style === 'iso-architecture'
      ? 'rgba(7,8,11,0.12)'
      : 'rgba(7,8,11,0.24)'
  );
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  return canvas;
}

/** Encodes a lightweight WebP (fallback JPEG) thumbnail data URL on demand for DOM previews. */
export function renderCasePlateDataUrl(
  item: CaseItem,
  options: RenderPlateOptions = { width: 512, height: 320 }
): string {
  const canvas = renderCasePlate(item, options);
  const webp = canvas.toDataURL('image/webp', 0.84);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/jpeg', 0.85);
}
