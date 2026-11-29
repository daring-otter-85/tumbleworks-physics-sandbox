// Tumbleworks renderer — one canvas, everything drawn by hand. The
// scene is a bright hillside: blue sky, sun with a halo, drifting
// clouds, two hill layers and a grass-topped dirt ground. On top of
// it sit the toolbar, the HUD and the screens (title / paused / done).
import { FIELD, FONT, MISSIONS, PALETTE, TOOLS } from './config.js';
import { TOOLBAR, chipWidth } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DONE = 'done';

const CLOUDS = [
  { x: 260, y: 150, s: 1.0, v: 6 },
  { x: 620, y: 190, s: 1.3, v: 4 },
  { x: 980, y: 130, s: 0.9, v: 7 },
  { x: 1180, y: 230, s: 1.1, v: 5 },
  { x: 60, y: 260, s: 0.8, v: 8 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function drawSky(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.62, PALETTE.skyBottom);
    grad.addColorStop(1, '#e8f6d8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun with a warm halo.
    const sunX = 1080;
    const sunY = 150;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
    halo.addColorStop(0, 'rgba(255, 214, 90, 0.55)');
    halo.addColorStop(1, 'rgba(255, 214, 90, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 120, sunY - 120, 240, 240);
    ctx.fillStyle = '#ffd65a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (const cloud of CLOUDS) {
      const cx = ((cloud.x + time * cloud.v) % (FIELD.width + 240)) - 120;
      const cy = cloud.y;
      const s = cloud.s;
      ctx.beginPath();
      ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
      ctx.arc(cx + 26 * s, cy - 8 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(cx + 52 * s, cy, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    // Two hill layers, drawn as wide sine humps.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    for (let x = 0; x <= FIELD.width; x += 16) {
      ctx.lineTo(x, 560 - Math.sin(x * 0.004 + 1.2) * 46 - 30);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 640);
    for (let x = 0; x <= FIELD.width; x += 16) {
      ctx.lineTo(x, 640 - Math.sin(x * 0.006 + 4.0) * 34 - 18);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.lineTo(0, FIELD.height);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround(world) {
    const g = FIELD.groundY;
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, g, FIELD.width, FIELD.height - g);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, g, FIELD.width, 10);
    // Distance markers along the dirt.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let x = 120; x < FIELD.width; x += 160) {
      ctx.fillRect(x, g + 22, 34, 4);
    }
    if (world.chasm) {
      const { x0, x1 } = world.chasm;
      ctx.fillStyle = '#241a12';
      ctx.beginPath();
      ctx.moveTo(x0, g);
      ctx.lineTo(x0 + 26, FIELD.height);
      ctx.lineTo(x1 - 26, FIELD.height);
      ctx.lineTo(x1, g);
      ctx.closePath();
      ctx.fill();
      // Rocky edges so the gap reads as a hole, not a stripe.
      ctx.fillStyle = '#5d4128';
      ctx.beginPath();
      ctx.moveTo(x0 - 8, g);
      ctx.lineTo(x0 + 18, g + 14);
      ctx.lineTo(x0 + 10, g);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x1 + 8, g);
      ctx.lineTo(x1 - 18, g + 14);
      ctx.lineTo(x1 - 10, g);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawShadow(body) {
    if (body.static) return;
    const groundAt = FIELD.groundY;
    const height = Math.max(0, groundAt - body.y);
    if (height > 320) return;
    const alpha = 0.22 * (1 - height / 340);
    const w = body.shape === 'circle' ? body.r * 1.1 : body.w * 0.55;
    ctx.fillStyle = `rgba(20, 30, 20, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(body.x, groundAt + 8, w, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBody(body, time) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    if (body.shape === 'circle') {
      const r = body.r;
      const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      if (body.label === 'cart') {
        grad.addColorStop(0, '#ffb85e');
        grad.addColorStop(1, '#d97b12');
      } else if (body.material === 'rubber') {
        grad.addColorStop(0, '#ff8a7a');
        grad.addColorStop(1, '#c62f22');
      } else {
        grad.addColorStop(0, '#dfe6ec');
        grad.addColorStop(1, '#7d8894');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 30, 40, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Spokes on wheels and the cart so spin is visible.
      if (body.wheel || body.label === 'cart') {
        ctx.strokeStyle = body.label === 'cart' ? '#7a4a00' : '#5c1a14';
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i += 1) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
          ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
          ctx.stroke();
        }
        ctx.fillStyle = body.label === 'cart' ? '#7a4a00' : '#8c1f16';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Shine dot so plain balls read as round, not flat.
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.arc(-r * 0.35, -r * 0.4, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const w = body.w;
      const h = body.h;
      if (body.material === 'glass') {
        ctx.fillStyle = 'rgba(170, 220, 245, 0.75)';
        roundRect(ctx, -w / 2, -h / 2, w, h, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 2;
        roundRect(ctx, -w / 2, -h / 2, w, h, 4);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 6, h / 2 - 6);
        ctx.lineTo(w / 2 - 6, -h / 2 + 6);
        ctx.stroke();
      } else if (body.static && body.label === 'platform') {
        ctx.fillStyle = '#5a6b7d';
        roundRect(ctx, -w / 2, -h / 2, w, h, 4);
        ctx.fill();
        ctx.fillStyle = '#42505f';
        ctx.fillRect(-w / 2, h / 2 - 7, w, 7);
      } else if (body.static) {
        ctx.fillStyle = '#8a6f4d';
        roundRect(ctx, -w / 2, -h / 2, w, h, 4);
        ctx.fill();
      } else if (w > 100) {
        // Plank: warm wood with grain lines.
        const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        grad.addColorStop(0, '#d9a05f');
        grad.addColorStop(1, '#a9743a');
        ctx.fillStyle = grad;
        roundRect(ctx, -w / 2, -h / 2, w, h, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90, 55, 20, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 6, -2);
        ctx.lineTo(w / 2 - 6, -2);
        ctx.moveTo(-w / 2 + 6, 3);
        ctx.lineTo(w / 2 - 6, 3);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(60, 35, 10, 0.55)';
        ctx.lineWidth = 2;
        roundRect(ctx, -w / 2, -h / 2, w, h, 5);
        ctx.stroke();
      } else {
        // Crate: wood with cross-braces and a rim.
        const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        grad.addColorStop(0, '#c98f4e');
        grad.addColorStop(1, '#9c6a30');
        ctx.fillStyle = grad;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeStyle = 'rgba(70, 45, 15, 0.65)';
        ctx.lineWidth = 3;
        ctx.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 4, -h / 2 + 4);
        ctx.lineTo(w / 2 - 4, h / 2 - 4);
        ctx.moveTo(w / 2 - 4, -h / 2 + 4);
        ctx.lineTo(-w / 2 + 4, h / 2 - 4);
        ctx.stroke();
      }
    }
    ctx.restore();
    // A pinned part gets a red dot so the player sees what is fixed.
    if (body.static && !body.label) {
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.arc(body.x, body.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(body.x, body.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawConstraints(world) {
    for (const c of world.constraints) {
      const a = c.a;
      const b = c.b;
      if (!a || a.dead || (b && b.dead)) continue;
      const pa = localToWorld(a, c.ax, c.ay);
      const pb = b ? localToWorld(b, c.bx, c.by) : { x: c.bx, y: c.by };
      if (c.type === 'spring') {
        ctx.strokeStyle = '#3a3a3a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const coils = 8;
        ctx.moveTo(pa.x, pa.y);
        for (let i = 1; i < coils; i += 1) {
          const t = i / coils;
          const off = (i % 2 === 0 ? 1 : -1) * 7;
          ctx.lineTo(pa.x + dx * t + nx * off, pa.y + dy * t + ny * off);
        }
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      } else if (c.type === 'rope') {
        ctx.strokeStyle = '#6b4a1f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2 + 12;
        ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        ctx.stroke();
      } else if (c.type === 'pin') {
        ctx.fillStyle = '#ff5a4e';
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function localToWorld(body, lx, ly) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
  }

  // The cart's chassis is drawn unrotated above its wheel: a little
  // platform, a crate and a flag, bobbing gently as it rolls.
  function drawCart(world, time) {
    const cart = world.cart;
    if (!cart || cart.dead) return;
    const bob = Math.sin(time * 6) * 1.5;
    const y = cart.y - cart.r - 8 + bob;
    ctx.fillStyle = '#c98f4e';
    roundRect(ctx, cart.x - 34, y - 6, 68, 10, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 45, 15, 0.6)';
    ctx.lineWidth = 2;
    roundRect(ctx, cart.x - 34, y - 6, 68, 10, 3);
    ctx.stroke();
    ctx.fillStyle = '#b5773a';
    ctx.fillRect(cart.x - 12, y - 30, 24, 24);
    ctx.strokeStyle = 'rgba(70, 45, 15, 0.65)';
    ctx.beginPath();
    ctx.moveTo(cart.x - 12, y - 30);
    ctx.lineTo(cart.x + 12, y - 6);
    ctx.moveTo(cart.x + 12, y - 30);
    ctx.lineTo(cart.x - 12, y - 6);
    ctx.stroke();
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cart.x + 26, y - 6);
    ctx.lineTo(cart.x + 26, y - 30);
    ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.moveTo(cart.x + 26, y - 30);
    ctx.lineTo(cart.x + 40, y - 25);
    ctx.lineTo(cart.x + 26, y - 20);
    ctx.closePath();
    ctx.fill();
  }

  function drawCannon(world) {
    if (!world.cannon) return;
    const { x, y } = world.cannon;
    ctx.fillStyle = '#2c3540';
    roundRect(ctx, x - 34, y - 6, 68, 26, 6);
    ctx.fill();
    ctx.save();
    ctx.translate(x + 8, y - 2);
    ctx.rotate(-0.6);
    ctx.fillStyle = '#46525f';
    roundRect(ctx, 0, -11, 58, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#1c232b';
    ctx.beginPath();
    ctx.arc(58, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Balls left, as dots under the cannon.
    ctx.fillStyle = '#c8ccd4';
    for (let i = 0; i < world.ballsLeft; i += 1) {
      ctx.beginPath();
      ctx.arc(x - 18 + i * 16, y + 30, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBasket(world) {
    if (!world.rim) return;
    const { x, y } = world.rim;
    // Net: a few sagging lines under an orange rim ellipse.
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 26, y);
    ctx.lineTo(x - 14, y + 30);
    ctx.moveTo(x + 26, y);
    ctx.lineTo(x + 14, y + 30);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 30);
    ctx.stroke();
    ctx.strokeStyle = '#ff7a1a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, 30, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1c2733';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`Hoops: ${world.hoops} / ${world.hoopsNeeded}`, x + 44, y + 6);
  }

  function drawToolIcon(tool, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 2;
    if (tool === 'grab') {
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -2, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 5);
      ctx.lineTo(0, 12);
      ctx.stroke();
    } else if (tool === 'steel' || tool === 'bouncy') {
      ctx.fillStyle = tool === 'steel' ? '#aeb8c2' : '#e05244';
      ctx.beginPath();
      ctx.arc(0, 2, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'box') {
      ctx.fillStyle = '#c98f4e';
      ctx.fillRect(-8, -6, 16, 16);
      ctx.strokeStyle = '#6b4423';
      ctx.strokeRect(-8, -6, 16, 16);
    } else if (tool === 'plank') {
      ctx.strokeStyle = '#d9a05f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-11, 8);
      ctx.lineTo(11, -6);
      ctx.stroke();
    } else if (tool === 'wheel') {
      ctx.strokeStyle = '#e8e8e8';
      ctx.beginPath();
      ctx.arc(0, 2, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(7, -4);
      ctx.stroke();
    } else if (tool === 'spring') {
      ctx.strokeStyle = '#ffd23c';
      ctx.beginPath();
      ctx.moveTo(-10, -6);
      ctx.lineTo(-5, 8);
      ctx.lineTo(0, -6);
      ctx.lineTo(5, 8);
      ctx.lineTo(10, -6);
      ctx.stroke();
    } else if (tool === 'rope') {
      ctx.strokeStyle = '#d9c9a8';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.quadraticCurveTo(0, 10, 10, -4);
      ctx.stroke();
    } else if (tool === 'pin') {
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'bomb') {
      ctx.fillStyle = '#2c3540';
      ctx.beginPath();
      ctx.arc(0, 3, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd23c';
      ctx.beginPath();
      ctx.moveTo(4, -4);
      ctx.lineTo(9, -9);
      ctx.stroke();
    } else if (tool === 'eraser') {
      ctx.fillStyle = '#f2c14e';
      ctx.save();
      ctx.rotate(0.6);
      ctx.fillRect(-9, -4, 18, 9);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawToolbar(world, ui) {
    ctx.fillStyle = PALETTE.toolbar;
    ctx.fillRect(0, 0, FIELD.width, FIELD.toolbarH);
    ctx.fillStyle = PALETTE.toolbarEdge;
    ctx.fillRect(0, FIELD.toolbarH - 2, FIELD.width, 2);
    // Logo.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText('TUMBLEWORKS', 14, 27);
    ctx.fillStyle = '#9fb0c0';
    ctx.font = `13px ${FONT}`;
    ctx.fillText('physics sandbox', 14, 48);
    // Tool buttons.
    TOOLS.forEach((tool, i) => {
      const bx = TOOLBAR.toolsX + i * (TOOLBAR.toolW + TOOLBAR.toolGap);
      const by = TOOLBAR.toolsY;
      const active = ui.tool === tool.id;
      ctx.fillStyle = active ? PALETTE.accent : '#323d49';
      roundRect(ctx, bx, by, TOOLBAR.toolW, TOOLBAR.toolH, 8);
      ctx.fill();
      if (active) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        roundRect(ctx, bx, by, TOOLBAR.toolW, TOOLBAR.toolH, 8);
        ctx.stroke();
      }
      drawToolIcon(tool.id, bx + TOOLBAR.toolW / 2, by + 14);
      ctx.fillStyle = active ? '#1c2733' : '#dfe6ec';
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(tool.label, bx + TOOLBAR.toolW / 2, by + 34);
      ctx.fillStyle = active ? '#5a4a1a' : '#7d8b9a';
      ctx.font = `8px ${FONT}`;
      ctx.fillText(`[${tool.key}]`, bx + TOOLBAR.toolW / 2, by + 45);
    });
    // Mission chips.
    let cx = TOOLBAR.chipsX;
    for (const mission of MISSIONS) {
      const w = chipWidth(mission.label);
      const active = world.mission === mission.id;
      ctx.fillStyle = active ? PALETTE.good : '#323d49';
      roundRect(ctx, cx, TOOLBAR.chipsY, w, TOOLBAR.chipsH, 12);
      ctx.fill();
      ctx.fillStyle = active ? '#0e2a12' : '#dfe6ec';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(mission.label, cx + w / 2, TOOLBAR.chipsY + 17);
      cx += w + TOOLBAR.chipGap;
    }
    // Hint pill under the chips.
    pill(ctx, 828, 38, 148, 20, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = '#c8d2dc';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Space pause · C clear', 902, 52);
    // DRIVE / STOP CART button on the bridge mission.
    if (world.mission === 'bridge' && world.cart) {
      const d = TOOLBAR.drive;
      ctx.fillStyle = ui.driving ? PALETTE.danger : PALETTE.accent;
      roundRect(ctx, d.x, d.y, d.w, d.h, 10);
      ctx.fill();
      ctx.fillStyle = ui.driving ? '#ffffff' : '#1c2733';
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillText(ui.driving ? '■ STOP CART' : '▶ DRIVE [G]', d.x + d.w / 2, d.y + 14);
    }
    ctx.textAlign = 'left';
  }

  function drawHud(world, ui) {
    // Score panel, top left under the toolbar.
    ctx.fillStyle = 'rgba(20, 28, 36, 0.82)';
    roundRect(ctx, 12, 76, 190, 56, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${world.score}`, 24, 100);
    ctx.fillStyle = '#c8d2dc';
    ctx.font = `13px ${FONT}`;
    const comboText = world.combo > 1 ? ` · Combo x${world.combo}` : '';
    ctx.fillText(`Parts: ${world.bodies.length}${comboText}`, 24, 122);
    // Mission note, top centre.
    const note = MISSIONS.find((m) => m.id === world.mission)?.note ?? '';
    if (note && ui.screen === SCREEN_PLAY) {
      ctx.font = `bold 14px ${FONT}`;
      const w = ctx.measureText(note).width + 32;
      pill(ctx, (FIELD.width - w) / 2, 76, w, 28, 'rgba(20, 28, 36, 0.82)');
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(note, FIELD.width / 2, 95);
    }
    // Tool hint, bottom left.
    const tool = TOOLS.find((t) => t.id === ui.tool);
    if (tool) {
      ctx.font = `13px ${FONT}`;
      const w = ctx.measureText(tool.hint).width + 28;
      pill(ctx, 12, FIELD.height - 34, w, 24, 'rgba(20, 28, 36, 0.82)');
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(tool.hint, 26, FIELD.height - 17);
    }
    // Gravity / wind / time readout, bottom right.
    const readout = `Gravity ${Math.round(world.gravity)} · Wind ${Math.round(world.wind)} · ${ui.timeScale}x`;
    ctx.font = `13px ${FONT}`;
    const rw = ctx.measureText(readout).width + 28;
    pill(ctx, FIELD.width - rw - 12, FIELD.height - 34, rw, 24, 'rgba(20, 28, 36, 0.82)');
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(readout, FIELD.width - 26, FIELD.height - 17);
    ctx.textAlign = 'left';
    // Toast message, centre.
    if (world.message && world.messageTimer > 0) {
      ctx.font = `bold 16px ${FONT}`;
      const w = ctx.measureText(world.message).width + 36;
      const alpha = Math.min(1, world.messageTimer);
      ctx.globalAlpha = alpha;
      pill(ctx, (FIELD.width - w) / 2, 118, w, 32, 'rgba(20, 28, 36, 0.85)');
      ctx.fillStyle = PALETTE.accent;
      ctx.textAlign = 'center';
      ctx.fillText(world.message, FIELD.width / 2, 140);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
    // Score popups.
    ctx.textAlign = 'center';
    for (const p of world.popups) {
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.font = `bold 17px ${FONT}`;
      ctx.strokeStyle = 'rgba(20, 28, 36, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSling(ui) {
    if (!ui.sling) return;
    const { x0, y0, x1, y1 } = ui.sling;
    ctx.strokeStyle = 'rgba(255, 176, 32, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.arc(x0, y0, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(18, 28, 40, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(world) {
    dim(0.45);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('TUMBLEWORKS', FIELD.width / 2, 250);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText('Build it. Break it. Launch it.', FIELD.width / 2, 296);
    ctx.fillStyle = '#ffffff';
    ctx.font = `17px ${FONT}`;
    ctx.fillText('A physics sandbox: spawn balls, crates, planks and wheels —', FIELD.width / 2, 348);
    ctx.fillText('pin them, spring them, rope them together, then blow it all up.', FIELD.width / 2, 372);
    // The big play button.
    ctx.fillStyle = PALETTE.accent;
    roundRect(ctx, FIELD.width / 2 - 150, 410, 300, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#1c2733';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('▶  CLICK TO PLAY', FIELD.width / 2, 446);
    ctx.fillStyle = '#dfe6ec';
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Four missions: Free Play · Bridge the Gap · Topple the Tower · Hoop Shot', FIELD.width / 2, 510);
    ctx.fillStyle = '#b9c6d2';
    ctx.font = `13px ${FONT}`;
    ctx.fillText('Mouse builds · Keys 1–0 pick tools · Space pauses · G drives the cart', FIELD.width / 2, 540);
    if (world.best > 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(`Best score: ${world.best}`, FIELD.width / 2, 572);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    dim(0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 360);
    ctx.fillStyle = '#dfe6ec';
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Space to resume · R to restart the mission', FIELD.width / 2, 400);
    ctx.textAlign = 'left';
  }

  function drawDone(world) {
    dim(0.55);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 52px ${FONT}`;
    const stars = '★'.repeat(world.stars) + '☆'.repeat(Math.max(0, 3 - world.stars));
    ctx.fillText(stars, FIELD.width / 2, 280);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('MISSION COMPLETE!', FIELD.width / 2, 360);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(world.completeMessage, FIELD.width / 2, 402);
    ctx.fillStyle = '#ffffff';
    ctx.font = `18px ${FONT}`;
    ctx.fillText(
      `Score ${world.score} · Best combo x${world.bestCombo} · Parts placed ${world.partsPlaced}`,
      FIELD.width / 2,
      442,
    );
    ctx.fillStyle = '#dfe6ec';
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Press R to replay, or pick another mission above.', FIELD.width / 2, 480);
    ctx.textAlign = 'left';
  }

  function draw(world, ui) {
    ctx.save();
    if (world.shake > 0.5) {
      ctx.translate(
        (Math.random() - 0.5) * world.shake,
        (Math.random() - 0.5) * world.shake,
      );
    }
    drawSky(ui.time);
    drawGround(world);
    for (const body of world.bodies) drawShadow(body);
    drawConstraints(world);
    for (const body of world.bodies) {
      if (body.dead) continue;
      drawBody(body, ui.time);
    }
    drawCart(world, ui.time);
    drawCannon(world);
    drawBasket(world);
    drawParticles(world);
    drawSling(ui);
    ctx.restore();
    drawToolbar(world, ui);
    drawHud(world, ui);
    if (ui.screen === SCREEN_TITLE) drawTitle(world);
    else if (ui.screen === SCREEN_PAUSED) drawPaused();
    else if (ui.screen === SCREEN_DONE) drawDone(world);
  }

  return { draw };
}
