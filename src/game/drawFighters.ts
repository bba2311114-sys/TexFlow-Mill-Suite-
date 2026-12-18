import { FighterRuntime, FloatingWord, Particle, Projectile } from '../types/game';

const OUTLINE = '#131722';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  timeSec: number,
  groundY: number
) {
  // Ground shadow
  const distFromGround = Math.max(0, groundY - f.y);
  const shadowScale = Math.max(0.45, 1 - distFromGround / 320);
  ctx.save();
  ctx.fillStyle = 'rgba(10, 15, 28, 0.38)';
  ctx.beginPath();
  ctx.ellipse(f.x, groundY + 4, 52 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);

  // Squash & stretch + action pose offsets
  const breath = Math.sin(timeSec * 5.2 + f.slot) * 2.5;
  const isHit = f.action === 'hitstun';
  const isKO = f.action === 'ko';
  const isAttack = f.action === 'light' || f.action === 'heavy' || f.action === 'super';
  const progress = f.actionDuration > 0 ? Math.min(1, f.actionTimer / f.actionDuration) : 0;

  if (isKO) {
    ctx.translate(0, -18);
    ctx.rotate(-Math.PI * 0.46);
  } else if (isHit) {
    ctx.rotate(-0.18);
    ctx.translate(-8, 0);
  } else if (f.action === 'walk') {
    ctx.translate(0, -Math.abs(Math.sin(timeSec * 14)) * 7);
  } else if (f.action === 'block') {
    ctx.scale(1.05, 0.94);
  } else if (f.action === 'victory') {
    ctx.translate(0, -Math.abs(Math.sin(timeSec * 8)) * 12);
  }

  // Subtle flash on invulnerability or hitstun
  if (isHit && Math.floor(timeSec * 30) % 2 === 0) {
    ctx.filter = 'brightness(1.35)';
  }

  if (f.id === 'teacher') {
    drawTeacher(ctx, f, timeSec, breath, isAttack, progress);
  } else {
    drawStudent(ctx, f, timeSec, breath, isAttack, progress);
  }

  // Guard shield arc when blocking
  if (f.action === 'block') {
    ctx.save();
    ctx.strokeStyle = f.id === 'teacher' ? '#FBBF24' : '#60A5FA';
    ctx.lineWidth = 4;
    ctx.shadowColor = f.id === 'teacher' ? '#F59E0B' : '#3B82F6';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(28, -76, 56, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawTeacher(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  timeSec: number,
  breath: number,
  isAttack: boolean,
  progress: number
) {
  const walkSwing = f.action === 'walk' ? Math.sin(timeSec * 14) * 16 : 0;

  // Floating stack of red-graded textbooks behind back hand
  const bookHover = Math.sin(timeSec * 4.4) * 6;
  ctx.save();
  ctx.translate(-56, -98 + bookHover);
  ctx.rotate(-0.14);
  const books = [
    { color: '#DC2626', y: -22, label: 'F' },
    { color: '#2563EB', y: -8, label: 'QUIZ' },
    { color: '#B91C1C', y: 6, label: 'A+' },
  ];
  for (const b of books) {
    drawRoundedRect(ctx, -20, b.y, 40, 13, 3);
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-16, b.y + 3, 28, 3);
  }
  ctx.restore();

  // Legs & polished brown shoes
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = OUTLINE;

  // Back leg
  ctx.save();
  ctx.translate(-14, -48);
  ctx.rotate((-walkSwing * 0.6 * Math.PI) / 180);
  drawRoundedRect(ctx, -10, 0, 20, 40, 6);
  ctx.fillStyle = '#927858';
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, -10, 34, 28, 13, 6);
  ctx.fillStyle = '#5C3418';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front leg
  ctx.save();
  ctx.translate(14, -48);
  ctx.rotate((walkSwing * 0.6 * Math.PI) / 180);
  drawRoundedRect(ctx, -10, 0, 20, 40, 6);
  ctx.fillStyle = '#A88B67';
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, -8, 34, 30, 13, 6);
  ctx.fillStyle = '#6B3E1E';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso: Brown tweed blazer + sky shirt + crimson tie
  ctx.save();
  ctx.translate(0, breath * 0.6);
  drawRoundedRect(ctx, -29, -116, 58, 72, 12);
  const blazerGrad = ctx.createLinearGradient(-29, -116, 29, -44);
  blazerGrad.addColorStop(0, '#9A7146');
  blazerGrad.addColorStop(1, '#6E4C29');
  ctx.fillStyle = blazerGrad;
  ctx.fill();
  ctx.stroke();

  // Blue shirt V & crimson tie
  ctx.beginPath();
  ctx.moveTo(-11, -115);
  ctx.lineTo(13, -115);
  ctx.lineTo(3, -68);
  ctx.closePath();
  ctx.fillStyle = '#93C5FD';
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-2, -112);
  ctx.lineTo(5, -112);
  ctx.lineTo(7, -80);
  ctx.lineTo(1, -72);
  ctx.lineTo(-4, -80);
  ctx.closePath();
  ctx.fillStyle = '#DC2626';
  ctx.fill();
  ctx.stroke();

  // Gold nameplate badge
  drawRoundedRect(ctx, 8, -98, 16, 8, 2);
  ctx.fillStyle = '#FBBF24';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head
  ctx.save();
  ctx.translate(2, -142);
  ctx.lineWidth = 3.5;

  // Head base
  drawRoundedRect(ctx, -23, -24, 46, 48, 18);
  ctx.fillStyle = '#F9C7A1';
  ctx.fill();
  ctx.stroke();

  // Salt-and-pepper sculpted hair
  ctx.beginPath();
  ctx.moveTo(-24, -8);
  ctx.quadraticCurveTo(-22, -32, 4, -31);
  ctx.quadraticCurveTo(26, -30, 23, -10);
  ctx.quadraticCurveTo(8, -19, -12, -14);
  ctx.closePath();
  ctx.fillStyle = '#64748B';
  ctx.fill();
  ctx.stroke();

  // Expressive eyebrows
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  if (f.action === 'hitstun' || f.action === 'ko') {
    ctx.moveTo(-8, -10);
    ctx.lineTo(2, -14);
    ctx.moveTo(8, -14);
    ctx.lineTo(18, -10);
  } else {
    ctx.moveTo(-7, -13);
    ctx.lineTo(3, -8);
    ctx.moveTo(8, -8);
    ctx.lineTo(19, -13);
  }
  ctx.stroke();

  // Eyes & round glasses
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  for (const ex of [-1, 14]) {
    ctx.beginPath();
    ctx.arc(ex, -3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(ex + 1.5, -3, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
  }
  // Glasses frames
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(-1, -3, 8, 0, Math.PI * 2);
  ctx.moveTo(7, -3);
  ctx.arc(14, -3, 8, 0, Math.PI * 2);
  ctx.stroke();

  // Mustache & mouth expression
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.ellipse(7, 8, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#991B1B';
  ctx.beginPath();
  if (f.action === 'hitstun') {
    ctx.ellipse(7, 15, 6, 5, 0, 0, Math.PI * 2);
  } else if (isAttack || f.action === 'victory') {
    ctx.arc(7, 12, 7, 0, Math.PI);
  } else {
    ctx.rect(2, 13, 10, 3);
  }
  ctx.fill();
  ctx.restore();

  // Weapon arm + Giant Glowing Wooden Ruler Sword
  let armAngle = -0.35 + Math.sin(timeSec * 5) * 0.06;
  if (f.action === 'light') {
    armAngle = progress < 0.45 ? -0.1 : 0.25;
  } else if (f.action === 'heavy') {
    armAngle = progress < 0.35 ? -1.8 : 0.65;
  } else if (f.action === 'super') {
    armAngle = progress < 0.3 ? -2.1 : 0.9;
  } else if (f.action === 'projectile') {
    armAngle = -0.8 + progress * 1.4;
  } else if (f.action === 'block') {
    armAngle = -1.25;
  } else if (f.action === 'victory') {
    armAngle = -1.5 + Math.sin(timeSec * 12) * 0.2;
  }

  ctx.save();
  ctx.translate(14, -104);
  ctx.rotate(armAngle);

  // Sleeve
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = OUTLINE;
  drawRoundedRect(ctx, -8, -8, 42, 18, 8);
  ctx.fillStyle = '#8B653E';
  ctx.fill();
  ctx.stroke();

  // Fist
  ctx.beginPath();
  ctx.arc(36, 1, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#F9C7A1';
  ctx.fill();
  ctx.stroke();

  // Giant glowing wooden ruler!
  ctx.save();
  ctx.translate(36, 1);
  ctx.rotate(-0.35);
  const rulerLen = f.action === 'heavy' || f.action === 'super' ? 112 : 88;
  ctx.shadowColor = '#FBBF24';
  ctx.shadowBlur = f.action === 'heavy' || f.action === 'super' ? 22 : 12;

  drawRoundedRect(ctx, -6, -12, rulerLen, 22, 4);
  const rulerGrad = ctx.createLinearGradient(0, -12, rulerLen, 10);
  rulerGrad.addColorStop(0, '#FDE047');
  rulerGrad.addColorStop(0.5, '#F59E0B');
  rulerGrad.addColorStop(1, '#FEF08A');
  ctx.fillStyle = rulerGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();

  // Ruler tick marks
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 2;
  for (let tx = 8; tx < rulerLen - 6; tx += 10) {
    ctx.beginPath();
    ctx.moveTo(tx, -11);
    ctx.lineTo(tx, tx % 20 === 8 ? -2 : -5);
    ctx.stroke();
  }

  // Motion slash arc during heavy/super swing
  if ((f.action === 'heavy' || f.action === 'super') && progress > 0.25 && progress < 0.85) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, rulerLen + 8, -1.2, 0.5);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function drawStudent(
  ctx: CanvasRenderingContext2D,
  f: FighterRuntime,
  timeSec: number,
  breath: number,
  isAttack: boolean,
  progress: number
) {
  const walkSwing = f.action === 'walk' ? Math.sin(timeSec * 16) * 20 : 0;

  // Orange & navy backpack on back
  ctx.save();
  ctx.translate(-26, -98 + breath * 0.6);
  drawRoundedRect(ctx, -18, -12, 28, 48, 10);
  ctx.fillStyle = '#EA580C';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  drawRoundedRect(ctx, -15, 10, 20, 20, 6);
  ctx.fillStyle = '#C2410C';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Legs & high-top sneakers
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = OUTLINE;

  const kickExtend = f.action === 'light' && progress > 0.2 && progress < 0.75 ? -1.15 : 0;

  // Back leg
  ctx.save();
  ctx.translate(-12, -46);
  ctx.rotate((-walkSwing * 0.65 * Math.PI) / 180);
  drawRoundedRect(ctx, -9, 0, 18, 36, 6);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.stroke();
  // Sneaker
  drawRoundedRect(ctx, -9, 30, 28, 14, 6);
  ctx.fillStyle = '#2563EB';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-7, 40, 24, 4);
  ctx.restore();

  // Front leg (extends for Sneaker Kick!)
  ctx.save();
  ctx.translate(12, -46);
  ctx.rotate(kickExtend !== 0 ? kickExtend : (walkSwing * 0.65 * Math.PI) / 180);
  drawRoundedRect(ctx, -9, 0, 18, 36, 6);
  ctx.fillStyle = '#475569';
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, -7, 30, 30, 14, 6);
  ctx.fillStyle = '#EF4444';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-5, 40, 26, 4);
  ctx.restore();

  // Torso: Royal blue hoodie + orange backpack straps
  ctx.save();
  ctx.translate(0, breath * 0.6);
  drawRoundedRect(ctx, -25, -110, 50, 66, 13);
  const hoodieGrad = ctx.createLinearGradient(-25, -110, 25, -44);
  hoodieGrad.addColorStop(0, '#3B82F6');
  hoodieGrad.addColorStop(1, '#1D4ED8');
  ctx.fillStyle = hoodieGrad;
  ctx.fill();
  ctx.stroke();

  // Orange backpack straps & white drawstrings
  ctx.fillStyle = '#F97316';
  drawRoundedRect(ctx, -17, -108, 8, 44, 3);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 10, -108, 8, 44, 3);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-2, -106);
  ctx.lineTo(-4, -84);
  ctx.moveTo(6, -106);
  ctx.lineTo(7, -84);
  ctx.stroke();

  // Head + spiky brown hair
  ctx.save();
  ctx.translate(3, -135);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = OUTLINE;

  drawRoundedRect(ctx, -22, -22, 44, 45, 18);
  ctx.fillStyle = '#FAD1B2';
  ctx.fill();
  ctx.stroke();

  // Spiky messy hair
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.lineTo(-27, -18);
  ctx.lineTo(-14, -22);
  ctx.lineTo(-12, -34);
  ctx.lineTo(1, -26);
  ctx.lineTo(11, -35);
  ctx.lineTo(18, -23);
  ctx.lineTo(27, -24);
  ctx.lineTo(21, -8);
  ctx.quadraticCurveTo(6, -15, -16, -9);
  ctx.closePath();
  ctx.fillStyle = '#5C3418';
  ctx.fill();
  ctx.stroke();

  // Eyes & mischievous eyebrows
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  for (const ex of [-1, 13]) {
    ctx.beginPath();
    ctx.arc(ex, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.arc(ex + 1.5, -2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
  }

  ctx.strokeStyle = '#3B1E08';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-7, -11);
  ctx.lineTo(4, -9);
  ctx.moveTo(8, -9);
  ctx.lineTo(19, -12);
  ctx.stroke();

  // Expression mouth
  ctx.fillStyle = '#991B1B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (f.action === 'hitstun') {
    ctx.ellipse(6, 12, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (isAttack || f.action === 'victory') {
    ctx.arc(6, 8, 8, 0.1, Math.PI - 0.1);
    ctx.fill();
  } else {
    ctx.moveTo(-1, 10);
    ctx.quadraticCurveTo(7, 15, 14, 9);
    ctx.stroke();
  }
  ctx.restore();

  // Front arm with Comic Wooden Slingshot
  let armAngle = -0.25 + Math.sin(timeSec * 6) * 0.08;
  if (f.action === 'heavy' || f.action === 'projectile' || f.action === 'super') {
    armAngle = -0.15 + Math.sin(progress * Math.PI) * -0.45;
  } else if (f.action === 'block') {
    armAngle = -1.1;
  } else if (f.action === 'victory') {
    armAngle = -1.4 + Math.sin(timeSec * 12) * 0.25;
  }

  ctx.save();
  ctx.translate(12, -98);
  ctx.rotate(armAngle);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = OUTLINE;

  drawRoundedRect(ctx, -6, -8, 38, 16, 7);
  ctx.fillStyle = '#2563EB';
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(34, 0, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#FAD1B2';
  ctx.fill();
  ctx.stroke();

  // Wooden Y-Slingshot
  ctx.save();
  ctx.translate(36, 0);
  ctx.fillStyle = '#A16207';
  ctx.beginPath();
  ctx.moveTo(-3, 6);
  ctx.lineTo(-3, -12);
  ctx.lineTo(-10, -28);
  ctx.lineTo(-3, -30);
  ctx.lineTo(3, -16);
  ctx.lineTo(12, -28);
  ctx.lineTo(18, -24);
  ctx.lineTo(7, -8);
  ctx.lineTo(7, 6);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Elastic band glow when firing
  ctx.strokeStyle = f.action === 'heavy' || f.action === 'projectile' ? '#FDE047' : '#F59E0B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -27);
  const pullX = f.action === 'heavy' || f.action === 'projectile' ? -18 : 2;
  ctx.lineTo(pullX, -20);
  ctx.lineTo(14, -25);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  // Motion trail
  if (p.trail.length > 1) {
    ctx.save();
    for (let i = 1; i < p.trail.length; i++) {
      const prev = p.trail[i - 1];
      const curr = p.trail[i];
      const alpha = (i / p.trail.length) * 0.65;
      ctx.strokeStyle =
        p.kind === 'airplane'
          ? `rgba(56, 189, 248, ${alpha})`
          : p.kind === 'chalk'
          ? `rgba(248, 250, 252, ${alpha})`
          : `rgba(251, 191, 36, ${alpha})`;
      ctx.lineWidth = (i / p.trail.length) * 10;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;

  if (p.kind === 'airplane') {
    ctx.shadowColor = '#FDE047';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-18, -14);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-10, 0);
    ctx.stroke();
  } else if (p.kind === 'chalk') {
    ctx.shadowColor = '#E2E8F0';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#F8FAFC';
    for (const [ox, oy, r] of [
      [-6, -4, 11],
      [7, -5, 10],
      [2, 5, 12],
      [-5, 5, 9],
    ]) {
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Red-graded textbook!
    ctx.shadowColor = '#EF4444';
    ctx.shadowBlur = 12;
    drawRoundedRect(ctx, -20, -14, 40, 28, 4);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-16, 4, 32, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F!', 0, -1);
  }
  ctx.restore();
}

export function drawParticle(ctx: CanvasRenderingContext2D, pt: Particle) {
  const alpha = Math.max(0, pt.life / pt.maxLife);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.rotation);

  if (pt.kind === 'spark') {
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? pt.size : pt.size * 0.42;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pt.kind === 'chalk') {
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(0, 0, pt.size * (1.3 - alpha * 0.3), 0, Math.PI * 2);
    ctx.fill();
  } else if (pt.kind === 'page') {
    ctx.fillStyle = '#FFFBEB';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.8;
    ctx.fillRect(-pt.size * 0.6, -pt.size * 0.8, pt.size * 1.2, pt.size * 1.6);
    ctx.strokeRect(-pt.size * 0.6, -pt.size * 0.8, pt.size * 1.2, pt.size * 1.6);
    ctx.fillStyle = '#DC2626';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pt.gradeLabel || 'A+', 0, 3);
  } else if (pt.kind === 'ring') {
    ctx.strokeStyle = pt.color;
    ctx.lineWidth = 5 * alpha;
    ctx.beginPath();
    ctx.arc(0, 0, pt.size * (1.8 - alpha), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFloatingWord(ctx: CanvasRenderingContext2D, w: FloatingWord) {
  const alpha = Math.min(1, (w.life / w.maxLife) * 1.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(w.x, w.y);
  ctx.rotate(-0.08);
  ctx.scale(w.scale, w.scale);
  ctx.font = '800 32px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 7;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeText(w.text, 0, 0);
  ctx.fillStyle = w.color;
  ctx.fillText(w.text, 0, 0);
  ctx.restore();
}
