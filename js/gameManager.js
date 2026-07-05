/**
 * js/gameManager.js - 游戏主循环、状态管理、分数系统、难度递增
 * 道具系统（无敌/磁铁）、金币系统、粒子特效、音效预留接口
 */
import { Player } from './player.js';
import { ObstacleManager } from './obstacle.js';
import { Background } from './background.js';
import { UI } from './ui.js';

/** 游戏状态枚举 */
const STATE = {
  START: 'start',
  PLAYING: 'playing',
  GAMEOVER: 'gameover',
};

export class GameManager {
  constructor(ctx, layout, designWidth, designHeight, leaderboard) {
    this.ctx = ctx;
    this.layout = layout;
    this.dw = designWidth;
    this.dh = designHeight;
    this.groundY = designHeight * 0.78;

    // 子模块
    this.player = new Player(designWidth, designHeight);
    this.obstacleManager = new ObstacleManager(designWidth, designHeight);
    this.background = new Background(designWidth, designHeight);
    this.ui = new UI(designWidth, designHeight);
    this.leaderboard = leaderboard;

    // 游戏状态
    this.state = STATE.START;
    this.score = 0;
    this.highScore = this._loadHighScore();
    this.leaderboardVisible = false;
    this.gameOverBtns = null;  // Game Over 面板按钮区域缓存

    // 初始化云存储（确保排行榜可用）
    this._initCloudStorage();

    // 速度系统
    this.baseSpeed = 3.5;  // 初始速度降低30%，新手友好
    this.gameSpeed = this.baseSpeed;
    this.maxSpeed = 12;    // 最大速度略微降低

    // 连击系统
    this.combo = 0;
    this.obstaclesPassed = 0;

    // 金币系统
    this.coins = [];
    this.coinSpawnTimer = 0;
    this.coinSpawnInterval = 60;

    // 道具系统
    this.powerUps = [];
    this.powerUpSpawnTimer = 0;
    this.powerUpSpawnInterval = 300;
    this.hasMagnet = false;
    this.magnetTimer = 0;

    // 粒子系统
    this.particles = [];

    // 帧计数
    this.frameCount = 0;

    // 触摸状态
    this.touchActive = false;

    // 音效管理器（预留）
    this.sound = new SoundManager();

    // 性能优化：requestAnimationFrame ID
    this.rafId = null;
    this.lastTime = 0;
  }

  /** 启动游戏 */
  start() {
    this._bindEvents();
    this._loop(0);
  }

