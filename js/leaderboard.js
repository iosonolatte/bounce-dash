/**
 * js/leaderboard.js - 主域排行榜管理类
 * 负责与开放数据域通信，将离屏 Canvas 绘制到主 Canvas
 * 支持淡入/淡出动画
 */

const DESIGN_WIDTH = 750;
const DESIGN_HEIGHT = 1334;

export class Leaderboard {
  constructor() {
    /** @type {wx.OpenDataContext|null} */
    this.openDataContext = null;
    /** @type {HTMLCanvasElement|null} */
    this.sharedCanvas = null;
    this.visible = false;
    this.alpha = 0;           // 当前透明度 (0→1)
    this.targetAlpha = 0;     // 目标透明度
    this._animFrame = null;

    try {
      if (typeof wx !== 'undefined' && wx.getOpenDataContext) {
        this.openDataContext = wx.getOpenDataContext();
        this.sharedCanvas = this.openDataContext.canvas;
      }
    } catch (e) {
      this.openDataContext = null;
      this.sharedCanvas = null;
    }
  }

  isAvailable() {
    return this.openDataContext !== null && this.sharedCanvas !== null;
  }

  /** 显示排行榜，同时传递自己的信息给开放数据域 */
  show(shareTicket = null) {
    if (!this.isAvailable()) return;

    this.visible = true;
    this.targetAlpha = 1;

    // 获取自己的头像和昵称，传给开放数据域用于自卡片和自高亮
    const sendMsg = (extra = {}) => {
      const msg = { action: 'show', ...extra };
      if (shareTicket) msg.shareTicket = shareTicket;
      this.openDataContext.postMessage(msg);
    };

    try {
      if (typeof wx.getUserInfo === 'function') {
        wx.getUserInfo({
          success: (res) => {
            const info = res.userInfo || {};
            sendMsg({
              myAvatarUrl: info.avatarUrl || '',
              myNickname: info.nickName || '',
            });
          },
          fail: () => sendMsg(),
        });
      } else {
        sendMsg();
      }
    } catch (e) {
      sendMsg();
    }
  }

  /** 隐藏排行榜（带淡出动画） */
  hide() {
    if (!this.isAvailable()) return;
    this.targetAlpha = 0;
    this.openDataContext.postMessage({ action: 'hide' });

    // 动画结束后标记不可见
    this._startAnimLoop();
  }

  /** 通知开放数据域更新分数 */
  notifyScoreUpdate(score) {
    if (!this.isAvailable()) return;
    this.openDataContext.postMessage({ action: 'updateScore', score });
  }

  /** 检查关闭按钮区域（设计坐标） */
  isCloseButtonHit(designX, designY) {
    const btnW = 260, btnH = 60;
    const btnX = (DESIGN_WIDTH - btnW) / 2;
    const btnY = DESIGN_HEIGHT - 100;
    return designX >= btnX && designX <= btnX + btnW &&
           designY >= btnY && designY <= btnY + btnH;
  }

  /**
   * 绘制开放数据域 sharedCanvas 到主 Canvas
   */
  draw(ctx, layout) {
    if (!this.isAvailable() || (!this.visible && this.alpha <= 0.01)) return;

    // 更新 alpha 动画
    if (Math.abs(this.alpha - this.targetAlpha) > 0.001) {
      this.alpha += (this.targetAlpha - this.alpha) * 0.15;
      if (Math.abs(this.alpha - this.targetAlpha) < 0.003) {
        this.alpha = this.targetAlpha;
        if (this.alpha <= 0.01) this.visible = false;
      }
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.translate(layout.offsetX, layout.offsetY);
    ctx.scale(layout.scale, layout.scale);
    ctx.drawImage(this.sharedCanvas, 0, 0, DESIGN_WIDTH, DESIGN_HEIGHT);
    ctx.restore();
  }

  _startAnimLoop() {
    if (this._animFrame) return;
    // 动画由 draw 在主循环中驱动，无需独立循环
  }
}
