/**
 * js/background.js - 背景类
 * 视差滚动：远景天空、中景建筑、近景地面
 * 全部通过 Canvas 纯代码绘制几何图形
 */
export class Background {
  constructor(designWidth, designHeight) {
    this.dw = designWidth;
    this.dh = designHeight;
    this.groundY = designHeight * 0.78;

    // 各层滚动偏移
    this.skyOffset = 0;
    this.buildingOffset = 0;
    this.groundOffset = 0;

    // 预生成云朵位置
    this.clouds = [];
    for (let i = 0; i < 8; i++) {
      this.clouds.push({
        x: Math.random() * designWidth,
        y: 100 + Math.random() * 300,
        w: 80 + Math.random() * 120,
        h: 30 + Math.random() * 40,
        speed: 0.2 + Math.random() * 0.5,
      });
    }

    // 预生成远山轮廓
    this.mountains = this._genMountains();

    // 预生成建筑群
    this.buildings = this._genBuildings();

    // 地面段
    this.groundSegments = [];
  }

  /** 生成远山轮廓点 */
  _genMountains() {
    const points = [];
    const segments = 20;
    const segW = this.dw / segments;
    for (let i = 0; i <= segments; i++) {
      points.push({
        x: i * segW,
        y: this.groundY - 250 - Math.sin(i * 0.5) * 80 - Math.sin(i * 1.3) * 50 - Math.sin(i * 2.7) * 30,
      });
    }
    return points;
  }

  /** 生成建筑群 */
  _genBuildings() {
    const buildings = [];
    const count = 30;
    for (let i = 0; i < count; i++) {
      buildings.push({
        x: i * 130 + Math.random() * 40,
        width: 50 + Math.random() * 90,
        height: 100 + Math.random() * 350,
        color: this._randomBuildingColor(),
        windows: Math.floor(Math.random() * 4) + 2,
      });
    }
    return buildings;
  }

  _randomBuildingColor() {
    const colors = ['#7FB3D8', '#85C1E9', '#AED6F1', '#D4E6F1', '#A9CCE3', '#95A5A6', '#BDC3C7'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  /** 每帧更新滚动偏移 */
  update(speed) {
    this.skyOffset = (this.skyOffset + speed * 0.05) % this.dw;
    this.buildingOffset = (this.buildingOffset + speed * 0.4) % (130 * 30); // 建筑周期
    this.groundOffset = (this.groundOffset + speed) % 60;
  }

  /** 绘制完整背景 */
  draw(ctx) {
    this._drawSky(ctx);
    this._drawMountains(ctx);
    this._drawBuildings(ctx);
    this._drawGround(ctx);
  }

  /** 天空渐变 */
  _drawSky(ctx) {
    // 渐变从上到下：深蓝 → 浅蓝 → 白色
    const gradient = ctx.createLinearGradient(0, 0, 0, this.groundY);
    gradient.addColorStop(0, '#1A237E');
    gradient.addColorStop(0.3, '#283593');
    gradient.addColorStop(0.6, '#42A5F5');
    gradient.addColorStop(0.85, '#90CAF9');
    gradient.addColorStop(1, '#E3F2FD');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.dw, this.groundY);

    // 云朵（视差滚动）
    for (const cloud of this.clouds) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      const cx = ((cloud.x - this.skyOffset * cloud.speed) % (this.dw + cloud.w * 2)) - cloud.w;
      // 画三个重叠椭圆组成云朵
      ctx.beginPath();
      ctx.arc(cx, cloud.y, cloud.h * 0.6, 0, Math.PI * 2);
      ctx.arc(cx + cloud.w * 0.4, cloud.y - cloud.h * 0.2, cloud.h * 0.7, 0, Math.PI * 2);
      ctx.arc(cx + cloud.w * 0.2, cloud.y + cloud.h * 0.1, cloud.h * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** 远山 */
  _drawMountains(ctx) {
    ctx.fillStyle = '#546E7A';
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    for (const pt of this.mountains) {
      const sx = (pt.x - this.skyOffset * 0.15) % (this.dw + 100) - 50;
      ctx.lineTo(sx, pt.y);
    }
    ctx.lineTo(this.dw + 100, this.groundY);
    ctx.closePath();
    ctx.fill();

    // 第二层山（更淡）
    ctx.fillStyle = '#78909C';
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    for (const pt of this.mountains) {
      const sx = (pt.x - this.skyOffset * 0.25 + 60) % (this.dw + 100) - 50;
      ctx.lineTo(sx, pt.y + 40);
    }
    ctx.lineTo(this.dw + 100, this.groundY);
    ctx.closePath();
    ctx.fill();
  }

  /** 建筑群 */
  _drawBuildings(ctx) {
    const totalWidth = 130 * this.buildings.length;
    for (const b of this.buildings) {
      let bx = b.x - this.buildingOffset;
      // 循环滚动
      while (bx < -b.width) bx += totalWidth;
      while (bx > this.dw) bx -= totalWidth;
      if (bx + b.width < 0 || bx > this.dw) continue;

      const by = this.groundY - b.height;

      // 建筑主体
      ctx.fillStyle = b.color;
      ctx.fillRect(bx, by, b.width, b.height);

      // 窗户
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      const winW = b.width / (b.windows + 1);
      for (let row = 0; row < Math.floor(b.height / 40); row++) {
        for (let col = 0; col < b.windows; col++) {
          if (Math.random() < 0.7) {
            ctx.fillRect(
              bx + winW * (col + 0.5) - 8,
              by + 15 + row * 40,
              16,
              20
            );
          }
        }
      }
    }
  }

  /** 地面 */
  _drawGround(ctx) {
    const groundHeight = this.dh - this.groundY;

    // 主地面
    ctx.fillStyle = '#4CAF50';
    ctx.fillRect(0, this.groundY, this.dw, groundHeight);

    // 地面纹理线
    ctx.strokeStyle = '#43A047';
    ctx.lineWidth = 2;
    for (let x = -this.groundOffset; x < this.dw; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, this.groundY);
      ctx.lineTo(x - 15, this.groundY + 15);
      ctx.stroke();
    }

    // 地表线
    ctx.strokeStyle = '#388E3C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, this.groundY);
    ctx.lineTo(this.dw, this.groundY);
    ctx.stroke();

    // 地面小石子装饰
    ctx.fillStyle = '#66BB6A';
    for (let x = (-this.groundOffset * 1.3) % 120; x < this.dw; x += 120) {
      ctx.beginPath();
      ctx.arc(x + 30, this.groundY + 25, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let x = (-this.groundOffset * 0.7 + 60) % 160; x < this.dw; x += 160) {
      ctx.beginPath();
      ctx.arc(x + 20, this.groundY + 45, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