  /** 主游戏循环 */
  _loop(timestamp) {
    // 计算 deltaTime（限制最大 33ms，防止切后台后跳帧）
    let dt = this.lastTime ? timestamp - this.lastTime : 16;
    dt = Math.min(dt, 33);
    this.lastTime = timestamp;

    this._update(dt);
    this._render();
    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  /** 每帧更新 */
  _update(dt) {
    this.ui.update();

    // 震动衰减
    if (this.ui.shakeTimer <= 0) {
      this.ui.shakeIntensity = 0;
    }

    if (this.state === STATE.PLAYING) {
      this.frameCount++;

      // 难度递增：速度逐渐加快（放缓曲线，约20秒提升1单位）
      this.gameSpeed = Math.min(
        this.maxSpeed,
        this.baseSpeed + this.frameCount / 1200
      );

      // 更新背景
      this.background.update(this.gameSpeed);

      // 更新角色
      this.player.update(this.gameSpeed);

      // 更新障碍物（传入游戏帧数用于阶段判断）
      this.obstacleManager.update(this.gameSpeed, this.frameCount);

      // 更新道具
      this._updatePowerUps();

      // 更新金币
      this._updateCoins();

      // 更新粒子
      this._updateParticles();

      // 磁铁计时
      if (this.hasMagnet) {
        this.magnetTimer--;
        if (this.magnetTimer <= 0) this.hasMagnet = false;
      }

      // 检测通过障碍物（用于连击）
      this._checkPassedObstacles();

      // 碰撞检测
      if (!this.player.invincible) {
        const hitObs = this.obstacleManager.checkCollision(this.player.getHitbox());
        if (hitObs) {
          this._onPlayerDeath();
          return;
        }
      }

      // 金币碰撞检测
      this._checkCoinCollision();

      // 道具碰撞检测
      this._checkPowerUpCollision();

      // 分数按距离累计
      this.score += this.gameSpeed * 0.1;
    } else if (this.state === STATE.START) {
      // 开始界面也滚动背景
      this.background.update(1.5);
    }
  }

  /** 渲染 */
  _render() {
    const ctx = this.ctx;

    // 清屏
    ctx.clearRect(0, 0, this.layout.width, this.layout.height);
    ctx.save();

    // 应用设计分辨率缩放
    ctx.translate(this.layout.offsetX, this.layout.offsetY);
    ctx.scale(this.layout.scale, this.layout.scale);

    // 震动偏移
    let shakeX = 0, shakeY = 0;
    if (this.ui.shakeTimer > 0 && this.ui.shakeIntensity > 0) {
      const i = this.ui.shakeIntensity * (this.ui.shakeTimer / 10);
      shakeX = (Math.random() - 0.5) * i * 2;
      shakeY = (Math.random() - 0.5) * i * 2;
      ctx.translate(shakeX, shakeY);
    }

    // 绘制背景
    this.background.draw(ctx);

    // 绘制道具
    for (const pu of this.powerUps) pu.draw(ctx);

    // 绘制金币
    for (const coin of this.coins) coin.draw(ctx, this.frameCount);

    // 绘制粒子
    for (const p of this.particles) p.draw(ctx);

    // 绘制障碍物
    this.obstacleManager.draw(ctx);

    // 绘制角色
    this.player.draw(ctx);

    // 绘制 UI
    if (this.state === STATE.START) {
      this.ui.drawStartScreen(ctx);
    } else if (this.state === STATE.PLAYING) {
      this.ui.drawHUD(ctx, this.score, this.combo, this.hasMagnet, this.player.invincible);
      this.ui.drawComboText(ctx);
    } else if (this.state === STATE.GAMEOVER) {
      if (this.leaderboardVisible) {
        // 排行榜模式：绘制 Game Over 背板 + 排行榜覆盖
        this.gameOverBtns = this.ui.drawGameOver(ctx, this.score, this.highScore);
        if (this.leaderboard) this.leaderboard.draw(ctx, this.layout);
      } else {
        this.gameOverBtns = this.ui.drawGameOver(ctx, this.score, this.highScore);
      }
    }

    ctx.restore();
  }

  /* ==================== 交互事件 ==================== */

  _bindEvents() {
    wx.onTouchStart((e) => {
      if (this.state === STATE.START) {
        this._startGame();
        return;
      }
      if (this.state === STATE.GAMEOVER) {
        // 排行榜显示中：仅关闭按钮区域响应关闭，其余交给开放数据域处理滚动
        if (this.leaderboardVisible) {
          if (e.touches.length > 0) {
            const tx = e.touches[0].clientX;
            const ty = e.touches[0].clientY;
            const dx = (tx - this.layout.offsetX) / this.layout.scale;
            const dy = (ty - this.layout.offsetY) / this.layout.scale;
            if (this.leaderboard && this.leaderboard.isCloseButtonHit(dx, dy)) {
              this.leaderboard.hide();
              setTimeout(() => { this.leaderboardVisible = false; }, 450);
            }
          }
          return;
        }
        // 检查是否点了「排行榜」按钮
        if (e.touches.length > 0 && this.gameOverBtns) {
          const tx = e.touches[0].clientX;
          const ty = e.touches[0].clientY;
          // 转换为设计分辨率坐标
          const dx = (tx - this.layout.offsetX) / this.layout.scale;
          const dy = (ty - this.layout.offsetY) / this.layout.scale;
          const lb = this.gameOverBtns.leaderBtn;
          if (dx >= lb.x && dx <= lb.x + lb.width && dy >= lb.y && dy <= lb.y + lb.height) {
            this._showLeaderboard();
            return;
          }
        }
        // 其他区域：重试
        this._restartGame();
        return;
      }
      if (this.state === STATE.PLAYING) {
        this.player.startCharge();
      }
    });

    wx.onTouchEnd((e) => {
      if (this.state === STATE.PLAYING) {
        this.player.releaseJump();
        this.sound.playJump();
      }
    });

    // 处理触摸取消（如来电打断）
    wx.onTouchCancel((e) => {
      if (this.state === STATE.PLAYING) {
        this.player.releaseJump();
      }
    });
  }

  /** 开始游戏 */
  _startGame() {
    this.state = STATE.PLAYING;
    this.player.reset();
    this.obstacleManager.reset();
    this.score = 0;
    this.combo = 0;
    this.obstaclesPassed = 0;
    this.gameSpeed = this.baseSpeed;
    this.frameCount = 0;
    this.coins = [];
    this.powerUps = [];
    this.particles = [];
    this.hasMagnet = false;
    this.magnetTimer = 0;
    this.ui.gameOverAlpha = 0;
  }

  /** 玩家死亡 */
  _onPlayerDeath() {
    this.state = STATE.GAMEOVER;
    this.player.alive = false;
    this.ui.gameOverAlpha = 0;
    this.ui.triggerShake(12);

    // 死亡粒子爆发
    this._spawnDeathParticles(this.player.x + this.player.width / 2,
                               this.player.y + this.player.height / 2);

    // 更新最高分
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this._saveHighScore();
    }

    // 上传分数到微信云存储
    this._uploadScore();

    this.sound.playDie();
  }

