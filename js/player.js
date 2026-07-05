/**
 * js/player.js - 角色类
 * 几何体角色：绘制、蓄力跳跃物理、碰撞检测
 * 手感参考跳一跳：按住蓄力，松手跳跃
 */
export class Player {
  constructor(designWidth, designHeight) {
    // 设计坐标系下的位置（地面x在左侧1/3处）
    this.x = designWidth / 3;
    this.y = 0; // 动态计算：站在地面上
    this.width = 60;
    this.height = 70;
    this.groundY = designHeight * 0.78; // 地面线高度

    // 物理状态
    this.vy = 0;            // 垂直速度
    this.gravity = 0.55;    // 重力加速度
    this.isJumping = false; // 是否在空中
    this.jumpStartY = 0;

    // 蓄力系统
    this.isCharging = false; // 是否按住蓄力
    this.chargeTime = 0;     // 蓄力时间(帧数)
    this.maxChargeTime = 20; // 最大蓄力帧数（约0.33秒，快速响应）
    this.minJumpPower = 9;   // 最小跳跃初速度（确保能越过最低55px尖刺）
    this.maxJumpPower = 16;  // 最大跳跃初速度

    // 视觉效果
    this.color = '#FF6B6B';   // 主体颜色（珊瑚红）
    this.eyeColor = '#FFFFFF';
    this.rotation = 0;        // 空中旋转角度
    this.trail = [];          // 尾迹粒子

    // 状态
    this.alive = true;
    this.invincible = false;
    this.invincibleTimer = 0;

    // 初始化位置
    this.y = this.groundY - this.height;
  }

  /** 重置角色状态 */
  reset() {
    this.y = this.groundY - this.height;
    this.vy = 0;
    this.isJumping = false;
    this.isCharging = false;
    this.chargeTime = 0;
    this.rotation = 0;
    this.alive = true;
    this.invincible = false;
    this.invincibleTimer = 0;
    this.trail = [];
  }

  /** 每帧更新 */
  update(gameSpeed) {
    if (!this.alive) return;

    // 无敌计时
    if (this.invincible) {
      this.invincibleTimer--;
      if (this.invincibleTimer <= 0) {
        this.invincible = false;
      }
    }

    // 蓄力状态
    if (this.isCharging && !this.isJumping) {
      this.chargeTime = Math.min(this.chargeTime + 1, this.maxChargeTime);
      // 蓄力时角色微微下压
      const squish = (this.chargeTime / this.maxChargeTime) * 8;
      this.y = this.groundY - this.height + squish;
      return;
    }

    // 跳跃物理
    if (this.isJumping) {
      this.vy += this.gravity;
      this.y += this.vy;

      // 旋转效果
      this.rotation += 0.08;

      // 尾迹
      if (Math.random() < 0.5) {
        this.trail.push({
          x: this.x + this.width / 2,
          y: this.y + this.height,
          alpha: 0.6,
          size: 3 + Math.random() * 4,
        });
      }

      // 落地检测
      const footY = this.y + this.height;
      if (footY >= this.groundY) {
        this.y = this.groundY - this.height;
        this.vy = 0;
        this.isJumping = false;
        this.rotation = 0;
        this.chargeTime = 0;
        // 落地粒子效果标记
        this.landingEffect = true;
      }
    }

    // 更新尾迹
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].alpha -= 0.04;
      this.trail[i].size -= 0.1;
      if (this.trail[i].alpha <= 0) this.trail.splice(i, 1);
    }
  }

  /** 开始蓄力（触摸按下） */
  startCharge() {
    if (!this.alive) return;
    if (!this.isJumping) {
      this.isCharging = true;
      this.chargeTime = 0;
    }
  }

  /** 释放跳跃（触摸松开） */
  releaseJump() {
    if (!this.alive) return;
    if (this.isCharging && !this.isJumping) {
      const t = this.chargeTime / this.maxChargeTime;
      // 非线性映射：蓄力越久回报递减
      const power = this.minJumpPower + (this.maxJumpPower - this.minJumpPower) * Math.sqrt(t);
      this.vy = -power;
      this.isJumping = true;
      this.isCharging = false;
      this.chargeTime = 0;
    }
  }

  /** 激活无敌状态 */
  activateInvincible(duration = 90) {
    this.invincible = true;
    this.invincibleTimer = duration;
  }

  /** 获取角色碰撞矩形（略小于视觉尺寸，友好判定） */
  getHitbox() {
    const margin = 12; // 碰撞宽容度：hitbox 缩小约20%，新手更友好
    return {
      x: this.x + margin,
      y: this.y + margin,
      width: this.width - margin * 2,
      height: this.height - margin * 2,
    };
  }

  /** 绘制角色 */
  draw(ctx) {
    if (!this.alive) return;

    ctx.save();

    // 无敌闪烁效果
    if (this.invincible && Math.floor(this.invincibleTimer / 6) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // 尾迹
    for (const t of this.trail) {
      ctx.globalAlpha = t.alpha;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = this.invincible ? 0.5 : 1;

    // 主体 — 带倒角的方形
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;

    ctx.translate(cx, cy);
    if (this.isJumping) ctx.rotate(this.rotation);
    ctx.translate(-cx, -cy);

    // 身体
    ctx.fillStyle = this.color;
    this._roundRect(ctx, this.x, this.y, this.width, this.height, 10);
    ctx.fill();

    // 阴影/高光
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(this.x + 6, this.y + 6, this.width - 12, this.height / 3);

    // 眼睛
    const eyeY = this.y + this.height * 0.3;
    const eyeSize = this.width * 0.18;
    ctx.fillStyle = this.eyeColor;
    ctx.beginPath();
    ctx.arc(this.x + this.width * 0.3, eyeY, eyeSize, 0, Math.PI * 2);
    ctx.arc(this.x + this.width * 0.7, eyeY, eyeSize, 0, Math.PI * 2);
    ctx.fill();

    // 瞳孔
    ctx.fillStyle = '#2C3E50';
    ctx.beginPath();
    ctx.arc(this.x + this.width * 0.3 + 2, eyeY + 1, eyeSize * 0.5, 0, Math.PI * 2);
    ctx.arc(this.x + this.width * 0.7 + 2, eyeY + 1, eyeSize * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // 嘴（空中时 O 形）
    ctx.strokeStyle = '#2C3E50';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (this.isJumping) {
      ctx.arc(this.x + this.width / 2, this.y + this.height * 0.65, 8, 0, Math.PI * 2);
    } else {
      ctx.arc(this.x + this.width / 2, this.y + this.height * 0.6, 10, 0.1 * Math.PI, 0.9 * Math.PI);
    }
    ctx.stroke();

    // 蓄力指示器
    if (this.isCharging && !this.isJumping) {
      const pct = this.chargeTime / this.maxChargeTime;
      ctx.strokeStyle = `rgba(255,255,255,${0.3 + pct * 0.7})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.x + this.width / 2, this.y + this.height - 5, 20, 0, Math.PI * 2 * pct);
      ctx.stroke();
    }

    ctx.restore();
  }

  /** Canvas 绘制圆角矩形 */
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
