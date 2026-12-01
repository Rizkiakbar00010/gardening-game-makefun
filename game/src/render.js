// Sunnybrook Garden — everything the player sees, drawn on one canvas with plain
// canvas shapes (no image files, no network). The playfield is a fixed 1280x720
// logical area scaled to fit the window.

import {
  BEDS, CROPS, CROP_ORDER, FIELD, FONT, PALETTE, PLOT_COUNT, POND, STALL,
} from './config.js';
import { plotStage, plotXY, seasonOf } from './world.js';

/** All clickable rectangles, in logical coordinates. main.js hit-tests with these. */
export function uiLayout() {
  const seedRows = {};
  const basketRows = {};
  CROP_ORDER.forEach((id, i) => {
    seedRows[id] = { x: 10, y: 118 + i * 54, w: 152, h: 48 };
    basketRows[id] = { x: 10, y: 478 + i * 34, w: 152, h: 30 };
  });
  const shopRows = {};
  CROP_ORDER.forEach((id, i) => {
    shopRows[id] = {
      row: { x: 370, y: 168 + i * 62, w: 540, h: 54 },
      buy1: { x: 760, y: 176 + i * 62, w: 66, h: 38 },
      buy5: { x: 834, y: 176 + i * 62, w: 66, h: 38 },
    };
  });
  return {
    seedRows,
    basketRows,
    tools: {
      plant: { x: 196, y: 658, w: 118, h: 54 },
      water: { x: 324, y: 658, w: 118, h: 54 },
      harvest: { x: 452, y: 658, w: 118, h: 54 },
    },
    sell: { x: 596, y: 658, w: 138, h: 54 },
    shop: { x: 744, y: 658, w: 138, h: 54 },
    endDay: { x: 1090, y: 658, w: 150, h: 54 },
    pond: { ...POND },
    stall: { ...STALL },
    shopRows,
    shopClose: { x: 840, y: 566, w: 120, h: 44 },
    reportClose: { x: 580, y: 486, w: 120, h: 44 },
    winContinue: { x: 540, y: 492, w: 200, h: 48 },
    helpClose: { x: 840, y: 566, w: 120, h: 44 },
    calendar: { x: 330, y: 12, cell: 46, gap: 4 },
  };
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  /** Logical point under a client (mouse) point. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
  }

  function viewTransform() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    return { scale: scale * dpr, ox: ox * dpr, oy: oy * dpr };
  }

  // ---- small drawing helpers ----

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    rr(x, y, w, h, 12);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.stroke();
  }

  function text(str, x, y, size, color, align = 'left', weight = '') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function circle(x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function leaf(x, y, len, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -len / 2, len * 0.32, len / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  function drawSun(x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2));
      ctx.lineTo(Math.cos(a) * (r + 2 + r * 0.5), Math.sin(a) * (r + 2 + r * 0.5));
      ctx.stroke();
    }
    circle(0, 0, r, '#ffd23e');
    circle(0, 0, Math.max(1, r * 0.72), '#ffe98a');
    ctx.restore();
  }

  function drawCloud(x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    circle(x, y, 20 * s, 'rgba(255,255,255,0.92)');
    circle(x + 22 * s, y - 8 * s, 24 * s, 'rgba(255,255,255,0.92)');
    circle(x + 48 * s, y, 20 * s, 'rgba(255,255,255,0.92)');
    circle(x + 24 * s, y + 8 * s, 22 * s, 'rgba(255,255,255,0.92)');
  }

  function drawWeatherIcon(kind, x, y, s = 1) {
    if (kind === 'sunny') {
      drawSun(x, y, 11 * s);
    } else if (kind === 'cloudy') {
      drawCloud(x - 14 * s, y, 0.55 * s);
    } else {
      drawCloud(x - 14 * s, y - 3 * s, 0.5 * s);
      ctx.strokeStyle = '#5aa9e6';
      ctx.lineWidth = 2.5 * s;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 18 * s + i * 12 * s, y + 8 * s);
        ctx.lineTo(x - 21 * s + i * 12 * s, y + 15 * s);
        ctx.stroke();
      }
    }
  }

  // ---- crops ----

  function drawCrop(cropId, stage, x, y, t, phase, glow = true, scale = 1) {
    const crop = CROPS[cropId];
    const sway = Math.sin(t * 1.6 + phase) * (stage >= 2 ? 3 : 1.5);
    const base = y + 34;
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(scale, scale);
    ctx.translate(-x, -base);
    if (stage === 0) {
      circle(x - 8, base - 2, 3, '#e8d9b0');
      circle(x + 2, base - 5, 3, '#e8d9b0');
      circle(x + 10, base - 2, 3, '#e8d9b0');
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(sway, 0);
    if (stage === 1) {
      leaf(x - 6, base - 8, 16, -0.5, crop.leaf);
      leaf(x + 6, base - 8, 16, 0.5, crop.leaf);
      leaf(x, base - 12, 18, 0, crop.leaf);
      ctx.restore();
      ctx.restore();
      return;
    }
    // Stem for taller crops.
    if (cropId === 'sunflower' || cropId === 'tomato' || cropId === 'strawberry') {
      ctx.strokeStyle = '#4a7c3a';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x + sway * 0.4, base - (stage === 2 ? 26 : 40));
      ctx.stroke();
    }
    if (cropId === 'lettuce') {
      const r = stage === 2 ? 16 : 24;
      circle(x - r * 0.5, base - r * 0.6, r * 0.75, crop.leaf);
      circle(x + r * 0.5, base - r * 0.6, r * 0.75, crop.leaf);
      circle(x, base - r * 0.9, r * 0.85, '#a8e063');
      if (stage >= 3) {
        circle(x - 8, base - r - 4, 4, '#c9f29b');
        circle(x + 7, base - r - 2, 4, '#c9f29b');
      }
    } else if (cropId === 'carrot') {
      leaf(x - 10, base - 14, 26, -0.6, crop.leaf);
      leaf(x + 10, base - 14, 26, 0.6, crop.leaf);
      leaf(x, base - 20, 30, 0, '#5db85a');
      if (stage >= 3) {
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.moveTo(x - 7, base - 4);
        ctx.lineTo(x + 7, base - 4);
        ctx.lineTo(x, base + 12);
        ctx.closePath();
        ctx.fill();
      }
    } else if (cropId === 'sunflower') {
      leaf(x - 12, base - 16, 22, -0.7, crop.leaf);
      leaf(x + 12, base - 16, 22, 0.7, crop.leaf);
      if (stage >= 2) {
        const hy = base - 44;
        circle(x, hy, stage === 2 ? 10 : 17, '#8a5a2b');
        if (stage >= 3) {
          ctx.fillStyle = crop.fruit;
          for (let i = 0; i < 10; i += 1) {
            const a = (i / 10) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(x + Math.cos(a) * 20, hy + Math.sin(a) * 20, 8, 4, a, 0, Math.PI * 2);
            ctx.fill();
          }
          circle(x, hy, 12, '#8a5a2b');
          circle(x - 3, hy - 3, 2, '#5d3a1a');
          circle(x + 4, hy + 2, 2, '#5d3a1a');
        }
      }
    } else if (cropId === 'tomato') {
      leaf(x - 14, base - 18, 26, -0.8, crop.leaf);
      leaf(x + 14, base - 18, 26, 0.8, crop.leaf);
      leaf(x, base - 26, 28, 0, '#4a9e4d');
      if (stage >= 3) {
        const n = stage === 3 ? 2 : 4;
        const spots = [[-12, -16], [10, -22], [2, -10], [-4, -28]];
        for (let i = 0; i < n; i += 1) {
          circle(x + spots[i][0], base + spots[i][1], stage === 3 ? 5 : 7, stage === 3 ? '#f2a541' : crop.fruit);
          circle(x + spots[i][0] - 2, base + spots[i][1] - 2, 2, 'rgba(255,255,255,0.5)');
        }
      }
    } else if (cropId === 'strawberry') {
      leaf(x - 12, base - 12, 22, -0.6, crop.leaf);
      leaf(x + 12, base - 12, 22, 0.6, crop.leaf);
      leaf(x, base - 18, 24, 0, '#4a9e4d');
      if (stage >= 3) {
        const spots = [[-10, -6], [9, -12], [0, -2]];
        for (const [dx, dy] of spots) {
          ctx.fillStyle = stage === 3 ? '#ff9eb0' : crop.fruit;
          ctx.beginPath();
          ctx.moveTo(x + dx, base + dy - 7);
          ctx.quadraticCurveTo(x + dx + 7, base + dy - 4, x + dx, base + dy + 6);
          ctx.quadraticCurveTo(x + dx - 7, base + dy - 4, x + dx, base + dy - 7);
          ctx.fill();
        }
      }
    } else if (cropId === 'pumpkin') {
      ctx.strokeStyle = '#4a7c3a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 18, base - 2);
      ctx.quadraticCurveTo(x, base - 18, x + 18, base - 2);
      ctx.stroke();
      leaf(x - 16, base - 12, 20, -0.9, crop.leaf);
      leaf(x + 16, base - 12, 20, 0.9, crop.leaf);
      if (stage >= 3) {
        const r = stage === 3 ? 12 : 19;
        ctx.fillStyle = stage === 3 ? '#f2a541' : crop.fruit;
        ctx.beginPath();
        ctx.ellipse(x, base - r * 0.7, r, r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,50,0,0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, base - r * 1.5);
        ctx.quadraticCurveTo(x - 3, base - r * 0.7, x, base + r * 0.1);
        ctx.moveTo(x, base - r * 1.5);
        ctx.quadraticCurveTo(x + 3, base - r * 0.7, x, base + r * 0.1);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (stage === 4 && glow) {
      const pulse = 0.6 + 0.4 * Math.sin(t * 3 + phase);
      ctx.save();
      ctx.globalAlpha = 0.35 * pulse;
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      rr(x - 46, y - 46, 92, 92, 14);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWeed(x, y, t) {
    ctx.strokeStyle = '#3f7a2e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i += 1) {
      const sway = Math.sin(t * 2 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 30);
      ctx.quadraticCurveTo(x + i * 7 + sway, y + 10, x + i * 10 + sway, y - 8 - Math.abs(i) * -2);
      ctx.stroke();
    }
  }

  function drawSnail(x, y, t) {
    const bob = Math.sin(t * 2) * 1.5;
    ctx.fillStyle = '#8a6f52';
    ctx.beginPath();
    ctx.ellipse(x, y + 28 + bob, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(x - 2, y + 20 + bob, 9, '#d9a05b');
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x - 2, y + 20 + bob, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - 2, y + 20 + bob, 2, 0, Math.PI * 2);
    ctx.stroke();
    circle(x + 10, y + 22 + bob, 2.5, '#4a3220');
  }

  // ---- the gardener ----

  function drawGardener(g, t) {
    const walking = Math.hypot(g.tx - g.x, g.ty - g.y) > 4 && !g.action;
    const bob = walking ? Math.sin(t * 12) * 2 : Math.sin(t * 2) * 0.8;
    const x = g.x;
    const y = g.y + bob * 0.4;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(g.facing, 1);
    // Legs.
    ctx.fillStyle = '#5b7fa6';
    ctx.fillRect(-9, -2, 7, 12);
    ctx.fillRect(2, -2, 7, 12);
    // Body: overalls.
    ctx.fillStyle = '#4a7c59';
    rr(-13, -30, 26, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#e8a91c';
    ctx.fillRect(-13, -16, 26, 4);
    // Head.
    circle(0, -40, 11, '#f2c89b');
    // Straw hat.
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath();
    ctx.ellipse(0, -46, 19, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -48, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c94f37';
    ctx.fillRect(-10, -50, 20, 3);
    // Arm + watering can in hand.
    const tilt = g.action === 'water' ? -0.7 : -0.15;
    ctx.save();
    ctx.translate(10, -22);
    ctx.rotate(tilt);
    ctx.fillStyle = '#5aa9e6';
    rr(0, -6, 26, 14, 5);
    ctx.fill();
    ctx.fillStyle = '#4a90c4';
    ctx.beginPath();
    ctx.moveTo(24, -2);
    ctx.lineTo(38, 2);
    ctx.lineTo(36, 8);
    ctx.lineTo(22, 6);
    ctx.closePath();
    ctx.fill();
    circle(38, 4, 4, '#4a90c4');
    ctx.strokeStyle = '#4a90c4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-2, 1, 8, Math.PI * 0.6, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    // Shadow.
    ctx.fillStyle = 'rgba(60,40,20,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, g.y + 12, 20, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- the scene ----

  function drawScene(world, view) {
    const t = view.time;
    const season = seasonOf(world);
    const dusk = view.dusk ? 0.55 : 0;
    const skyTop = view.dusk ? '#ffb36b' : season.sky[0];
    const skyBot = view.dusk ? '#ffe3b3' : season.sky[1];
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, skyTop);
    grad.addColorStop(1, skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(-200, -200, FIELD.width + 400, FIELD.height + 400);
    const sunX = view.dusk ? 1060 : 1120;
    const sunY = view.dusk ? 150 : 84;
    if (world.weather !== 'rain') drawSun(sunX, sunY, 34);
    if (world.weather === 'rain') {
      ctx.fillStyle = 'rgba(120,130,150,0.25)';
      ctx.fillRect(-200, -200, FIELD.width + 400, FIELD.height + 400);
    }
    for (const c of world.clouds) drawCloud(c.x, c.y, c.s);
    // Hills and fence.
    ctx.fillStyle = season.hill;
    ctx.beginPath();
    ctx.moveTo(-200, 660);
    ctx.quadraticCurveTo(300, 560, 700, 640);
    ctx.quadraticCurveTo(1050, 700, 1480, 620);
    ctx.lineTo(1480, 920);
    ctx.lineTo(-200, 920);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a6a3e';
    for (let x = 170; x < 1280; x += 46) ctx.fillRect(x, 640, 6, 22);
    ctx.fillRect(170, 646, 1110, 5);
    ctx.fillRect(170, 656, 1110, 5);
    // Grass.
    ctx.fillStyle = season.id === 'winter' ? '#dfe9ef' : season.grass;
    rr(170, 76, 1110, 580, 18);
    ctx.fill();
    // Path from the beds to the pond and stall.
    ctx.fillStyle = PALETTE.path;
    rr(980, 100, 24, 520, 10);
    ctx.fill();
    // Pond.
    ctx.save();
    rr(POND.x, POND.y, POND.w, POND.h, 40);
    const pg = ctx.createLinearGradient(POND.x, POND.y, POND.x, POND.y + POND.h);
    pg.addColorStop(0, '#7cc7ff');
    pg.addColorStop(1, '#4a90c4');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = '#3e7ca8';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const yy = POND.y + 28 + i * 30;
      const xx = POND.x + 40 + i * 46 + Math.sin(t * 1.2 + i * 2) * 8;
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.quadraticCurveTo(xx + 22, yy - 5, xx + 44, yy);
      ctx.stroke();
    }
    ctx.restore();
    text('Pond — refill can (R)', POND.x + POND.w / 2, POND.y + POND.h - 12, 13, '#2c5a7a', 'center', 'bold');
    // Market stall.
    ctx.save();
    ctx.fillStyle = '#a9804f';
    ctx.fillRect(STALL.x + 8, STALL.y + 96, 10, 54);
    ctx.fillRect(STALL.x + STALL.w - 18, STALL.y + 96, 10, 54);
    ctx.fillStyle = '#fff8e7';
    rr(STALL.x, STALL.y + 84, STALL.w, 66, 8);
    ctx.fill();
    ctx.strokeStyle = '#d9c49a';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Striped awning.
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#e94f37' : '#fff8e7';
      ctx.beginPath();
      ctx.moveTo(STALL.x + i * 40, STALL.y + 26);
      ctx.lineTo(STALL.x + (i + 1) * 40, STALL.y + 26);
      ctx.lineTo(STALL.x + (i + 1) * 40 + 8, STALL.y + 84);
      ctx.lineTo(STALL.x + i * 40 + 8, STALL.y + 84);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(STALL.x, STALL.y + 20, STALL.w, 8);
    text('MARKET', STALL.x + STALL.w / 2, STALL.y + 128, 20, '#7a4a21', 'center', 'bold');
    text('sell your harvest (S)', STALL.x + STALL.w / 2, STALL.y + 150, 12, '#8a6f52', 'center');
    // Veg on the counter.
    circle(STALL.x + 40, STALL.y + 80, 8, '#e94f37');
    circle(STALL.x + 66, STALL.y + 80, 8, '#ff8c42');
    circle(STALL.x + 92, STALL.y + 80, 8, '#7ed957');
    ctx.restore();
    // A tree by the stall.
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(1052, 470, 16, 60);
    circle(1060, 448, 34, season.leaf);
    circle(1032, 462, 24, season.leaf);
    circle(1088, 462, 24, season.leaf);
    // Beds.
    for (let row = 0; row < BEDS.rows; row += 1) {
      const bedX = BEDS.originX - 10;
      const bedY = BEDS.originY + row * (BEDS.plot + BEDS.gap) - 10;
      const bedW = BEDS.cols * (BEDS.plot + BEDS.gap) - BEDS.gap + 20;
      const bedH = BEDS.plot + 20;
      rr(bedX, bedY, bedW, bedH, 12);
      ctx.fillStyle = PALETTE.bedWood;
      ctx.fill();
      ctx.strokeStyle = PALETTE.bedWoodDark;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const c = plotXY(i);
      const plot = world.plots[i];
      const x0 = c.x - BEDS.plot / 2;
      const y0 = c.y - BEDS.plot / 2;
      rr(x0, y0, BEDS.plot, BEDS.plot, 10);
      ctx.fillStyle = plot.watered ? PALETTE.soilWet : PALETTE.soil;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 2;
      for (let r = 1; r <= 2; r += 1) {
        ctx.beginPath();
        ctx.moveTo(x0 + 8, y0 + (r * BEDS.plot) / 3);
        ctx.lineTo(x0 + BEDS.plot - 8, y0 + (r * BEDS.plot) / 3);
        ctx.stroke();
      }
      if (plot.crop) {
        drawCrop(plot.crop, plotStage(plot), c.x, c.y, t, i * 1.7);
        if (plotStage(plot) === 4) {
          const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i);
          ctx.save();
          ctx.globalAlpha = 0.5 + 0.5 * pulse;
          ctx.fillStyle = '#ffd23e';
          ctx.font = '16px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✦', c.x + 38, c.y - 34);
          ctx.restore();
        }
      }
      if (plot.weed) drawWeed(c.x, c.y, t);
      if (plot.snail) drawSnail(c.x, c.y, t);
      if (view.hoverPlot === i) {
        rr(x0, y0, BEDS.plot, BEDS.plot, 10);
        ctx.strokeStyle = '#fff8e7';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    // Butterflies.
    for (const b of world.butterflies) {
      const flap = Math.sin(t * 14 + b.phase) * 0.6;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = b.hue;
      ctx.beginPath();
      ctx.ellipse(-4, 0, 5, 3 + flap * 3, -0.5, 0, Math.PI * 2);
      ctx.ellipse(4, 0, 5, 3 + flap * 3, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Gardener.
    drawGardener(world.gardener, t);
    // Particles.
    for (const p of world.particles) {
      const a = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.font = `${Math.round(p.size * 4)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('✦', p.x, p.y);
      } else if (p.kind === 'coin') {
        circle(p.x, p.y, p.size, p.color);
        ctx.strokeStyle = '#b57d0e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size - 1.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'poof') {
        circle(p.x, p.y, p.size * (1 + p.life), p.color);
      } else {
        circle(p.x, p.y, p.size, p.color);
      }
      ctx.restore();
    }
    if (dusk > 0) {
      ctx.fillStyle = `rgba(255,140,60,${dusk * 0.12})`;
      ctx.fillRect(-200, -200, FIELD.width + 400, FIELD.height + 400);
    }
    if (view.nightT > 0) {
      ctx.fillStyle = `rgba(20,24,64,${view.nightT * 0.85})`;
      ctx.fillRect(-200, -200, FIELD.width + 400, FIELD.height + 400);
      if (view.nightT > 0.4) {
        circle(1120, 90, 26, '#f4f1de');
        circle(1112, 84, 6, 'rgba(180,180,160,0.6)');
        circle(1128, 96, 4, 'rgba(180,180,160,0.6)');
        text(`Day ${world.day} — ${season.name}`, 640, 300, 34, '#fff8e7', 'center', 'bold');
      }
    }
  }

  // ---- HUD ----

  function drawHUD(world, view) {
    const layout = uiLayout();
    // Top bar.
    panel(0, 0, FIELD.width, 72);
    text('Sunnybrook Garden', 16, 26, 24, PALETTE.text, 'left', 'bold');
    text(`Day ${world.day} · ${seasonOf(world).name}`, 16, 54, 14, PALETTE.muted);
    // Season calendar: 7 day cells with weather.
    text('Season calendar', layout.calendar.x, 22, 13, PALETTE.muted, 'left', 'bold');
    for (let d = 0; d < 7; d += 1) {
      const cx = layout.calendar.x + d * (layout.calendar.cell + layout.calendar.gap);
      const cy = 30;
      const today = d === world.dayInSeason - 1;
      rr(cx, cy, layout.calendar.cell, 34, 8);
      ctx.fillStyle = today ? '#ffe9a8' : '#f3e8cf';
      ctx.fill();
      ctx.lineWidth = today ? 3 : 1.5;
      ctx.strokeStyle = today ? '#e8a91c' : PALETTE.hudEdge;
      ctx.stroke();
      drawWeatherIcon(world.forecast[d], cx + layout.calendar.cell / 2, cy + 13, 0.62);
      text(String(d + 1), cx + layout.calendar.cell / 2, cy + 27, 11, PALETTE.text, 'center', today ? 'bold' : '');
    }
    text(`Today: ${world.weather}`, layout.calendar.x + 7 * 50 + 14, 47, 14, PALETTE.text, 'left', 'bold');
    // Coins and goal.
    const coinsX = 1010;
    circle(coinsX, 30, 13, '#e8a91c');
    ctx.strokeStyle = '#b57d0e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(coinsX, 30, 13, 0, Math.PI * 2);
    ctx.stroke();
    text('¢', coinsX, 31, 15, '#7a4a21', 'center', 'bold');
    text(`${world.coins}`, coinsX + 22, 30, 22, PALETTE.text, 'left', 'bold');
    text(`Goal ${world.targetCoins}`, coinsX + 22, 54, 13, PALETTE.muted);
    const goalW = 110;
    rr(coinsX + 96, 46, goalW, 10, 5);
    ctx.fillStyle = '#e8dcc0';
    ctx.fill();
    rr(coinsX + 96, 46, goalW * Math.min(1, world.coins / world.targetCoins), 10, 5);
    ctx.fillStyle = '#e8a91c';
    ctx.fill();
    // Sidebar: seeds.
    panel(0, 80, 172, 372);
    text('Seed pouch', 86, 100, 15, PALETTE.text, 'center', 'bold');
    for (const id of CROP_ORDER) {
      const r = layout.seedRows[id];
      const selected = world.tool === 'plant' && world.selectedSeed === id;
      rr(r.x, r.y, r.w, r.h, 9);
      ctx.fillStyle = selected ? '#ffe9a8' : '#f3e8cf';
      ctx.fill();
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.strokeStyle = selected ? '#e8a91c' : PALETTE.hudEdge;
      ctx.stroke();
      drawCrop(id, 3, r.x + 26, r.y - 2, view.time, 0, false, 0.5);
      text(CROPS[id].name, r.x + 48, r.y + 15, 14, PALETTE.text, 'left', 'bold');
      text(`x${world.seeds[id] ?? 0} · ${CROPS[id].seed}¢`, r.x + 48, r.y + 33, 12, PALETTE.muted);
      if (CROPS[id].season === seasonOf(world).id) text('in season!', r.x + r.w - 8, r.y + 33, 11, '#4a9e4d', 'right', 'bold');
    }
    // Sidebar: harvest basket.
    panel(0, 460, 172, 252);
    text('Harvest basket', 86, 480, 15, PALETTE.text, 'center', 'bold');
    let any = false;
    for (const id of CROP_ORDER) {
      const r = layout.basketRows[id];
      if (world.basket[id] > 0) any = true;
      drawCrop(id, 4, r.x + 16, r.y - 12, view.time, 0, false, 0.42);
      text(`${CROPS[id].name}`, r.x + 34, r.y + 15, 13, PALETTE.text);
      text(`x${world.basket[id]} · ${CROPS[id].sell}¢`, r.x + 108, r.y + 15, 12, PALETTE.muted);
    }
    if (!any) text('Nothing yet —', 86, 690, 12, PALETTE.muted, 'center');
    // Bottom bar: tools and buttons.
    panel(180, 652, 1100, 60);
    const tools = [
      { key: 'plant', label: 'Plant (1)', rect: layout.tools.plant },
      { key: 'water', label: 'Water (2)', rect: layout.tools.water },
      { key: 'harvest', label: 'Harvest (3)', rect: layout.tools.harvest },
    ];
    for (const tool of tools) {
      const r = tool.rect;
      const active = world.tool === tool.key;
      rr(r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = active ? '#ffe9a8' : '#f3e8cf';
      ctx.fill();
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.strokeStyle = active ? '#e8a91c' : PALETTE.hudEdge;
      ctx.stroke();
      text(tool.label, r.x + r.w / 2, r.y + 16, 14, PALETTE.text, 'center', 'bold');
      if (tool.key === 'water') {
        rr(r.x + 14, r.y + 34, r.w - 28, 10, 5);
        ctx.fillStyle = '#dce8f0';
        ctx.fill();
        rr(r.x + 14, r.y + 34, (r.w - 28) * (world.canWater / 10), 10, 5);
        ctx.fillStyle = '#5aa9e6';
        ctx.fill();
        text(`${world.canWater}/10`, r.x + r.w - 16, r.y + 39, 11, PALETTE.text, 'right');
      } else if (tool.key === 'plant') {
        text(CROPS[world.selectedSeed].name, r.x + r.w / 2, r.y + 39, 12, PALETTE.muted, 'center');
      } else {
        text(`${world.stats.harvested} picked`, r.x + r.w / 2, r.y + 39, 12, PALETTE.muted, 'center');
      }
    }
    const btns = [
      { label: `Sell basket (S) · ${basketValueOf(world)}¢`, rect: layout.sell },
      { label: 'Seed shop (B)', rect: layout.shop },
      { label: 'End day (N)', rect: layout.endDay },
    ];
    for (const b of btns) {
      rr(b.rect.x, b.rect.y, b.rect.w, b.rect.h, 10);
      ctx.fillStyle = '#7a9e4d';
      ctx.fill();
      text(b.label, b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2, 14, '#fff8e7', 'center', 'bold');
    }
    text('Click a plot to use your tool', 985, 688, 12, PALETTE.muted, 'center');
    // Toasts.
    world.toasts.forEach((toast, i) => {
      const alpha = Math.min(1, (toast.ttl - toast.t) / 0.6, toast.t / 0.2 + 0.2);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      panel(196, 600 - i * 34, Math.min(560, 12 + toast.text.length * 7.2), 28);
      text(toast.text, 206, 615 - i * 34, 14, PALETTE.text);
      ctx.restore();
    });
  }

  function basketValueOf(world) {
    return CROP_ORDER.reduce((sum, id) => sum + world.basket[id] * CROPS[id].sell, 0);
  }

  function drawOverlayPanel(x, y, w, h, title) {
    ctx.fillStyle = 'rgba(40,28,16,0.45)';
    ctx.fillRect(-200, -200, FIELD.width + 400, FIELD.height + 400);
    panel(x, y, w, h);
    text(title, x + w / 2, y + 34, 24, PALETTE.text, 'center', 'bold');
  }

  function drawButton(rect, label) {
    rr(rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fillStyle = '#7a9e4d';
    ctx.fill();
    text(label, rect.x + rect.w / 2, rect.y + rect.h / 2, 15, '#fff8e7', 'center', 'bold');
  }

  // ---- main draw ----

  function draw(world, view) {
    const vt = viewTransform();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(vt.scale, 0, 0, vt.scale, vt.ox, vt.oy);
    drawScene(world, view);
    drawHUD(world, view);
    const layout = uiLayout();
    if (view.screen === 'title') {
      ctx.fillStyle = 'rgba(40,28,16,0.5)';
      ctx.fillRect(-200, -200, FIELD.width + 400, FIELD.height + 400);
      panel(290, 130, 700, 460);
      text('Sunnybrook Garden', 640, 190, 46, PALETTE.text, 'center', 'bold');
      text('A cozy little garden game', 640, 232, 20, PALETTE.muted, 'center');
      text('Plant seeds, water them, harvest at the right moment,', 640, 292, 17, PALETTE.text, 'center');
      text('and sell your crops at the market to reach 250 coins.', 640, 318, 17, PALETTE.text, 'center');
      text('Crops grow faster in their favourite season —', 640, 352, 17, PALETTE.text, 'center');
      text('and rain waters everything for free.', 640, 378, 17, PALETTE.text, 'center');
      text('Mouse: click a plot to use your tool · 1/2/3 tools · Q seed', 640, 430, 15, PALETTE.muted, 'center');
      text('N end day · B shop · S sell · R refill can · H help', 640, 456, 15, PALETTE.muted, 'center');
      drawButton({ x: 490, y: 500, w: 300, h: 56 }, 'Start gardening');
      if (view.best > 0) text(`Best harvest so far: ${view.best} coins`, 640, 586, 14, PALETTE.muted, 'center');
    }
    if (view.screen === 'paused') {
      ctx.fillStyle = 'rgba(40,28,16,0.5)';
      ctx.fillRect(-200, -200, FIELD.width + 400, FIELD.height + 400);
      text('Paused', 640, 330, 44, '#fff8e7', 'center', 'bold');
      text('Press P or Esc to keep gardening', 640, 380, 18, '#fff8e7', 'center');
    }
    if (view.shopOpen) {
      drawOverlayPanel(340, 90, 600, 540, 'Seed shop');
      text(`Your coins: ${world.coins}`, 640, 138, 16, PALETTE.text, 'center', 'bold');
      for (const id of CROP_ORDER) {
        const row = layout.shopRows[id].row;
        rr(row.x, row.y, row.w, row.h, 9);
        ctx.fillStyle = '#f3e8cf';
        ctx.fill();
        drawCrop(id, 3, row.x + 30, row.y + 2, view.time, 0, false, 0.55);
        text(CROPS[id].name, row.x + 56, row.y + 16, 16, PALETTE.text, 'left', 'bold');
        text(`${CROPS[id].days} days · sells for ${CROPS[id].sell}¢ · loves ${CROPS[id].season}`, row.x + 56, row.y + 36, 12, PALETTE.muted);
        text(`${CROPS[id].seed}¢`, row.x + 330, row.y + 27, 16, PALETTE.text, 'center', 'bold');
        drawButton(layout.shopRows[id].buy1, 'Buy 1');
        drawButton(layout.shopRows[id].buy5, 'Buy 5');
      }
      drawButton(layout.shopClose, 'Close (B)');
    }
    if (view.report) {
      const r = view.report;
      drawOverlayPanel(440, 160, 400, 380, `Morning — Day ${r.day}`);
      text(`${r.season} · ${r.weather}`, 640, 214, 17, PALETTE.muted, 'center');
      text(`${r.grew} crop${r.grew === 1 ? '' : 's'} grew overnight`, 640, 268, 17, PALETTE.text, 'center');
      text(`${r.ready} crop${r.ready === 1 ? '' : 's'} ready to harvest`, 640, 300, 17, PALETTE.text, 'center');
      if (r.weeds > 0) text(`${r.weeds} weed${r.weeds === 1 ? '' : 's'} sprouted — click to pull`, 640, 332, 17, PALETTE.text, 'center');
      if (r.snails > 0) text('A snail moved in — click it to shoo it away', 640, 364, 17, PALETTE.text, 'center');
      if (r.weather === 'rain') text('Rain watered every bed for free!', 640, 396, 17, '#4a90c4', 'center', 'bold');
      drawButton(layout.reportClose, 'Back to the garden');
    }
    if (view.screen === 'over') {
      drawOverlayPanel(390, 130, 500, 430, 'Harvest Festival!');
      text(`You reached ${world.targetCoins} coins on Day ${world.day}.`, 640, 214, 18, PALETTE.text, 'center');
      text('The village feast is saved — every basket full,', 640, 250, 16, PALETTE.text, 'center');
      text('every bed blooming. Sunnybrook thanks you!', 640, 276, 16, PALETTE.text, 'center');
      text(`Planted ${world.stats.planted} · Watered ${world.stats.watered}`, 640, 330, 16, PALETTE.muted, 'center');
      text(`Harvested ${world.stats.harvested} · Earned ${world.stats.earned} coins`, 640, 358, 16, PALETTE.muted, 'center');
      drawButton(layout.winContinue, 'Keep gardening');
    }
    if (view.helpOpen) {
      drawOverlayPanel(340, 90, 600, 540, 'How to play');
      const lines = [
        'Click a bed to use your tool on it.',
        '1 Plant · 2 Water · 3 Harvest — Q cycles the seed.',
        'Watered crops grow overnight. Dry crops barely grow.',
        'Crops grow fastest in their favourite season.',
        'Rain waters every bed for free.',
        'Weeds block planting — click them to pull.',
        'Snails slow a crop down — click to shoo them away.',
        'Refill the can at the pond (R).',
        'Sell the basket at the market stall (S).',
        'End the day (N) to grow everything overnight.',
        'Reach 250 coins to win the Harvest Festival!',
      ];
      lines.forEach((line, i) => text(line, 640, 170 + i * 32, 16, PALETTE.text, 'center'));
      drawButton(layout.helpClose, 'Close (H)');
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw, toLogical, inRect };
}

export { inRect };