  /** 重新开始 */
  _restartGame() {
    this._startGame();
  }

  /* ==================== 排行榜系统 ==================== */

  /** 初始化云存储 */
  _initCloudStorage() {
    try {
      if (typeof wx !== 'undefined' && wx.setUserCloudStorage) {
        // 确保云存储已启用（写入空数据触发初始化）
        wx.setUserCloudStorage({
          KVDataList: [{ key: 'score', value: '0' }],
          success: () => {},
          fail: () => {},
        });
      }
    } catch (e) {}
  }

  /** 上传最高分到微信云存储 */
  _uploadScore() {
    try {
      if (typeof wx !== 'undefined' && wx.setUserCloudStorage) {
        wx.setUserCloudStorage({
          KVDataList: [{ key: 'score', value: String(Math.floor(this.highScore)) }],
          success: () => {
            // 上传成功后通知开放数据域刷新
            if (this.leaderboard) {
              this.leaderboard.notifyScoreUpdate();
            }
          },
          fail: () => {},
        });
      }
    } catch (e) {}
  }

  /** 显示排行榜 */
  _showLeaderboard() {
    if (!this.leaderboard || !this.leaderboard.isAvailable()) return;

    this.leaderboardVisible = true;
    this.leaderboard.show();
  }

  /** 隐藏排行榜（带淡出动画） */
  _hideLeaderboard() {
    if (this.leaderboard) {
      this.leaderboard.hide();
      setTimeout(() => { this.leaderboardVisible = false; }, 450);
    } else {
      this.leaderboardVisible = false;
    }
  }

  /* ==================== 连击系统 ==================== */

  _checkPassedObstacles() {
    const px = this.player.x;
    for (const obs of this.obstacleManager.obstacles) {
      if (!obs.passed && obs.x + obs.width < px) {
        obs.passed = true;
        this.obstaclesPassed++;
        this.combo++;

        // combo 文字提示
        if (this.combo >= 3) {
          const texts = ['', '', '', 'NICE!', 'GREAT!', 'AMAZING!', 'PERFECT!', 'UNSTOPPABLE!'];
          const text = this.combo >= 7 ? texts[6] : (texts[this.combo] || 'LEGENDARY!');
          this.ui.showCombo(text);
        }

        // combo 加分（连续躲避奖励）
        if (this.combo > 1) {
          this.score += this.combo * 5;
        }
      }
    }
  }

  /* ==================== 金币系统 ==================== */

  _spawnCoin() {
    // 限定在可到达范围：地面以上 30px 到 最大跳跃高度 × 0.85
    const maxJumpH = (this.player.maxJumpPower ** 2) / (2 * this.player.gravity);
    const spawnBaseY = this.groundY - this.player.height - 30;
    const spawnRange = maxJumpH * 0.85;
    const coin = new Coin(
      this.dw + 60,
      spawnBaseY - Math.random() * spawnRange,
      18
    );
    this.coins.push(coin);
  }

