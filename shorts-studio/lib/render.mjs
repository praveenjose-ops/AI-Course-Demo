// Draws one video frame on a 1080x1920 canvas. Shared by the preview and the export.
import { ICON_PATHS } from './icons.mjs';
import { COUNTDOWN, chunkAt, itemAt } from './timeline.mjs';
import { getCategory } from './categories.mjs';

export const W = 1080;
export const H = 1920;

export const THEMES = {
  amber: { name: 'Amber', bg: '#1c1308', bg2: '#3a2408', accent: '#ffb627', soft: '#ffd98a' },
  ocean: { name: 'Ocean', bg: '#071530', bg2: '#0f2f66', accent: '#4cc3ff', soft: '#b5e6ff' },
  violet: { name: 'Violet', bg: '#170c33', bg2: '#321a6b', accent: '#c4a1ff', soft: '#e4d6ff' },
  rose: { name: 'Rose', bg: '#2a0b1c', bg2: '#5a1638', accent: '#ff7eb0', soft: '#ffc9de' },
  forest: { name: 'Forest', bg: '#08201a', bg2: '#124536', accent: '#6ee7a0', soft: '#c4f5d8' },
  teal: { name: 'Teal', bg: '#04201f', bg2: '#0a4745', accent: '#2ee6d0', soft: '#b4f7ee' },
  clay: { name: 'Clay', bg: '#24120c', bg2: '#4f2616', accent: '#ff9466', soft: '#ffd0bb' },
};

const FONT = '"Poppins", "Nirmala UI", sans-serif';
const font = (size, weight = 700) => `${weight} ${Math.round(size)}px ${FONT}`;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
const pop = (x) => {
  const t = clamp(x) - 1;
  return 1 + 2.4 * t * t * t + 1.4 * t * t;
};

export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all([500, 600, 700, 800].flatMap((w) => [document.fonts.load(font(40, w), 'Aa'), document.fonts.load(font(40, w), 'क')])).catch(() => {});
}

const paths = new Map();
function icon(ctx, name, cx, cy, size, color, width = 1.8) {
  if (!paths.has(name)) paths.set(name, (ICON_PATHS[name] || ICON_PATHS.bulb).map((d) => new Path2D(d)));
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of paths.get(name)) ctx.stroke(p);
  ctx.restore();
}

function box(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function wrap(ctx, text, maxW) {
  const lines = [];
  let cur = '';
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && ctx.measureText(next).width > maxW) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Finds the largest size at which text fits the given box.
function fit(ctx, text, maxW, maxLines, size, min = 30, weight = 800) {
  let s = size;
  let lines;
  for (;;) {
    ctx.font = font(s, weight);
    lines = wrap(ctx, text, maxW);
    const widest = Math.max(0, ...lines.map((l) => ctx.measureText(l).width));
    if ((lines.length <= maxLines && widest <= maxW) || s <= min) break;
    s -= 4;
  }
  return { lines, size: s, lh: s * 1.28, height: lines.length * s * 1.28 };
}

function text(ctx, f, x, y, color, align = 'center', weight = 800) {
  ctx.font = font(f.size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  f.lines.forEach((l, i) => ctx.fillText(l, x, y + f.lh * (i + 0.5)));
}

function enter(ctx, p, cx, cy, draw, dy = 60) {
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(p * 1.6);
  const s = 0.85 + 0.15 * pop(p);
  ctx.translate(cx, cy + (1 - ease(p)) * dy);
  ctx.scale(s, s);
  ctx.translate(-cx, -cy);
  draw();
  ctx.restore();
}

function background(ctx, th, t, seed) {
  const g = ctx.createLinearGradient(0, 0, W * 0.6, H);
  g.addColorStop(0, th.bg2);
  g.addColorStop(1, th.bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const bx = W / 2 + Math.sin(t * 0.4 + seed) * 260;
  const by = 760 + Math.cos(t * 0.3 + seed * 2) * 220;
  const r = ctx.createRadialGradient(bx, by, 0, bx, by, 760);
  r.addColorStop(0, th.accent + '40');
  r.addColorStop(1, th.accent + '00');
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  const off = (t * 14) % 90;
  for (let x = 45; x < W; x += 90) for (let y = -90 + off; y < H; y += 90) ctx.fillRect(x, y, 5, 5);
}

function cover(ctx, img, p, i) {
  const z = 1.04 + 0.1 * (i % 2 ? 1 - p : p);
  const s = Math.max(W / img.width, H / img.height) * z;
  const w = img.width * s;
  const h = img.height * s;
  const drift = (p - 0.5) * 30 * (i % 2 ? -1 : 1);
  ctx.drawImage(img, (W - w) / 2 + drift, (H - h) / 2, w, h);
}

function shade(ctx, heavy) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0.7)');
  g.addColorStop(0.3, heavy ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.45)');
  g.addColorStop(0.6, heavy ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.2)');
  g.addColorStop(0.8, 'rgba(0,0,0,0.75)');
  g.addColorStop(1, 'rgba(0,0,0,0.85)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function badge(ctx, name, cx, cy, r, th, t) {
  ctx.save();
  ctx.strokeStyle = th.accent + '66';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 22]);
  ctx.lineDashOffset = -t * 30;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = th.accent + '2e';
  ctx.fill();
  ctx.strokeStyle = th.accent;
  ctx.lineWidth = 5;
  ctx.stroke();
  icon(ctx, name, cx, cy + Math.sin(t * 2) * 6, r * 1.1, th.accent, 1.6);
}

