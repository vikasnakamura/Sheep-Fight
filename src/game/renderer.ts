import { LANE_COUNT } from './engine';
import type { PickupKind, SheepEntity, SheepKind, SimulationState, Team } from './types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawMeadowField(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sim: SimulationState,
  hoveredLane: number | null,
  timeSec: number,
  flipPerspective: boolean,
) {
  const fenceMargin = Math.max(9, width * 0.025);
  const fieldX = fenceMargin;
  const fieldW = width - fenceMargin * 2;
  const laneW = fieldW / LANE_COUNT;

  ctx.fillStyle = '#5c3314';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < LANE_COUNT; i++) {
    const lx = fieldX + i * laneW;
    ctx.fillStyle = i % 2 === 0 ? '#4ec943' : '#5fd952';
    ctx.fillRect(lx, 0, laneW + 0.5, height);

    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(20, 83, 45, 0.045)';
    const bandCount = 22;
    const bandH = height / bandCount;
    for (let b = 0; b < bandCount; b += 2) {
      ctx.fillRect(lx, b * bandH, laneW, bandH);
    }

    ctx.fillStyle = 'rgba(217, 185, 118, 0.14)';
    ctx.fillRect(lx + laneW * 0.34, height * 0.05, laneW * 0.32, height * 0.9);

    const isGolden = sim.activeEvent?.kind === 'golden_lane' && sim.activeEvent.lane === i;
    if (isGolden) {
      const pulse = 0.2 + (Math.sin(timeSec * 6) * 0.5 + 0.5) * 0.12;
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.fillRect(lx, 0, laneW, height);
    }

    const turbo = sim.laneTurbo[i];
    if (turbo && turbo.timer > 0) {
      ctx.fillStyle =
        turbo.team === 'P1' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(251, 191, 36, 0.24)';
      ctx.fillRect(lx, 0, laneW, height);
    }

    if (hoveredLane === i && sim.winner === null) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(lx, 0, laneW, height);
    }

    const eff = sim.laneEffects[i];
    if (eff && eff.flash > 0.02) {
      ctx.fillStyle =
        eff.team === 'P1'
          ? `rgba(59, 130, 246, ${eff.flash * 0.28})`
          : `rgba(239, 68, 68, ${eff.flash * 0.28})`;
      ctx.fillRect(lx, 0, laneW, height);
    }

    if (i > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 9]);
      ctx.beginPath();
      ctx.moveTo(lx, height * 0.05);
      ctx.lineTo(lx, height * 0.95);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (let d = 0; d < 4; d++) {
      const sy = ((i * 197 + d * 173 + 43) % 78) * 0.01 + 0.11;
      const sx = ((i * 53 + d * 29 + 17) % 64) * 0.01 + 0.18;
      const fx = lx + laneW * sx;
      const fy = height * sy;
      ctx.fillStyle = d % 2 === 0 ? 'rgba(255, 255, 255, 0.72)' : 'rgba(253, 224, 71, 0.75)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(fieldX, height * 0.5);
  ctx.lineTo(fieldX + fieldW, height * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.5, Math.min(fieldW * 0.11, 34), 0, Math.PI * 2);
  ctx.stroke();

  const postCount = 18;
  ctx.fillStyle = '#783f15';
  ctx.fillRect(0, 0, fenceMargin, height);
  ctx.fillRect(width - fenceMargin, 0, fenceMargin, height);

  ctx.fillStyle = '#a16227';
  ctx.fillRect(2, 0, fenceMargin * 0.35, height);
  ctx.fillRect(width - fenceMargin + 2, 0, fenceMargin * 0.35, height);

  for (let p = 0; p < postCount; p++) {
    const py = (p / (postCount - 1)) * (height - 12) + 2;
    ctx.fillStyle = '#b45309';
    ctx.fillRect(1, py, fenceMargin - 2, 9);
    ctx.fillRect(width - fenceMargin + 1, py, fenceMargin - 2, 9);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(2, py + 1, fenceMargin - 4, 2);
    ctx.fillRect(width - fenceMargin + 2, py + 1, fenceMargin - 4, 2);
  }

  const gateH = height * 0.05;
  const topTeam: Team = flipPerspective ? 'P1' : 'P2';
  const botTeam: Team = flipPerspective ? 'P2' : 'P1';
  const topFlash = flipPerspective ? sim.p1.gateFlash : sim.p2.gateFlash;
  const botFlash = flipPerspective ? sim.p2.gateFlash : sim.p1.gateFlash;
  drawBarnGate(ctx, fieldX, 0, fieldW, gateH, topTeam, topFlash, laneW);
  drawBarnGate(ctx, fieldX, height - gateH, fieldW, gateH, botTeam, botFlash, laneW);

  for (let b = 0; b < 2; b++) {
    const bx = fieldX + ((0.28 + b * 0.44 + Math.sin(timeSec * 0.7 + b * 2) * 0.12) * fieldW);
    const by = (0.32 + b * 0.36 + Math.cos(timeSec * 0.9 + b) * 0.06) * height;
    const flap = Math.abs(Math.sin(timeSec * 12 + b)) * 3.5 + 1.5;
    ctx.fillStyle = b === 0 ? '#fef08a' : '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(bx - flap * 0.7, by, flap, 2.2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(bx + flap * 0.7, by, flap, 2.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBarnGate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  team: Team,
  flash: number,
  laneW: number,
) {
  const isRed = team === 'P2';
  ctx.save();

  ctx.fillStyle = isRed ? '#7f1d1d' : '#1e3a8a';
  ctx.fillRect(x, y, w, h);

  for (let i = 0; i < LANE_COUNT; i++) {
    const gx = x + i * laneW + 3;
    const gw = laneW - 6;
    const gy = y + 3;
    const gh = h - 6;

    ctx.fillStyle = isRed ? '#dc2626' : '#2563eb';
    drawRoundedRect(ctx, gx, gy, gw, gh, 5);
    ctx.fill();

    ctx.strokeStyle = isRed ? '#450a0a' : '#172554';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx + 5, gy + 4);
    ctx.lineTo(gx + gw - 5, gy + gh - 4);
    ctx.moveTo(gx + gw - 5, gy + 4);
    ctx.lineTo(gx + 5, gy + gh - 4);
    ctx.stroke();
  }

  if (flash > 0.02) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flash * 0.7})`;
    ctx.fillRect(x, y, w, h);
  }

  ctx.restore();
}

function drawCurledHorn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: -1 | 1,
  scale: number,
  big: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);

  const r = scale * (big ? 0.34 : 0.26);
  ctx.fillStyle = big ? '#f59e0b' : '#fbbf24';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = Math.max(1.5, scale * 0.08);

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.35);
  ctx.bezierCurveTo(r * 1.15, -r * 0.85, r * 1.45, r * 0.65, r * 0.4, r * 0.95);
  ctx.bezierCurveTo(r * 0.1, r * 0.5, r * 0.75, r * 0.15, 0, r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = Math.max(1.1, scale * 0.05);
  ctx.beginPath();
  ctx.arc(r * 0.52, r * 0.18, r * 0.32, -0.5, Math.PI * 1.15);
  ctx.stroke();

  ctx.restore();
}

function drawPickupCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: PickupKind,
  bobPhase: number,
) {
  const colorMap: Record<PickupKind, string> = {
    mana: '#6366f1',
    heal: '#22c55e',
    berry: '#f43f5e',
    turbo: '#f59e0b',
  };
  const labelMap: Record<PickupKind, string> = {
    mana: 'M',
    heal: '+',
    berry: '★',
    turbo: '⚡',
  };

  ctx.save();
  ctx.translate(x, y + Math.sin(bobPhase) * 3);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colorMap[kind];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -11, -11, 22, 22, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelMap[kind], 0, 1);
  ctx.restore();
}

function drawSheepSprite(
  ctx: CanvasRenderingContext2D,
  sheep: SheepEntity,
  laneX: number,
  yPx: number,
  laneW: number,
  flipPerspective: boolean,
) {
  const dir = (flipPerspective ? sheep.team === 'P2' : sheep.team === 'P1') ? -1 : 1;
  const baseRadius = Math.min(laneW * 0.27, 20) * sheep.visualScale;

  const isFrozen = sheep.frozenTimer > 0;
  const isFury = sheep.furyTimer > 0;

  const trot = isFrozen
    ? 0
    : sheep.clashing
      ? Math.sin(sheep.phase * 2.8) * 1.3
      : Math.sin(sheep.phase) * 1.8;
  const jitterX = !isFrozen && sheep.clashing ? Math.sin(sheep.phase * 5.2) * 1.1 : 0;

  ctx.save();
  ctx.translate(laneX + jitterX, yPx + trot * 0.45);

  if (isFury || sheep.berryBuffed) {
    ctx.fillStyle = sheep.berryBuffed ? 'rgba(244, 63, 94, 0.35)' : 'rgba(250, 204, 21, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 0, baseRadius * 1.18, baseRadius * 1.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, baseRadius * 0.96, baseRadius * 0.85, baseRadius * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  const isKing = sheep.kind === 'king';
  const isMedic = sheep.kind === 'medic';
  const isGlacier = sheep.kind === 'glacier';
  const woolFill = isKing
    ? '#fde047'
    : isMedic
      ? '#a7f3d0'
      : isGlacier
        ? '#bae6fd'
        : sheep.team === 'P1'
          ? '#ffffff'
          : '#4a3d38';
  const woolShadow = isKing
    ? '#eab308'
    : isMedic
      ? '#34d399'
      : isGlacier
        ? '#38bdf8'
        : sheep.team === 'P1'
          ? '#e2e8f0'
          : '#322925';
  const woolStroke = isKing ? '#854d0e' : isGlacier ? '#0369a1' : isMedic ? '#065f46' : '#1e293b';
  const faceFill = sheep.team === 'P1' ? '#fde68a' : '#786258';
  const earInner = sheep.team === 'P1' ? '#fda4af' : '#a88479';
  const scarfColor = sheep.team === 'P1' ? '#2563eb' : '#dc2626';

  const legSwing = isFrozen ? 0 : Math.sin(sheep.phase) * baseRadius * 0.18;
  const legW = Math.max(2.6, baseRadius * 0.22);
  const legH = baseRadius * 0.46;
  const legs = [
    { x: -baseRadius * 0.46, y: baseRadius * 0.56 + legSwing * 0.4 },
    { x: baseRadius * 0.46, y: baseRadius * 0.56 - legSwing * 0.4 },
    { x: -baseRadius * 0.24, y: baseRadius * 0.64 - legSwing * 0.35 },
    { x: baseRadius * 0.24, y: baseRadius * 0.64 + legSwing * 0.35 },
  ];
  for (const leg of legs) {
    ctx.fillStyle = faceFill;
    ctx.strokeStyle = woolStroke;
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, leg.x - legW * 0.5, leg.y - legH * 0.4, legW, legH, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#111827';
    drawRoundedRect(ctx, leg.x - legW * 0.52, leg.y + legH * 0.32, legW * 1.04, legH * 0.32, 2);
    ctx.fill();
  }

  if (dir === -1) {
    ctx.fillStyle = woolShadow;
    ctx.strokeStyle = woolStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, baseRadius * 0.78, baseRadius * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const bodyW = baseRadius * 0.88;
  const bodyH = baseRadius * 0.82;
  ctx.fillStyle = woolFill;
  ctx.strokeStyle = woolStroke;
  ctx.lineWidth = Math.max(1.8, baseRadius * 0.1);

  const puffCount = 10;
  for (let i = 0; i < puffCount; i++) {
    const a = (i / puffCount) * Math.PI * 2;
    const px = Math.cos(a) * bodyW * 0.62;
    const py = Math.sin(a) * bodyH * 0.62;
    ctx.beginPath();
    ctx.arc(px, py, baseRadius * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(0, 0, bodyW * 0.86, bodyH * 0.86, 0, 0, Math.PI * 2);
  ctx.fillStyle = woolFill;
  ctx.fill();

  const headY = dir === -1 ? -baseRadius * 0.44 : baseRadius * 0.34;

  ctx.fillStyle = scarfColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  drawRoundedRect(
    ctx,
    -baseRadius * 0.46,
    headY + (dir === -1 ? baseRadius * 0.24 : -baseRadius * 0.34),
    baseRadius * 0.92,
    baseRadius * 0.24,
    4,
  );
  ctx.fill();
  ctx.stroke();

  if (sheep.kind === 'bomber') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -dir * baseRadius * 0.18, baseRadius * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(baseRadius * 0.15, -dir * baseRadius * 0.46, baseRadius * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * baseRadius * 0.52, headY - baseRadius * 0.04);
    ctx.rotate(side * 0.32);

    ctx.fillStyle = faceFill;
    ctx.strokeStyle = woolStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, baseRadius * 0.28, baseRadius * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = earInner;
    ctx.beginPath();
    ctx.ellipse(0, 0, baseRadius * 0.17, baseRadius * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  if (sheep.kind === 'ram' || sheep.kind === 'giant' || sheep.kind === 'king' || sheep.kind === 'glacier') {
    const big = sheep.kind === 'giant';
    drawCurledHorn(ctx, -baseRadius * 0.34, headY - baseRadius * 0.22, -1, baseRadius, big);
    drawCurledHorn(ctx, baseRadius * 0.34, headY - baseRadius * 0.22, 1, baseRadius, big);
  }

  ctx.fillStyle = faceFill;
  ctx.strokeStyle = woolStroke;
  ctx.lineWidth = Math.max(1.6, baseRadius * 0.085);
  ctx.beginPath();
  ctx.ellipse(0, headY, baseRadius * 0.44, baseRadius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (sheep.kind === 'knight') {
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, headY - baseRadius * 0.12, baseRadius * 0.44, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = woolFill;
    ctx.strokeStyle = woolStroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-baseRadius * 0.14, headY - baseRadius * 0.3, baseRadius * 0.18, 0, Math.PI * 2);
    ctx.arc(baseRadius * 0.14, headY - baseRadius * 0.3, baseRadius * 0.18, 0, Math.PI * 2);
    ctx.arc(0, headY - baseRadius * 0.35, baseRadius * 0.21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const eyeX = baseRadius * 0.18;
  const eyeY = headY - baseRadius * 0.04;
  const eyeR = baseRadius * 0.125;

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-eyeX, eyeY + dir * 0.8, eyeR * 0.62, 0, Math.PI * 2);
  ctx.arc(eyeX, eyeY + dir * 0.8, eyeR * 0.62, 0, Math.PI * 2);
  ctx.fill();

  const displayWeight = sheep.weight + (isFury ? 1 : 0);
  const tagR = Math.max(6.2, baseRadius * 0.25);
  const tagX = baseRadius * 0.72;
  const tagY = baseRadius * 0.42;
  ctx.fillStyle = isFury || sheep.berryBuffed ? '#ca8a04' : sheep.team === 'P1' ? '#1d4ed8' : '#b91c1c';
  ctx.beginPath();
  ctx.arc(tagX, tagY, tagR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(tagR * 1.25)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(displayWeight), tagX, tagY + 0.5);

  if (isFrozen) {
    const iceW = baseRadius * 1.05;
    const iceH = baseRadius * 1.12;
    drawRoundedRect(ctx, -iceW, -iceH, iceW * 2, iceH * 2, 6);
    ctx.fillStyle = 'rgba(103, 232, 249, 0.5)';
    ctx.fill();
    ctx.strokeStyle = '#cffafe';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();
}

export function renderArena(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sim: SimulationState,
  hoveredLane: number | null,
  flipPerspective = false,
) {
  ctx.save();
  const timeSec = performance.now() / 1000;
  const mapY = (yNorm: number) => (flipPerspective ? (1 - yNorm) * height : yNorm * height);

  if (sim.screenShake > 0.01) {
    const mag = sim.screenShake * 6;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  drawMeadowField(ctx, width, height, sim, hoveredLane, timeSec, flipPerspective);

  const fenceMargin = Math.max(9, width * 0.025);
  const fieldX = fenceMargin;
  const fieldW = width - fenceMargin * 2;
  const laneW = fieldW / LANE_COUNT;

  for (const p of sim.pickups) {
    const px = fieldX + (p.lane + 0.5) * laneW;
    drawPickupCrate(ctx, px, mapY(p.y), p.kind, p.bobPhase);
  }

  const sortedSheep = [...sim.sheep].sort((a, b) =>
    flipPerspective ? b.y - a.y : a.y - b.y,
  );
  for (const s of sortedSheep) {
    const laneX = fieldX + (s.lane + 0.5) * laneW;
    drawSheepSprite(ctx, s, laneX, mapY(s.y), laneW, flipPerspective);
  }

  if (sim.windFlash && sim.windFlash.timer > 0) {
    const alpha = Math.min(1, sim.windFlash.timer / 0.65) * 0.6;
    const dir = flipPerspective ? -sim.windFlash.dir : sim.windFlash.dir;
    ctx.save();
    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const wx = fieldX + ((i + 0.5) / 10) * fieldW;
      const offset = ((0.65 - sim.windFlash.timer) * 1.4 * dir) % 1;
      const wy = ((i * 0.13 + offset + 1) % 1) * height;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx, wy + dir * 55);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const sw of sim.shockwaves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, sw.alpha));
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(fieldX + sw.x * fieldW, mapY(sw.y), sw.radius * Math.min(fieldW, height), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of sim.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(fieldX + p.x * fieldW, mapY(p.y), p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const c of sim.callouts) {
    const alpha = Math.max(0, Math.min(1, c.life / Math.min(0.4, c.maxLife)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.round(20 * c.scale)}px "Fredoka", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = fieldX + c.x * fieldW;
    const cy = mapY(c.y);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(c.text, cx, cy);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, cx, cy);
    ctx.restore();
  }

  ctx.restore();
}

export function getSheepBadgeColor(kind: SheepKind): string {
  switch (kind) {
    case 'lamb':
      return 'text-emerald-700';
    case 'standard':
      return 'text-slate-700';
    case 'ram':
      return 'text-amber-700';
    case 'bomber':
      return 'text-orange-700';
    case 'knight':
      return 'text-sky-700';
    case 'giant':
      return 'text-rose-700';
    case 'king':
      return 'text-yellow-700';
    case 'medic':
      return 'text-emerald-700';
    case 'glacier':
      return 'text-cyan-700';
  }
}