  _updateCoins() {
    this.coinSpawnTimer++;
    if (this.coinSpawnTimer >= this.coinSpawnInterval) {
      this.coinSpawnTimer = 0;
      if (Math.random() < 0.6) this._spawnCoin();
      this.coinSpawnInterval = 45 + Math.random() * 50;
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];

      // 磁铁效果：金币被吸向玩家
      if (this.hasMagnet) {
        const dx = (this.player.x + this.player.width / 2) - coin.x;
        const dy = (this.player.y + this.player.height / 2) - coin.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 250 && dist > 1) {
          const speed = 8;
          coin.x += (dx / dist) * speed;
          coin.y += (dy / dist) * speed;
        }
      }

      coin.x -= this.gameSpeed;

      if (coin.x + coin.radius < -20) {
        this.coins.splice(i, 1);
      }
    }
  }

  _checkCoinCollision() {
    const phb = this.player.getHitbox();
    const collectRadius = 35; // 有效碰撞半径（≥35px，远大于视觉半径18px）

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];

      // 矩形 vs 圆形碰撞：找矩形上离圆心最近的点
      const closestX = Math.max(phb.x, Math.min(coin.x, phb.x + phb.width));
      const closestY = Math.max(phb.y, Math.min(coin.y, phb.y + phb.height));
      const dx = coin.x - closestX;
      const dy = coin.y - closestY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // 近距磁吸：碰撞半径外 20px 内自动吸附
      if (dist > collectRadius && dist < collectRadius + 20) {
        const pullSpeed = 5;
        if (dist > 1) {
          coin.x += (dx / dist) * pullSpeed;
          coin.y += (dy / dist) * pullSpeed;
        }
        continue; // 吸附中，不立即收集
      }

      if (dist < collectRadius) {
        // 收集金币
        this.score += 10;
        this._spawnCoinParticles(coin.x, coin.y);
        this.coins.splice(i, 1);
        this.sound.playCoin();
      }
    }
  }

  /* ==================== 道具系统 ==================== */

  _spawnPowerUp() {
    const types = ['invincible', 'magnet'];
    const type = types[Math.floor(Math.random() * types.length)];
    const pu = new PowerUp(
      type,
      this.dw + 20,
      this.groundY - 150 - Math.random() * 200,
      this.frameCount
    );
    this.powerUps.push(pu);
  }

  _updatePowerUps() {
    this.powerUpSpawnTimer++;
    if (this.powerUpSpawnTimer >= this.powerUpSpawnInterval) {
      this.powerUpSpawnTimer = 0;
      if (Math.random() < 0.4) this._spawnPowerUp();
      this.powerUpSpawnInterval = 250 + Math.random() * 300;
    }

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      this.powerUps[i].x -= this.gameSpeed;
      this.powerUps[i].update(this.frameCount);
      if (this.powerUps[i].x < -50) {
        this.powerUps.splice(i, 1);
      }
    }
  }

  _checkPowerUpCollision() {
    const phb = this.player.getHitbox();
    const pcx = phb.x + phb.width / 2;
    const pcy = phb.y + phb.height / 2;

    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      const dx = pcx - pu.x;
      const dy = pcy - pu.y;
      if (Math.sqrt(dx * dx + dy * dy) < 35) {
        this._activatePowerUp(pu.type);
        this._spawnPowerUpParticles(pu.x, pu.y, pu.type);
        this.powerUps.splice(i, 1);
      }
    }
  }

  _activatePowerUp(type) {
    switch (type) {
      case 'invincible':
        this.player.activateInvincible(120); // 2秒
        break;
      case 'magnet':
        this.hasMagnet = true;
        this.magnetTimer = 180; // 3秒
        break;
    }
  }

  /* ==================== 粒子系统 ==================== */

  _spawnCoinParticles(x, y) {
    const colors = ['#FFD700', '#FFA000', '#FFC107', '#FFAB00'];
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.5;
      const speed = 2 + Math.random() * 4;
      this.particles.push(new Particle(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        colors[Math.floor(Math.random() * colors.length)],
        20 + Math.random() * 10,
        3 + Math.random() * 4
      ));
    }
  }

  _spawnPowerUpParticles(x, y, type) {
    const color = type === 'invincible' ? '#FFD700' : '#E91E63';
    for (let i = 0; i < 16; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 5;
      this.particles.push(new Particle(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        color,
        25 + Math.random() * 15,
        2 + Math.random() * 4
      ));
    }
  }

  _spawnDeathParticles(x, y) {
    const colors = ['#FF6B6B', '#E74C3C', '#FF8A80', '#FF5252', '#FF1744'];
    for (let i = 0; i < 30; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 7;
      this.particles.push(new Particle(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 3, // 偏上
        colors[Math.floor(Math.random() * colors.length)],
        30 + Math.random() * 25,
        3 + Math.random() * 8
      ));
    }
  }

  _updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(this.gameSpeed);
      if (this.particles[i].life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  /* ==================== 本地存储 ==================== */

  _loadHighScore() {
    try {
      const val = wx.getStorageSync('bounce_dash_highscore');
      return val ? Number(val) : 0;
    } catch (e) {
      return 0;
    }
  }

  _saveHighScore() {
    try {
      wx.setStorageSync('bounce_dash_highscore', Math.floor(this.highScore));
    } catch (e) {
      // 存储失败静默处理
    }
  }
}