const CARD = 'rgba(255,255,255,0.10)';
const EDGE = 'rgba(255,255,255,0.18)';
const X = 90;
const CW = W - 180;

function drawScene(ctx, item, i, t, th, img, lang) {
  const sc = item.scene;
  const lt = t - item.start;
  const p = clamp(lt / item.duration);
  const at = (d, len = 0.5) => clamp((lt - d) / len);
  // Items appear spread across the spoken part of the scene.
  const stagger = (k, n) => at(0.35 + (k * Math.min(item.speak * 0.6, n * 1.1)) / Math.max(n, 1));

  if (img) {
    cover(ctx, img, p, i);
    shade(ctx, !['hook', 'takeaway'].includes(sc.kind));
  } else background(ctx, th, t, i * 1.7);

  const head = (y, size = 84, lines = 2) => {
    const f = fit(ctx, sc.headline, CW, lines, size, 44);
    enter(ctx, at(0), W / 2, y + f.height / 2, () => text(ctx, f, W / 2, y, '#fff'));
    return y + f.height;
  };

  switch (sc.kind) {
    case 'stat': {
      head(330);
      const f = fit(ctx, sc.big, CW, 1, 300, 90);
      let shown = f;
      if (/^\d{2,4}$/.test(sc.big) && lt < 0.9) {
        const n = Number(sc.big);
        const from = n > 1000 && n < 2100 ? n - 40 : 0;
        shown = { ...f, lines: [String(Math.round(from + (n - from) * ease(lt / 0.9)))] };
      }
      enter(ctx, at(0.1, 0.6), W / 2, 780, () => {
        text(ctx, shown, W / 2, 780 - f.height / 2, th.accent);
        const bw = 320 * ease(at(0.4, 0.6));
        box(ctx, W / 2 - bw / 2, 780 + f.height / 2 + 10, bw, 12, 6, th.soft);
      });
      if (!img) enter(ctx, at(0.5), W / 2, 1130, () => icon(ctx, sc.icon, W / 2, 1130, 130, th.soft));
      break;
    }
    case 'formula': {
      head(320, 76);
      const f = fit(ctx, sc.big, CW - 80, 2, 120, 50);
      const bh = f.height + 110;
      enter(ctx, at(0.15), W / 2, 560 + bh / 2, () => {
        box(ctx, X, 560, CW, bh, 40, th.accent);
        text(ctx, f, W / 2, 615, th.bg);
      });
      sc.items.slice(0, 3).forEach((s, k, a) => {
        const y = 560 + bh + 50 + k * 130;
        const g = fit(ctx, s, CW - 120, 1, 64, 34, 700);
        enter(ctx, stagger(k + 1, a.length + 1), W / 2, y + 55, () => {
          box(ctx, X + 80, y, CW - 160, 110, 28, CARD, EDGE);
          text(ctx, g, W / 2, y + 55 - g.height / 2, '#fff', 'center', 700);
        });
      });
      break;
    }
    case 'list': {
      const top = Math.max(head(320), 460) + 70;
      const n = sc.items.length;
      const rh = n > 3 ? 150 : 175;
      sc.items.forEach((s, k) => {
        const y = top + k * (rh + 28);
        const g = fit(ctx, s, CW - 220, 2, 58, 32, 700);
        enter(ctx, stagger(k, n), W / 2, y + rh / 2, () => {
          box(ctx, X, y, CW, rh, 32, CARD, EDGE);
          ctx.beginPath();
          ctx.arc(X + 85, y + rh / 2, 44, 0, Math.PI * 2);
          ctx.fillStyle = th.accent;
          ctx.fill();
          text(ctx, { lines: [String(k + 1)], size: 46, lh: 60 }, X + 85, y + rh / 2 - 28, th.bg);
          text(ctx, g, X + 165, y + rh / 2 - g.height / 2, '#fff', 'left', 700);
        });
      });
      break;
    }
    case 'compare': {
      const top = Math.max(head(320), 460) + 70;
      sc.items.slice(0, 2).forEach((s, k) => {
        const y = top + k * 330;
        const col = k ? '#5ee39a' : '#ff7a7a';
        const g = fit(ctx, s, CW - 260, 3, 62, 34, 700);
        enter(ctx, k ? at(Math.max(0.9, item.speak * 0.4)) : at(0.3), W / 2, y + 140, () => {
          box(ctx, X, y, CW, 280, 40, k ? 'rgba(40,160,100,0.28)' : 'rgba(200,60,60,0.25)', col);
          icon(ctx, k ? 'tick' : 'x', X + 110, y + 140, 100, col, 3);
          text(ctx, g, X + 200, y + 140 - g.height / 2, '#fff', 'left', 700);
        });
      });
      break;
    }
    case 'quiz': {
      const revealed = t >= item.revealStart;
      const counting = t >= item.countdownStart && !revealed;
      const q = fit(ctx, sc.narration, CW, 4, 68, 40);
      enter(ctx, at(0), W / 2, 300 + q.height / 2, () => text(ctx, q, W / 2, 300, '#fff'));
      const top = Math.max(300 + q.height + 60, 560);
      const rh = sc.options.length > 3 ? 125 : 145;
      sc.options.forEach((o, k) => {
        const y = top + k * (rh + 24);
        const right = revealed && k === sc.answer;
        const g = fit(ctx, o, CW - 230, 2, 54, 30, 700);
        enter(ctx, at(0.3 + k * 0.25), W / 2, y + rh / 2, () => {
          if (revealed && !right) ctx.globalAlpha *= 0.4;
          box(ctx, X, y, CW, rh, 30, right ? '#1f9d5c' : CARD, right ? '#7dffb8' : EDGE);
          box(ctx, X + 24, y + rh / 2 - 42, 84, 84, 22, right ? '#fff' : th.accent);
          if (right) icon(ctx, 'tick', X + 66, y + rh / 2, 56, '#1f9d5c', 3.5);
          else text(ctx, { lines: ['ABCD'[k]], size: 46, lh: 60 }, X + 66, y + rh / 2 - 28, th.bg);
          text(ctx, g, X + 145, y + rh / 2 - g.height / 2, '#fff', 'left', 700);
        });
      });
      if (counting) {
        const left = item.revealStart - t;
        const cy = 1420;
        ctx.lineWidth = 18;
        ctx.strokeStyle = EDGE;
        ctx.beginPath();
        ctx.arc(W / 2, cy, 95, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = th.accent;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(W / 2, cy, 95, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * left) / COUNTDOWN);
        ctx.stroke();
        text(ctx, { lines: [String(Math.ceil(left))], size: 96, lh: 120 }, W / 2, cy - 56, '#fff');
      }
      break;
    }
    default: {
      const take = sc.kind === 'takeaway';
      const f = fit(ctx, sc.headline, CW, 3, 112, 56);
      const label = lang === 'hi' ? 'मुख्य सीख' : 'KEY TAKEAWAY';
      const y = img ? 300 : take ? 830 : 860;
      if (!img) enter(ctx, at(0, 0.6), W / 2, 560, () => badge(ctx, sc.icon, W / 2, 560, 170, th, t));
      enter(ctx, at(img ? 0 : 0.2), W / 2, y + f.height / 2, () => {
        let yy = y;
        if (take) {
          ctx.font = font(36, 700);
          const lw = ctx.measureText(label).width + 70;
          box(ctx, W / 2 - lw / 2, yy - 10, lw, 70, 35, th.accent);
          text(ctx, { lines: [label], size: 36, lh: 70 }, W / 2, yy - 8, th.bg, 'center', 700);
          yy += 110;
        }
        text(ctx, f, W / 2, yy, '#fff');
      });
    }
  }
}

