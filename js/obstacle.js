/**
 * js/obstacle.js - 障碍物管理类
 * 三类障碍物：尖刺(Spike)、移动墙(Wall)、飞弹(Missile)
 * 从右侧生成，向左移动；支持难度递增
 */
export class Obstacle {
  /**
   * @param {'spike'|'wall'|'missile'} type 障碍物类型
   * @param {number} x 初始x坐标
   * @param {number} y 初始y坐标
   * @param {number} groundY 地面Y坐标
   */
  constructor(type, x, y, groundY) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.groundY = groundY;
    this.passed = false; // 是否已被玩家越过（用于计分）

    // 各类型专属参数
    switch (type) {
      case 'spike':
        this.width = 45;
        this.height = 55 + Math.random() * 50;
        this.color = '#E74C3C';
        break;
      case 'wall':
        this.width = 35;
        this.height = 90 + Math.random() * 80;
        this.y = groundY - this.height;
        // 移动墙上下浮动参数
        this.floatBase = this.y;
        this.floatSpeed = 0.02 + Math.random() * 0.04;
        this.floatRange = 30 + Math.random() * 60;
        this.floatOffset = Math.random() * Math.PI * 2;
        this.color = '#9B59B6';
        break;
      case 'missile':
        this.width = 28;
        this.height = 16;
        // 飞弹在空中随机高度
        this.y = groundY - 180 - Math.random() * 250;
        this.vy = (Math.random() - 0.5) * 2; // 自身垂直速度
        this.color = '#F39C12';
        this.trailParticles = [];
        break;
    }
  }

  /** 每帧更新位置 */
  update(speed) {
    this.x -= speed;

    switch (this.type) {
      case 'wall':
        // 上下浮动
        this.floatOffset += this.floatSpeed;
        this.y = this.floatBase + Math.sin(this.floatOffset) * this.floatRange;
        break;
      case 'missile':
        // 自身垂直运动 + 尾焰粒子
        this.vy += (Math.random() - 0.5) * 0.3;
        this.y += this.vy;
        this.trailParticles.push({ x: this.x + this.width, y: this.y + this.height / 2, alpha: 0.8 });
        for (let i = this.trailParticles.length - 1; i >= 0; i--) {
          this.trailParticles[i].x -= speed * 0.3;
          this.trailParticles[i].alpha -= 0.05;
          if (this.trailParticles[i].alpha <= 0) this.trailParticles.splice(i, 1);
        }
        break;
    }
  }

  /** 获取碰撞矩形 */
  getHitbox() {
    let margin = this.type === 'spike' ? 5 : 3;
    return {
      x: this.x + margin,
      y: this.y + margin,
      width: this.width - margin * 2,
      height: this.height - margin * 2,
    };
  }

  /** 是否完全离开屏幕左侧 */
  isOffScreen() {
    return this.x + this.width < -50;
  }

  /** 绘制障碍物 */
  draw(ctx) {
    ctx.save();
    switch (this.type) {
      case 'spike': this._drawSpike(ctx); break;
      case 'wall': this._drawWall(ctx); break;
      case 'missile': this._drawMissile(ctx); break;
    }
    ctx.restore();
  }

  /** 绘制尖刺 */
  _drawSpike(ctx) {
    const cx = this.x + this.width / 2;
    const top = this.y;
    const bottom = this.y + this.height;

    // 三角形尖刺
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.moveTo(this.x, bottom);
    ctx.lineTo(cx, top);
    ctx.lineTo(this.x + this.width, bottom);
    ctx.closePath();
    ctx.fill();

    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.moveTo(this.x + 5, bottom);
    ctx.lineTo(cx, top + 10);
    ctx.lineTo(cx + 5, bottom);
    ctx.closePath();
    ctx.fill();

    // 底部矩形基座
    ctx.fillStyle = '#C0392B';
    ctx.fillRect(this.x - 3, bottom - 8, this.width + 6, 8);
  }

  /** 绘制移动墙 */
  _drawWall(ctx) {
    // 主体
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x, this.y, this.width, this.height);

    // 边框
    ctx.strokeStyle = '#8E44AD';
    ctx.lineWidth = 2;
    ctx.strokeRect(this.x, this.y, this.width, this.height);

    // 危险条纹
    const stripeCount = Math.floor(this.height / 20);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    for (let i = 0; i < stripeCount; i++) {
      if (i % 2 === 0) {
        ctx.fillRect(this.x, this.y + i * 20, this.width, 10);
      }
    }

    // 箭头标识
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    const acx = this.x + this.width / 2;
    const acy = this.y + 15;
    ctx.moveTo(acx, acy - 8);
    ctx.lineTo(acx - 6, acy + 8);
    ctx.lineTo(acx + 6, acy + 8);
    ctx.closePath();
    ctx.fill();
  }

  /** 绘制飞弹 */
  _drawMissile(ctx) {
    // 尾焰粒子
    for (const p of this.trailParticles) {
      ctx.fillStyle = `rgba(243,156,18,${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 弹体
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.moveTo(this.x + this.width, this.y + this.height / 2); // 尖端
    ctx.lineTo(this.x, this.y);
    ctx.lineTo(this.x, this.y + this.height);
    ctx.closePath();
    ctx.fill();

    // 弹体尾部
    ctx.fillStyle = '#E67E22';
    ctx.fillRect(this.x - 4, this.y + 2, 6, this.height - 4);

    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(this.x + this.width * 0.4, this.y + this.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 障碍物生成管理器 */
export class ObstacleManager {
  constructor(designWidth, designHeight) {
    this.designWidth = designWidth;
    this.designHeight = designHeight;
    this.groundY = designHeight * 0.78;
    this.obstacles = [];
    this.spawnTimer = 0;
    this.spawnInterval = 135;     // 基础生成间隔(帧)，增大50%
    this.minSpawnInterval = 50;   // 最快生成间隔
    this.difficultyLevel = 0;
    this.spawnDistance = 350;     // 障碍物之间最小间距
  }

  /** 重置 */
  reset() {
    this.obstacles = [];
    this.spawnTimer = 0;
    this.spawnInterval = 135;
    this.difficultyLevel = 0;
  }

  /** 根据难度获取当前生成间隔 */
  _getSpawnInterval() {
    return Math.max(this.minSpawnInterval, this.spawnInterval - this.difficultyLevel * 3);
  }

  /** 根据难度和游戏时间决定障碍物类型 */
  _pickType(gameTime) {
    // 前10秒（约600帧）只出尖刺，让新手适应操作
    if (gameTime < 600) return 'spike';

    const r = Math.random();
    if (this.difficultyLevel < 5) {
      // 初期以尖刺为主
      return r < 0.7 ? 'spike' : 'wall';
    } else if (this.difficultyLevel < 12) {
      // 中期引入飞弹
      if (r < 0.45) return 'spike';
      if (r < 0.8) return 'wall';
      return 'missile';
    } else {
      // 后期均衡
      if (r < 0.35) return 'spike';
      if (r < 0.65) return 'wall';
      return 'missile';
    }
  }

  /** 生成新障碍物 */
  _spawn(gameSpeed, gameTime) {
    const type = this._pickType(gameTime);
    const x = this.designWidth + 100; // 屏幕右侧100px提前可见，不突然闪现
    let y = 0;

    switch (type) {
      case 'spike':
        y = this.groundY - 55; // 默认高度，constructor 里会随机
        break;
      case 'wall':
        y = 0; // constructor 里计算
        break;
      case 'missile':
        y = 0; // constructor 里计算
        break;
    }

    // 检查与最后一个障碍物的间距
    if (this.obstacles.length > 0) {
      const last = this.obstacles[this.obstacles.length - 1];
      if (last.x + last.width > x - this.spawnDistance) {
        return; // 太近，不生成
      }
    }

    const obs = new Obstacle(type, x, y, this.groundY);
    this.obstacles.push(obs);
  }

  /** 更新所有障碍物 */
  update(gameSpeed, gameTime) {
    // 更新难度（基于当前速度）
    this.difficultyLevel = Math.floor((gameSpeed - 5) / 0.8);

    // 生成计时
    this.spawnTimer++;
    const interval = this._getSpawnInterval();
    if (this.spawnTimer >= interval) {
      this.spawnTimer = 0;
      this._spawn(gameSpeed, gameTime);
    }

    // 更新每个障碍物
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      this.obstacles[i].update(gameSpeed);
      if (this.obstacles[i].isOffScreen()) {
        this.obstacles.splice(i, 1);
      }
    }
  }

  /** 碰撞检测：角色与所有障碍物 */
  checkCollision(playerHitbox) {
    for (const obs of this.obstacles) {
      const ohb = obs.getHitbox();
      if (this._rectCollide(playerHitbox, ohb)) {
        return obs;
      }
    }
    return null;
  }

  /** AABB 矩形碰撞检测 */
  _rectCollide(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  /** 绘制所有障碍物 */
  draw(ctx) {
    for (const obs of this.obstacles) {
      obs.draw(ctx);
    }
  }
}