/* ==================== 金币类 ==================== */

class Coin {
  constructor(x, y, radius) {
    this.x = x;
    this.y = y;
    this.radius = radius;
  }

  draw(ctx, frameCount) {
    ctx.save();
    // 上下浮动动画
    const floatY = Math.sin(frameCount * 0.08 + this.x * 0.01) * 8;

    // 光晕
    ctx.fillStyle = 'rgba(255,215,0,0.3)';
    ctx.beginPath();
    ctx.arc(this.x, this.y + floatY, this.radius + 4, 0, Math.PI * 2);
    ctx.fill();

    // 金币主体
    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(this.x, this.y + floatY, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // 内圈
    ctx.fillStyle = '#FFA000';
    ctx.beginPath();
    ctx.arc(this.x, this.y + floatY, this.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();

    // $ 符号
    ctx.fillStyle = '#FFD700';
    ctx.font = `bold ${this.radius * 1.4}px "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', this.x, this.y + floatY);

    ctx.restore();
  }
}

/* ==================== 道具类 ==================== */

class PowerUp {
  constructor(type, x, y, frameCount) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.radius = 20;
    this.spawnFrame = frameCount;
  }

  update(frameCount) {
    // 浮动
    this.floatY = Math.sin((frameCount - this.spawnFrame) * 0.07) * 6;
  }

  draw(ctx) {
    ctx.save();
    const fy = this.y + (this.floatY || 0);

    // 光晕
    const glowColor = this.type === 'invincible' ? 'rgba(255,215,0,0.4)' : 'rgba(233,30,99,0.4)';
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(this.x, fy, this.radius + 8, 0, Math.PI * 2);
    ctx.fill();

    // 主体圆
    const color = this.type === 'invincible' ? '#FFD700' : '#E91E63';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(this.x, fy, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // 图标
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const icon = this.type === 'invincible' ? '★' : '🧲';
    ctx.fillText(icon, this.x, fy);

    ctx.restore();
  }
}

/* ==================== 粒子类 ==================== */

class Particle {
  constructor(x, y, vx, vy, color, life, size) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.gravity = 0.15;
  }

  update(gameSpeed) {
    this.x -= gameSpeed * 0.3; // 与场景同步向左移动
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.life--;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    const sz = this.size * alpha;
    ctx.fillStyle = this.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(this.x, this.y, sz, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/* ==================== 音效管理器（预留接口） ==================== */

class SoundManager {
  constructor() {
    // 微信小游戏音效上下文
    try {
      this.ctx = wx.createInnerAudioContext();
    } catch (e) {
      this.ctx = null;
    }
  }

  /**
   * 播放跳跃音效
   * TODO: 替换为真实音频文件
   * 当前通过振动反馈模拟（不需要用户授权）
   */
  playJump() {
    try {
      wx.vibrateShort({ type: 'light' });
    } catch (e) { /* 静默 */ }
  }

  /**
   * 播放死亡音效
   * TODO: 替换为真实音频文件
   */
  playDie() {
    try {
      wx.vibrateLong();
    } catch (e) { /* 静默 */ }
  }

  /**
   * 播放收集金币音效
   * TODO: 替换为真实音频文件
   */
  playCoin() {
    try {
      wx.vibrateShort({ type: 'light' });
    } catch (e) { /* 静默 */ }
  }
}
