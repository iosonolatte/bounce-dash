/**
 * js/ui.js - UI 层
 * 开始界面、分数显示、游戏结束面板、道具提示
 * 全部 Canvas 绘制，无外部依赖
 */
export class UI {
  constructor(designWidth, designHeight) {
    this.dw = designWidth;
    this.dh = designHeight;

    // 动画状态
    this.titleBob = 0;
    this.startButtonPulse = 0;
    this.gameOverAlpha = 0;
    this.comboTextAlpha = 0;
    this.comboTextScale = 0;
    this.lastComboText = '';
    this.lastComboTimer = 0;

    // 震动提示标记
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
  }

  /** 更新动画 */
  update() {
    this.titleBob += 0.04;
    this.startButtonPulse += 0.06;
    if (this.gameOverAlpha < 1) this.gameOverAlpha += 0.05;
    if (this.lastComboTimer > 0) {
      this.lastComboTimer--;
      this.comboTextAlpha = Math.min(1, this.lastComboTimer / 30);
      this.comboTextScale = 1 + (1 - this.lastComboTimer / 30) * 0.5;
    } else {
      this.comboTextAlpha = 0;
    }
    if (this.shakeTimer > 0) this.shakeTimer--;
  }

  /** 显示 combo 文字 */
  showCombo(text) {
    this.lastComboText = text;
    this.lastComboTimer = 60;
    this.comboTextAlpha = 1;
    this.comboTextScale = 1;
  }

  /** 触发屏幕震动 */
  triggerShake(intensity = 8) {
    this.shakeTimer = 10;
    this.shakeIntensity = intensity;
  }

  /** 绘制开始界面 */
  drawStartScreen(ctx) {
    ctx.save();

    // 半透明遮罩
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, this.dw, this.dh);

    // 标题
    const titleY = this.dh * 0.22 + Math.sin(this.titleBob) * 10;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 72px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('弹跳冲刺', this.dw / 2, titleY);

    // 副标题
    ctx.fillStyle = '#90CAF9';
    ctx.font = '26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('BOUNCE DASH', this.dw / 2, titleY + 50);

    // 角色预览
    this._drawPreviewCharacter(ctx, this.dw / 2, this.dh * 0.42);

    // 操作提示
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('按住屏幕蓄力 · 松开跳跃', this.dw / 2, this.dh * 0.58);
    ctx.fillText('躲避障碍物，挑战最高分！', this.dw / 2, this.dh * 0.63);

    // 开始按钮
    const btnY = this.dh * 0.73;
    const pulse = Math.sin(this.startButtonPulse) * 5;
    ctx.fillStyle = '#FF6B6B';
    this._roundRect(ctx, this.dw / 2 - 140, btnY - 35, 280, 70 + pulse, 18);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('点击开始', this.dw / 2, btnY + 10);

    // 底部版本信息
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('v1.0  |  微信小游戏', this.dw / 2, this.dh * 0.9);

    ctx.restore();
  }

  /** 绘制预览角色 */
  _drawPreviewCharacter(ctx, cx, cy) {
    const w = 80, h = 90;
    const x = cx - w / 2, y = cy - h / 2;

    ctx.fillStyle = '#FF6B6B';
    this._roundRect(ctx, x, y, w, h, 12);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(x + 8, y + 8, w - 16, h / 3);

    // 眼睛
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x + w * 0.3, y + h * 0.3, w * 0.18, 0, Math.PI * 2);
    ctx.arc(x + w * 0.7, y + h * 0.3, w * 0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2C3E50';
    ctx.beginPath();
    ctx.arc(x + w * 0.3 + 2, y + h * 0.3 + 1, w * 0.09, 0, Math.PI * 2);
    ctx.arc(x + w * 0.7 + 2, y + h * 0.3 + 1, w * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2C3E50';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.6, 12, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }

  /** 绘制 HUD（游戏进行中的分数等） */
  drawHUD(ctx, score, combo, hasMagnet, hasInvincible) {
    ctx.save();

    // 分数 — 左上角
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    ctx.fillText(`${Math.floor(score)}`, 40, 80);
    ctx.shadowBlur = 0;

    // Combo 提示
    if (combo > 1) {
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 24px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(`COMBO x${combo}`, 40, 115);
    }

    // 道具状态图标
    let itemY = 150;
    if (hasInvincible) {
      ctx.fillStyle = '#FFD700';
      ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('✨ 无敌', this.dw - 40, itemY);
      itemY += 35;
    }
    if (hasMagnet) {
      ctx.fillStyle = '#E91E63';
      ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('🧲 磁铁', this.dw - 40, itemY);
    }

    ctx.restore();
  }

  /** 绘制 Combo 弹出文字 */
  drawComboText(ctx) {
    if (this.comboTextAlpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = this.comboTextAlpha;
    ctx.fillStyle = '#FFD700';
    ctx.font = `bold ${Math.floor(36 * this.comboTextScale)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 6;
    ctx.fillText(this.lastComboText, this.dw / 2, this.dh * 0.35);
    ctx.restore();
  }

  /** 绘制游戏结束面板 */
  drawGameOver(ctx, score, highScore) {
    ctx.save();

    // 遮罩渐入
    const alpha = Math.min(this.gameOverAlpha, 0.7);
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    ctx.fillRect(0, 0, this.dw, this.dh);

    // 面板（略微加高容纳两个按钮）
    const panelW = 500, panelH = 500;
    const panelX = (this.dw - panelW) / 2;
    const panelY = (this.dh - panelH) / 2 - 40;

    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    this._roundRect(ctx, panelX, panelY, panelW, panelH, 24);
    ctx.fill();

    // GAME OVER 标题
    ctx.fillStyle = '#E74C3C';
    ctx.font = 'bold 48px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('游戏结束', this.dw / 2, panelY + 80);

    // 分数
    ctx.fillStyle = '#333333';
    ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('本次得分', this.dw / 2, panelY + 150);
    ctx.fillStyle = '#FF6B6B';
    ctx.font = 'bold 64px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${Math.floor(score)}`, this.dw / 2, panelY + 210);

    // 最高分
    ctx.fillStyle = '#999999';
    ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`最高分: ${Math.floor(highScore)}`, this.dw / 2, panelY + 255);

    // 两个并列按钮
    const btnY = panelY + 290;
    const btnW = 210;
    const btnH = 64;
    const gap = 20;
    const leftBtnX = this.dw / 2 - btnW - gap / 2;
    const rightBtnX = this.dw / 2 + gap / 2;

    // 「再来一次」按钮（左侧）
    ctx.fillStyle = '#FF6B6B';
    this._roundRect(ctx, leftBtnX, btnY, btnW, btnH, 16);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('再来一次', leftBtnX + btnW / 2, btnY + 42);

    // 「排行榜」按钮（右侧）
    ctx.fillStyle = '#42A5F5';
    this._roundRect(ctx, rightBtnX, btnY, btnW, btnH, 16);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('排行榜', rightBtnX + btnW / 2, btnY + 42);

    // 底部提示
    ctx.fillStyle = '#B0BEC5';
    ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('轻触任意位置重试', this.dw / 2, btnY + 100);

    ctx.restore();

    // 返回按钮区域供点击检测
    return {
      retryBtn:  { x: leftBtnX,  y: btnY, width: btnW, height: btnH },
      leaderBtn: { x: rightBtnX, y: btnY, width: btnW, height: btnH },
    };
  }

  /** 绘制圆角矩形 */
  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
}