function captions(ctx, item, t, th) {
  const c = chunkAt(item, t);
  if (!c) return;
  const size = 78;
  ctx.font = font(size, 800);
  const space = ctx.measureText(' ').width + 6;
  const lines = [[]];
  let lw = 0;
  for (const w of c.words) {
    const width = ctx.measureText(w.word).width;
    if (lw && lw + width > CW - 40) {
      lines.push([]);
      lw = 0;
    }
    lines[lines.length - 1].push({ ...w, width });
    lw += width + space;
  }
  const lh = 112;
  const y0 = 1430 - (lines.length * lh) / 2;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  lines.forEach((line, li) => {
    const total = line.reduce((n, w) => n + w.width, 0) + space * (line.length - 1);
    const scale = Math.min(1, (W - 80) / total);
    ctx.save();
    ctx.translate(W / 2, y0 + li * lh + lh / 2);
    ctx.scale(scale, scale);
    let x = -total / 2;
    for (const w of line) {
      const on = t >= w.start && t < w.end;
      ctx.lineWidth = 16;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(w.word, x, 0);
      ctx.fillStyle = on ? th.accent : '#fff';
      ctx.fillText(w.word, x, 0);
      x += w.width + space;
    }
    ctx.restore();
  });
  ctx.restore();
}

export function drawFrame(ctx, project, timeline, t, images = {}) {
  ctx.save();
  ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
  const cat = getCategory(project.category);
  const th = THEMES[project.theme] || THEMES[cat?.theme] || THEMES.ocean;
  const i = itemAt(timeline, t);
  if (i < 0) {
    background(ctx, th, 0, 0);
    ctx.restore();
    return;
  }
  const item = timeline.items[i];
  const fade = 0.25;
  if (i > 0 && t - item.start < fade) {
    const prev = timeline.items[i - 1];
    drawScene(ctx, prev, i - 1, prev.end - 0.01, th, images[prev.scene.id], project.lang);
    ctx.globalAlpha = (t - item.start) / fade;
  }
  drawScene(ctx, item, i, t, th, images[item.scene.id], project.lang);
  ctx.globalAlpha = 1;

  // Progress segments
  const n = timeline.items.length;
  const seg = (CW - (n - 1) * 10) / n;
  timeline.items.forEach((it, k) => {
    const x = X + k * (seg + 10);
    box(ctx, x, 110, seg, 10, 5, 'rgba(255,255,255,0.25)');
    const f = clamp((t - it.start) / it.duration);
    if (f > 0) box(ctx, x, 110, seg * f, 10, 5, th.accent);
  });

  const label = (project.channel || (project.lang === 'hi' ? cat?.nameHi : cat?.name) || '').slice(0, 32);
  ctx.font = font(34, 600);
  const lw = ctx.measureText(label).width + 110;
  box(ctx, X, 160, lw, 68, 34, 'rgba(0,0,0,0.35)');
  icon(ctx, cat?.icon || 'bulb', X + 42, 194, 36, th.accent, 2.2);
  text(ctx, { lines: [label], size: 34, lh: 68 }, X + 76, 162, '#fff', 'left', 600);

  if (project.captions !== false) captions(ctx, item, t, th);

  if (project.aiLabel) {
    const s = project.lang === 'hi' ? 'AI से बनाया गया' : 'Made with AI';
    ctx.font = font(30, 600);
    const w = ctx.measureText(s).width + 48;
    box(ctx, W / 2 - w / 2, 1600, w, 56, 28, 'rgba(0,0,0,0.55)');
    text(ctx, { lines: [s], size: 30, lh: 56 }, W / 2, 1601, '#fff', 'center', 600);
  }
  ctx.restore();
}
