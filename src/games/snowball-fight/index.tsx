'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameAdapter, GameProps, GameResult, GameValidator } from '../types';
import { useGameSnowballFight } from './useGameSnowballFight';
import type {
  Difficulty,
  GameState,
  GameStatus,
  Player,
  Snowball,
  SnowPile,
  Particle,
  SnowballFightEndInfo,
} from './logic';
import {
  LOGICAL_W,
  LOGICAL_H,
  DIFFICULTY_CONFIG,
  DIFFICULTY_NAMES,
} from './logic';

/** Canvas 繪製器 - 獨立於 React 渲染循環，確保 60fps 流暢 */
function drawFrame(
  ctx: CanvasRenderingContext2D,
  gameState: GameState,
  status: GameStatus,
  countdown: number,
  screenShake: number,
  logicalW: number,
  logicalH: number
) {
  const { player, ai, snowballs, snowPiles, particles } = gameState;

  // 畫面震動偏移
  const shakeX = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 10 : 0;
  const shakeY = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 10 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Clear
  ctx.clearRect(0, 0, logicalW, logicalH);

  // 繪製背景
  drawBackground(ctx, logicalW, logicalH);

  // 繪製雪堆
  for (const pile of snowPiles) {
    drawSnowPile(ctx, pile);
  }

  // 繪製雪球
  for (const sb of snowballs) {
    if (sb.active) drawSnowball(ctx, sb);
  }

  // 繪製粒子
  for (const p of particles) {
    drawParticle(ctx, p);
  }

  // 繪製玩家
  drawPlayer(ctx, player, true);
  drawPlayer(ctx, ai, false);

  // 繪製瞄準線 (玩家)
  if (status === 'playing' && player.health > 0) {
    drawAimLine(ctx, player);
  }

  // 倒數覆蓋層
  if (status === 'countdown') {
    drawCountdown(ctx, countdown, logicalW, logicalH);
  }

  // 遊戲結束覆蓋層
  if (status === 'over') {
    drawGameOver(ctx, gameState, logicalW, logicalH);
  }

  ctx.restore();
}

function drawBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // 漸層背景 - 冬日天空
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#1e3a5f');
  gradient.addColorStop(0.5, '#2d4a6b');
  gradient.addColorStop(1, '#1a2f4a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // 雪花裝飾 (靜態)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let i = 0; i < 50; i++) {
    const x = (i * 97) % w;
    const y = (i * 151) % h;
    const r = 1 + (i % 3);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 圍牆邊界
  ctx.strokeStyle = 'rgba(100, 150, 200, 0.4)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // 內側發光邊框
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // 中央分隔線 (淡)
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = 'rgba(100, 150, 200, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, 10);
  ctx.lineTo(w / 2, h - 10);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSnowPile(ctx: CanvasRenderingContext2D, pile: SnowPile) {
  const { x, y, radius, snowAmount, maxSnow } = pile;
  const ratio = snowAmount / maxSnow;

  if (ratio <= 0) return;

  // 陰影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
  ctx.beginPath();
  ctx.ellipse(x, y + radius * 0.8, radius * 0.9, radius * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // 雪堆主體 - 多層漸層
  const layers = 4;
  for (let i = layers; i >= 1; i--) {
    const layerRadius = radius * (0.3 + 0.7 * i / layers) * Math.sqrt(ratio);
    const layerY = y + radius * (1 - i / layers) * 0.5;

    const gradient = ctx.createRadialGradient(
      x - layerRadius * 0.2, layerY - layerRadius * 0.2, 0,
      x, layerY, layerRadius
    );
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.5, '#e0e7ff');
    gradient.addColorStop(1, '#93c5fd');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(x, layerY, layerRadius, layerRadius * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.ellipse(x - radius * 0.2 * ratio, y - radius * 0.3 * ratio, radius * 0.15 * ratio, radius * 0.1 * ratio, 0, 0, Math.PI * 2);
  ctx.fill();

  // 雪量指示器
  if (ratio > 0.2) {
    ctx.fillStyle = 'rgba(59, 130, 246, 0.8)';
    ctx.font = 'bold 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(snowAmount.toString(), x, y - radius * 0.2);
  }
}

function drawSnowball(ctx: CanvasRenderingContext2D, sb: Snowball) {
  const { x, y, radius, color } = sb;

  // 尾跡效果
  const trailLength = 8;
  for (let i = trailLength; i >= 1; i--) {
    const alpha = 0.08 * (i / trailLength);
    const tr = radius * (0.5 + 0.5 * i / trailLength);
    const tx = x - sb.vx * 0.01 * i;
    const ty = y - sb.vy * 0.01 * i;
    ctx.fillStyle = color.replace(')', `, ${alpha})`).replace('rgb', 'rgba').replace('#', '');
    // 簡化：用白色尾跡
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 主體 - 發光雪球
  const gradient = ctx.createRadialGradient(
    x - radius * 0.3, y - radius * 0.3, 0,
    x, y, radius
  );
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.6, color);
  gradient.addColorStop(1, darkenColor(color, 0.3));

  ctx.fillStyle = gradient;
  ctx.shadowColor = color;
  ctx.shadowBlur = 15;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.25, y - radius * 0.25, radius * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // 旋轉指示線
  const angle = Math.atan2(sb.vy, sb.vx);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * radius * 0.3, y + Math.sin(angle) * radius * 0.3);
  ctx.lineTo(x + Math.cos(angle) * radius * 0.9, y + Math.sin(angle) * radius * 0.9);
  ctx.stroke();
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, isPlayer: boolean) {
  if (p.health <= 0) return;

  const { x, y, radius, color, facing, stunTimer, isDigging, snowballs, maxSnowballs } = p;

  const isStunned = stunTimer > 0;

  ctx.save();
  ctx.translate(x, y);

  // 暈眩/擊退時旋轉抖動
  if (isStunned) {
    ctx.rotate(Math.sin(performance.now() / 50) * 0.15);
  }

  // 陰影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.9, radius * 0.8, radius * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // 身體 (Roblox 風格圓柱體)
  const bodyGradient = ctx.createRadialGradient(
    -radius * 0.3, -radius * 0.3, 0,
    0, 0, radius
  );
  bodyGradient.addColorStop(0, lightenColor(color, 0.3));
  bodyGradient.addColorStop(0.5, color);
  bodyGradient.addColorStop(1, darkenColor(color, 0.4));

  ctx.fillStyle = bodyGradient;

  // 暈眩效果
  if (isStunned) {
    ctx.globalAlpha = 0.7 + Math.sin(performance.now() / 100) * 0.3;
  }

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.arc(-radius * 0.3, -radius * 0.3, radius * 0.35, 0, Math.PI * 2);
  ctx.fill();

  // 臉部 (Roblox 風格)
  drawFace(ctx, p, isPlayer);

  // 手臂 (朝向滑鼠/目標)
  drawArms(ctx, facing, radius, color, isDigging);

  // 雪球指示器 (頭頂)
  if (snowballs > 0) {
    drawSnowballIndicator(ctx, radius, snowballs, maxSnowballs);
  }

  // 暈眩星星
  if (isStunned) {
    drawStunStars(ctx, radius);
  }

  // 生命值條 (頭頂)
  drawHealthBar(ctx, radius, p.health, p.maxHealth, isPlayer);

  ctx.restore();
}

function drawFace(ctx: CanvasRenderingContext2D, p: Player, isPlayer: boolean) {
  const { radius, stunTimer } = p;
  const isStunned = stunTimer > 0;

  // 眼睛
  const eyeY = -radius * 0.15;
  const eyeOffset = radius * 0.25;
  const eyeSize = radius * 0.18;

  if (isStunned) {
    // 暈眩眼睛 - X 形
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const ex of [-eyeOffset, eyeOffset]) {
      ctx.beginPath();
      ctx.moveTo(ex - eyeSize * 0.6, eyeY - eyeSize * 0.6);
      ctx.lineTo(ex + eyeSize * 0.6, eyeY + eyeSize * 0.6);
      ctx.moveTo(ex + eyeSize * 0.6, eyeY - eyeSize * 0.6);
      ctx.lineTo(ex - eyeSize * 0.6, eyeY + eyeSize * 0.6);
      ctx.stroke();
    }
  } else {
    // 正常眼睛
    ctx.fillStyle = '#1e293b';
    for (const ex of [-eyeOffset, eyeOffset]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeSize, 0, Math.PI * 2);
      ctx.fill();

      // 眼白/高光
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(ex - eyeSize * 0.3, eyeY - eyeSize * 0.3, eyeSize * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
    }
  }

  // 嘴巴
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  if (isStunned) {
    // 惊訝/暈眩嘴巴
    ctx.beginPath();
    ctx.arc(0, radius * 0.25, radius * 0.15, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // 專注/微笑
    ctx.beginPath();
    ctx.arc(0, radius * 0.2, radius * 0.25, 0, Math.PI);
    ctx.stroke();
  }

  // 紅色玩家 (AI) 特徵 - 眉毛
  if (!isPlayer) {
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2;
    for (const ex of [-eyeOffset, eyeOffset]) {
      ctx.beginPath();
      ctx.moveTo(ex - eyeSize * 0.8, eyeY - eyeSize * 1.2);
      ctx.lineTo(ex + eyeSize * 0.8, eyeY - eyeSize * 1.0);
      ctx.stroke();
    }
  }
}

function drawArms(ctx: CanvasRenderingContext2D, facing: number, radius: number, color: string, isDigging: boolean) {
  const armLength = radius * 1.3;

  // 手臂顏色
  const armGradient = ctx.createLinearGradient(0, 0, Math.cos(facing) * armLength, Math.sin(facing) * armLength);
  armGradient.addColorStop(0, lightenColor(color, 0.2));
  armGradient.addColorStop(1, darkenColor(color, 0.2));

  ctx.fillStyle = armGradient;
  ctx.strokeStyle = darkenColor(color, 0.3);
  ctx.lineWidth = 1;

  // 右手臂 (主要)
  ctx.save();
  ctx.rotate(facing);

  if (isDigging) {
    // 挖雪動作 - 手臂前後擺動
    const swing = Math.sin(performance.now() / 100) * 0.5;
    ctx.beginPath();
    ctx.moveTo(radius * 0.5, -radius * 0.2);
    ctx.lineTo(radius * 0.8 + swing * 10, -radius * 0.2);
    ctx.lineTo(radius + armLength * 0.7 + swing * 15, radius * 0.3);
    ctx.lineTo(radius * 0.8 + swing * 10, radius * 0.6);
    ctx.lineTo(radius * 0.5, radius * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 鏟子/手
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(radius + armLength * 0.7 + swing * 15, radius * 0.3, radius * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 正常持球/準備姿勢
    ctx.beginPath();
    ctx.moveTo(radius * 0.5, -radius * 0.3);
    ctx.lineTo(radius + armLength * 0.5, -radius * 0.1);
    ctx.lineTo(radius + armLength * 0.5, radius * 0.3);
    ctx.lineTo(radius * 0.5, radius * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 左手臂 (次要)
  ctx.rotate(Math.PI);
  ctx.beginPath();
  ctx.moveTo(radius * 0.5, -radius * 0.2);
  ctx.lineTo(radius + armLength * 0.4, 0);
  ctx.lineTo(radius * 0.5, radius * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawSnowballIndicator(ctx: CanvasRenderingContext2D, radius: number, count: number, maxCount: number) {
  const startY = -radius - 30;
  const spacing = 14;

  for (let i = 0; i < count; i++) {
    const y = startY - i * spacing;
    const r = 6;

    // 雪球
    const gradient = ctx.createRadialGradient(-r * 0.3, y - r * 0.3, 0, 0, y, r);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.6, '#93c5fd');
    gradient.addColorStop(1, '#3b82f6');

    ctx.fillStyle = gradient;
    ctx.shadowColor = '#3b82f6';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // 高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(-r * 0.25, y - r * 0.25, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 空槽提示
  if (count < maxCount) {
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    for (let i = count; i < maxCount; i++) {
      const y = startY - i * spacing;
      ctx.beginPath();
      ctx.arc(0, y, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}

function drawStunStars(ctx: CanvasRenderingContext2D, radius: number) {
  const time = performance.now() / 200;
  for (let i = 0; i < 3; i++) {
    const angle = time + i * Math.PI * 2 / 3;
    const r = radius * 1.5 + Math.sin(time * 2 + i) * 5;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r - radius * 0.5;
    const size = 6 + Math.sin(time * 3 + i) * 2;

    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    drawStar(ctx, x, y, size, 5);
  }
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, points: number) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? size : size * 0.4;
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawHealthBar(ctx: CanvasRenderingContext2D, radius: number, health: number, maxHealth: number, isPlayer: boolean) {
  const barWidth = radius * 2.5;
  const barHeight = 5;
  const barY = -radius - 16;

  // 背景
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  roundRect(ctx, -barWidth / 2, barY, barWidth, barHeight, 3);
  ctx.fill();

  // 生命值
  const healthRatio = health / maxHealth;
  const gradient = ctx.createLinearGradient(-barWidth / 2, 0, barWidth / 2, 0);
  gradient.addColorStop(0, isPlayer ? '#22c55e' : '#ef4444');
  gradient.addColorStop(1, isPlayer ? '#16a34a' : '#dc2626');

  ctx.fillStyle = gradient;
  ctx.beginPath();
  roundRect(ctx, -barWidth / 2, barY, barWidth * healthRatio, barHeight, 3);
  ctx.fill();

  // 邊框
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  roundRect(ctx, -barWidth / 2, barY, barWidth, barHeight, 3);
  ctx.stroke();
}

function drawAimLine(ctx: CanvasRenderingContext2D, player: Player) {
  const { x, y, radius, facing, snowballs } = player;
  if (snowballs <= 0) return;

  const maxRange = 300;
  const steps = 20;

  ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x + Math.cos(facing) * (radius + 5), y + Math.sin(facing) * (radius + 5));

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const curRange = maxRange * t;
    const gravityDrop = 0; // 無重力
    const px = x + Math.cos(facing) * (radius + 5 + curRange);
    const py = y + Math.sin(facing) * (radius + 5 + curRange) + gravityDrop;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // 終點標記
  const endX = x + Math.cos(facing) * (radius + 5 + maxRange);
  const endY = y + Math.sin(facing) * (radius + 5 + maxRange);
  ctx.fillStyle = 'rgba(59, 130, 246, 0.5)';
  ctx.beginPath();
  ctx.arc(endX, endY, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  const alpha = p.life / p.maxLife;
  ctx.globalAlpha = alpha;

  if (p.type === 'hit') {
    // 撞擊火花
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (p.type === 'spark') {
    // 魔法火花
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 雪花粒子
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

function drawCountdown(ctx: CanvasRenderingContext2D, countdown: number, w: number, h: number) {
  // 半透明遮罩
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.fillRect(0, 0, w, h);

  // 數字
  const texts = ['3', '2', '1', 'GO!'];
  const index = Math.min(countdown, 3);
  const text = texts[index];

  ctx.font = 'bold 140px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#3b82f6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(59, 130, 246, 0.6)';
  ctx.shadowBlur = 80;

  ctx.fillText(text, w / 2, h / 2 - 20);

  ctx.shadowBlur = 0;
  ctx.font = '28px Inter, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('準備雪球大戰!', w / 2, h / 2 + 70);
}

function drawGameOver(ctx: CanvasRenderingContext2D, gameState: GameState, w: number, h: number) {
  const { player, ai } = gameState;
  const won = player.score > ai.score || (player.score === ai.score && player.health > ai.health);

  // 半透明遮罩
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 標題
  ctx.font = 'bold 56px "Space Grotesk", sans-serif';
  ctx.fillStyle = won ? '#22c55e' : '#ef4444';
  ctx.shadowColor = won ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)';
  ctx.shadowBlur = 60;
  ctx.fillText(won ? '勝利! 🏆' : '失敗... 😢', w / 2, h / 2 - 160);
  ctx.shadowBlur = 0;

  // 分數對比
  ctx.font = 'bold 72px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#f1f5f9';
  ctx.fillText(`${player.score}  vs  ${ai.score}`, w / 2, h / 2 - 60);

  // 詳細統計
  ctx.font = '18px Inter, sans-serif';
  ctx.fillStyle = '#94a3b8';

  ctx.fillText(
    `擊中: ${player.score}  |  被擊中: ${ai.score}  |  剩餘血量: ${player.health}/${3}`,
    w / 2, h / 2 + 40
  );

  // 重新開始提示
  ctx.font = '20px Inter, sans-serif';
  ctx.fillStyle = '#3b82f6';
  ctx.fillText('按空白鍵或點擊重新開始', w / 2, h / 2 + 100);
}

function darkenColor(hex: string, amount: number): string {
  if (hex.startsWith('#')) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.max(0, ((num >> 16) & 255) * (1 - amount));
    const g = Math.max(0, ((num >> 8) & 255) * (1 - amount));
    const b = Math.max(0, (num & 255) * (1 - amount));
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }
  return hex;
}

function lightenColor(hex: string, amount: number): string {
  if (hex.startsWith('#')) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((num >> 16) & 255) + 255 * amount);
    const g = Math.min(255, ((num >> 8) & 255) + 255 * amount);
    const b = Math.min(255, (num & 255) + 255 * amount);
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }
  return hex;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}

function formatTime(seconds: number): string {
  return Math.max(0, Math.ceil(seconds)).toString();
}

function GameSnowballFight({ onScore }: GameProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [playerName, setPlayerName] = useState('');
  const [showNameInput, setShowNameInput] = useState(true);

  const {
    state,
    status,
    countdown,
    start,
    onKeyDown,
    onKeyUp,
    onMouseDown,
    onMouseUp,
    onMouseMove,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    canvasRef,
  } = useGameSnowballFight({
    difficulty,
    onGameOver: (info: SnowballFightEndInfo) => {
      const result: GameResult = {
        score: info.score,
        durationSec: info.durationSec,
        metadata: {
          playerScore: info.playerScore,
          aiScore: info.aiScore,
          playerHits: info.playerHits,
          aiHits: info.aiHits,
          snowballsThrown: info.snowballsThrown,
          snowballsHit: info.snowballsHit,
          accuracy: info.accuracy,
          difficulty,
          won: info.won,
        },
      };
      onScore(result);
    },
  });

  // 以 ref 持有最新狀態，讓繪製循環只啟動一次、永遠畫最新一幀
  const stateRef = useRef(state);
  const statusRef = useRef(status);
  const countdownRef = useRef(countdown);
  stateRef.current = state;
  statusRef.current = status;
  countdownRef.current = countdown;

  // Canvas 繪製 (單一 rAF 循環，卸載時取消)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const render = () => {
      const s = stateRef.current;
      drawFrame(ctx, s, statusRef.current, countdownRef.current, s.screenShake, LOGICAL_W, LOGICAL_H);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [canvasRef]);

  const handleStart = useCallback(() => {
    if (showNameInput) {
      if (!playerName.trim()) return;
      setShowNameInput(false);
    }
    start();
  }, [showNameInput, playerName, start]);

  // 鍵盤支援：視窗層級監聽，不需先點選畫布即可操作
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return; // 名稱輸入框內可正常輸入空白鍵
      if (e.code === 'Space') {
        e.preventDefault();
        if (statusRef.current === 'idle' || statusRef.current === 'over') handleStart();
        return;
      }
      onKeyDown(e as unknown as React.KeyboardEvent);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      onKeyUp(e as unknown as React.KeyboardEvent);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleStart, onKeyDown, onKeyUp]);

  const getStatusText = () => {
    switch (status) {
      case 'idle': return '按空白鍵或按下方按鈕開始';
      case 'countdown': return `準備開始... ${countdown > 0 ? countdown : 'GO!'}`;
      case 'playing': return `剩餘時間: ${formatTime(state.timeLeft)}s  |  分數: ${state.player.score} vs ${state.ai.score}`;
      case 'over': return state.player.score >= state.ai.score ? '勝利! 🏆' : '失敗... 再試一次';
      default: return '';
    }
  };

  const getButtonText = () => {
    if (showNameInput) return '設定名稱並開始';
    switch (status) {
      case 'idle': return '開始遊戲';
      case 'countdown': return '遊戲中...';
      case 'playing': return '重新開始';
      case 'over': return '再玩一次';
      default: return '開始';
    }
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-blue-600 dark:text-blue-400">雪球大戰 ❄️</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Roblox 風格 · 挖雪球 (Shift) · 瞄準滑鼠丟擲 (左鍵) · WASD 移動 · 擊敗 AI 獲勝
          </p>
        </div>
        <div className="flex gap-2">
          <div className="rounded-lg bg-blue-100 dark:bg-blue-900/30 px-3 py-2 text-center min-w-[80px]">
            <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">時間</div>
            <div className="text-xl font-bold text-blue-700 dark:text-blue-300 tabular-nums font-mono">
              {formatTime(state.timeLeft)}s
            </div>
          </div>
          <div className="rounded-lg bg-blue-100 dark:bg-blue-900/30 px-3 py-2 text-center min-w-[80px]">
            <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">分數</div>
            <div className="text-xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">
              {state.player.score} : {state.ai.score}
            </div>
          </div>
          <div className="rounded-lg bg-blue-100 dark:bg-blue-900/30 px-3 py-2 text-center min-w-[80px]">
            <div className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">血量</div>
            <div className="text-xl font-bold text-red-600 dark:text-red-400 tabular-nums">
              {state.player.health} ❤️
            </div>
          </div>
        </div>
      </div>

      {/* Difficulty Selector */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">難度：</span>
        <div className="flex gap-2" role="radiogroup" aria-label="選擇難度">
          {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
            <button
              key={d}
              onClick={() => setDifficulty(d)}
              className={`rounded-lg px-4 py-2 text-sm font-bold transition-all duration-150 min-w-[80px] ${
                difficulty === d
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-blue-100 dark:hover:bg-blue-900/30'
              }`}
              role="radio"
              aria-checked={difficulty === d}
            >
              {DIFFICULTY_NAMES[d]}
            </button>
          ))}
        </div>
      </div>

      {/* Player Name Input / Game Status */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {showNameInput ? (
          <div className="flex items-center gap-2 flex-1">
            <label htmlFor="playerName" className="text-sm text-muted-foreground whitespace-nowrap">
              玩家名稱：
            </label>
            <input
              id="playerName"
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value.slice(0, 10))}
              maxLength={10}
              placeholder="最多 10 字"
              className="flex-1 max-w-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
          </div>
        ) : (
          <span className="text-sm text-muted-foreground font-mono">{getStatusText()}</span>
        )}
        <button
          onClick={handleStart}
          disabled={showNameInput && !playerName.trim()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {getButtonText()}
        </button>
      </div>

      {/* Controls Hint */}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground bg-gray-100 dark:bg-gray-800 rounded-lg px-3 py-2">
        <kbd className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700">WASD</kbd> 移動
        <kbd className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700">Shift</kbd> 挖雪球
        <kbd className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700">滑鼠</kbd> 瞄準
        <kbd className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700">左鍵</kbd> 丟雪球
        <kbd className="px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-700">Space</kbd> 開始/重開
      </div>

      {/* Game Canvas Area */}
      <div
        className="relative touch-none select-none rounded-lg bg-slate-900/50 border border-slate-700/50"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        role="application"
        aria-label="雪球大戰遊戲畫面"
        style={{ aspectRatio: '1 / 1', width: '100%' }}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full rounded-lg"
          width={LOGICAL_W}
          height={LOGICAL_H}
          onMouseDown={onMouseDown}
          onMouseUp={onMouseUp}
          onMouseMove={onMouseMove}
          tabIndex={0}
        />

        {/* 操作提示覆蓋層 */}
        {status === 'playing' && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-blue-300/80 pointer-events-none animate-pulse">
            WASD 移動 · Shift 挖雪球 · 滑鼠瞄準左鍵丟擲
          </div>
        )}
      </div>

      {/* Mobile on-screen hint */}
      <div className="sm:hidden text-center text-xs text-muted-foreground py-2">
        觸控: 拖曳移動 · 點擊角色附近挖雪 · 點擊遠處丟雪球
      </div>
    </div>
  );
}

/**
 * 伺服器端分數驗證
 */
export const validate: GameValidator = (result) => {
  if (!Number.isInteger(result.score) || result.score < 0) {
    return { ok: false, reason: 'Score must be a non-negative integer' };
  }

  const metadata = result.metadata || {};
  const playerScore = metadata.playerScore as number;
  const aiScore = metadata.aiScore as number;
  const playerHits = metadata.playerHits as number;
  const aiHits = metadata.aiHits as number;
  const snowballsThrown = metadata.snowballsThrown as number;
  const snowballsHit = metadata.snowballsHit as number;
  const accuracy = metadata.accuracy as number;
  const difficulty = metadata.difficulty as Difficulty;

  // 基本檢查
  if (typeof playerScore !== 'number' || playerScore < 0) {
    return { ok: false, reason: 'Invalid player score' };
  }
  if (typeof aiScore !== 'number' || aiScore < 0) {
    return { ok: false, reason: 'Invalid AI score' };
  }
  if (typeof playerHits !== 'number' || playerHits < 0) {
    return { ok: false, reason: 'Invalid player hits' };
  }
  if (typeof aiHits !== 'number' || aiHits < 0) {
    return { ok: false, reason: 'Invalid AI hits' };
  }
  if (typeof snowballsThrown !== 'number' || snowballsThrown < 0) {
    return { ok: false, reason: 'Invalid snowballs thrown' };
  }
  if (typeof snowballsHit !== 'number' || snowballsHit < 0) {
    return { ok: false, reason: 'Invalid snowballs hit' };
  }
  if (snowballsHit > snowballsThrown) {
    return { ok: false, reason: 'Hits cannot exceed throws' };
  }
  if (typeof accuracy !== 'number' || accuracy < 0 || accuracy > 100) {
    return { ok: false, reason: 'Invalid accuracy' };
  }
  if (!difficulty || !DIFFICULTY_CONFIG[difficulty]) {
    return { ok: false, reason: 'Invalid difficulty' };
  }

  // 驗證準確率
  const expectedAccuracy = snowballsThrown > 0 ? (snowballsHit / snowballsThrown) * 100 : 0;
  if (Math.abs(accuracy - expectedAccuracy) > 1) {
    return { ok: false, reason: 'Accuracy does not match hits/throws' };
  }

  // 合理上限檢查
  const maxPossibleScore = 10 * 100 + 500 + 3 * 50; // 10勝 * 100 + 勝利獎勵500 + 滿血獎勵150
  if (result.score > maxPossibleScore) {
    return { ok: false, reason: 'Score exceeds plausible maximum' };
  }

  return { ok: true };
};

const GSnowballFight: GameAdapter = {
  id: 'snowball-fight',
  name: '雪球大戰',
  description: 'Roblox 風格封閉場地，挖雪球瞄準丟擲擊敗 AI 對手',
  icon: '❄️',
  category: 'action',
  Component: GameSnowballFight,
  validate,
};

export default GSnowballFight;