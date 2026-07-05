/**
 * openDataContext/index.js - 开放数据域入口
 * 在独立 JS 运行环境中渲染好友排行榜
 * 支持：加载动画 / 自卡片 / 奖牌 / 斑马纹 / 惯性滚动 / 淡入动画
 */

// 设计分辨率与主域一致
const DW = 750;
const DH = 1334;

// ==================== 布局常量 ====================
const SELF_CARD_H = 144;     // 顶部自己卡片高度
const HEADER_H = SELF_CARD_H + 80;  // "好友排行榜"标题区底部
const ITEM_H = 106;          // 每行列表项高度
const AVATAR_SIZE = 68;      // 头像直径
const PADDING = 36;          // 左右边距
const LIST_TOP = HEADER_H + 8;
const LIST_BOTTOM = DH - 130;  // 底部关闭按钮区域

// ==================== 颜色方案 ====================
const COLORS = {
  bg:            'rgba(18, 22, 30, 0.92)',
  title:         '#FFFFFF',
  rankGold:      '#FFD700',
  rankSilver:    '#C0C0C0',
  rankBronze:    '#CD7F32',
  rankNormal:    '#7B8FAD',
  scoreAccent:   '#FF6B6B',
  name:          '#E8ECF1',
  score:         '#8899AA',
  highlightBg:   'rgba(255, 107, 107, 0.12)',
  zebraEven:     'rgba(255,255,255,0.03)',
  zebraOdd:      'rgba(255,255,255,0.00)',
  divider:       'rgba(255,255,255,0.06)',
  dashColor:     'rgba(255,255,255,0.05)',
  closeBg:       'rgba(255,255,255,0.08)',
  closeText:     '#CCCCCC',
  closeBgPress:  'rgba(255,255,255,0.18)',
  selfCardBg:    'rgba(255,107,107,0.08)',
  selfCardBorder:'rgba(255,107,107,0.3)',
  medalGold:     '#FFD700',
  medalSilver:   '#C0C0C0',
  medalBronze:   '#CD7F32',
  medalGoldInner:'#FFA000',
  medalSilverInner:'#9E9E9E',
  medalBronzeInner:'#8D6E63',
  loadingDot:    '#FF6B6B',
  loadingDot2:   '#42A5F5',
  loadingDot3:   '#FFD700',
};

const canvas = wx.getSharedCanvas();
const ctx = canvas.getContext('2d');

// ==================== 状态变量 ====================
let friendData = [];
let myInfo = null;           // { avatarUrl, nickname } 从主域传入
let myRank = 0;
let myScore = 0;
let scrollOffset = 0;
let maxScroll = 0;
let isLoading = true;        // 加载中状态
let loadingFrame = 0;        // 加载动画帧
let animAlpha = 0;           // 淡入动画 alpha (0→1)
let animTarget = 0;          // 目标 alpha
let closePressed = false;    // 关闭按钮按下态
let totalFriends = 0;

// ==================== 惯性滚动状态 ====================
let touchStartY = 0;
let touchStartTime = 0;
let scrollStart = 0;
let velocity = 0;            // 当前滑动速度
let isTouching = false;
let lastTouchY = 0;
let lastTouchTime = 0;
let bounceOffset = 0;        // 回弹偏移
let bounceVelocity = 0;

// ==================== 工具函数 ====================

/** 圆角矩形 */
function roundRect(ctx, x, y, w, h, r) {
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

/** 千位逗号格式化 */
function formatScore(num) {
  const s = String(Math.floor(num));
  let result = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) result += ',';
    result += s[i];
  }
  return result;
}

/** 绘制虚线 */
function drawDashedLine(x1, y1, x2, y2, dashLen, gapLen) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  const steps = Math.floor(len / (dashLen + gapLen));
  const stepX = dx / len * (dashLen + gapLen);
  const stepY = dy / len * (dashLen + gapLen);

  for (let i = 0; i < steps; i++) {
    const sx = x1 + stepX * i;
    const sy = y1 + stepY * i;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + dx / len * dashLen, sy + dy / len * dashLen);
    ctx.stroke();
  }
  // 剩余部分
  const restLen = len - steps * (dashLen + gapLen);
  if (restLen > 0) {
    const sx = x1 + stepX * steps;
    const sy = y1 + stepY * steps;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + dx / len * Math.min(dashLen, restLen), sy + dy / len * Math.min(dashLen, restLen));
    ctx.stroke();
  }
}

// ==================== 数据获取 ====================

function fetchFriendData(shareTicket) {
  const method = wx.getFriendCloudStorage;
  const params = { keyList: ['score'] };
  if (shareTicket) params.shareTicket = shareTicket;

  method.call(wx, {
    ...params,
    success: (res) => {
      const list = res.data.map((user) => {
        let score = 0;
        const kv = user.KVDataList;
        if (kv && kv.length > 0) {
          for (const item of kv) {
            if (item.key === 'score') {
              score = parseInt(item.value, 10) || 0;
              break;
            }
          }
        }
        return {
          openId: user.openid,
          nickname: user.nickname || '未知玩家',
          avatarUrl: user.avatarUrl || '',
          score,
        };
      });

      list.sort((a, b) => b.score - a.score);
      list.forEach((user, idx) => {
        user.rank = idx + 1;
        if (user.avatarUrl) {
          user.avatarUrl = user.avatarUrl.replace(/\/0$/, '/132');
        }
      });

      friendData = list;
      totalFriends = list.length;

      // 找到自己
      if (myInfo) {
        const self = list.find(u => u.avatarUrl === myInfo.avatarUrl);
        if (self) {
          myRank = self.rank;
          myScore = self.score;
        } else {
          // 自己不在好友列表中
          myScore = myInfo._score || 0;
          myRank = list.length + 1;
        }
      }

      maxScroll = Math.max(0, list.length * ITEM_H - (LIST_BOTTOM - LIST_TOP));
      scrollOffset = 0;
      isLoading = false;
      animTarget = 1;
      render();

      // 加载头像
      loadAvatars();
    },
    fail: () => {
      isLoading = false;
      renderError('加载失败，请重试');
    },
  });
}

/** 加载微信头像图片 */
function loadAvatars() {
  friendData.forEach((user) => {
    if (user.avatarUrl && !user._avatarImage && !user._avatarLoading) {
      user._avatarLoading = true;
      const img = wx.createImage();
      img.src = user.avatarUrl;
      img.onload = () => {
        user._avatarImage = img;
        user._avatarLoading = false;
        if (!isLoading) render();
      };
      img.onerror = () => {
        user._avatarLoading = false;
      };
    }
  });
  // 也加载自己的头像
  if (myInfo && myInfo.avatarUrl && !myInfo._avatarImage && !myInfo._avatarLoading) {
    myInfo._avatarLoading = true;
    const img = wx.createImage();
    img.src = myInfo.avatarUrl.replace(/\/0$/, '/132');
    img.onload = () => {
      myInfo._avatarImage = img;
      myInfo._avatarLoading = false;
      if (!isLoading) render();
    };
    img.onerror = () => {
      myInfo._avatarLoading = false;
    };
  }
}

// ==================== 渲染 ====================

/** 渲染加载状态 */
function renderLoading() {
  ctx.clearRect(0, 0, DW, DH);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, DW, DH);

  // 标题
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 44px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('好友排行榜', DW / 2, DH * 0.35);

  // 三点跳动几何动画
  const dotSize = 14;
  const dotGap = 40;
  const dotY = DH * 0.48;
  const dots = [
    { x: DW / 2 - dotGap, delay: 0 },
    { x: DW / 2,          delay: 10 },
    { x: DW / 2 + dotGap, delay: 20 },
  ];

  dots.forEach((dot, i) => {
    const phase = (loadingFrame + dot.delay) % 30;
    const scale = phase < 15 ? phase / 15 : (30 - phase) / 15;
    const alpha = 0.3 + scale * 0.7;

    ctx.save();
    // 旋转方块
    ctx.translate(dot.x, dotY + Math.sin(phase / 30 * Math.PI * 2) * 8);
    ctx.rotate((loadingFrame * 0.1 + i * 0.5));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = [COLORS.loadingDot, COLORS.loadingDot2, COLORS.loadingDot3][i];
    ctx.fillRect(-dotSize / 2, -dotSize / 2, dotSize, dotSize);
    ctx.restore();
  });
}

/** 渲染错误 */
function renderError(msg) {
  ctx.clearRect(0, 0, DW, DH);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, DW, DH);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(msg, DW / 2, DH / 2 - 30);
  ctx.fillStyle = '#666';
  ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('下拉重试', DW / 2, DH / 2 + 20);
  drawCloseButton(false);
}

/** 主渲染入口 */
function render() {
  if (isLoading) {
    renderLoading();
    return;
  }

  ctx.clearRect(0, 0, DW, DH);

  // 全局淡入 alpha
  if (animAlpha < 1) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, animAlpha);
  }

  // 背景
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, DW, DH);

  // 顶部装饰线
  ctx.strokeStyle = COLORS.selfCardBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(DW, 0);
  ctx.stroke();

  drawSelfCard();
  drawTitle();
  drawFriendList();
  drawCloseButton(false);

  if (animAlpha < 1) ctx.restore();
}

/** 顶部自己迷你卡片 */
function drawSelfCard() {
  const cardX = PADDING;
  const cardY = 16;
  const cardW = DW - PADDING * 2;
  const cardH = SELF_CARD_H - 16;
  const selfAvatarSize = 68;

  // 卡片背景
  ctx.fillStyle = COLORS.selfCardBg;
  roundRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fill();

  // 发光边框
  ctx.strokeStyle = COLORS.selfCardBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.stroke();

  // 头像（圆形裁剪）
  const avatarX = cardX + 24;
  const avatarY = cardY + (cardH - selfAvatarSize) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX + selfAvatarSize / 2, avatarY + selfAvatarSize / 2, selfAvatarSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (myInfo && myInfo._avatarImage) {
    ctx.drawImage(myInfo._avatarImage, avatarX, avatarY, selfAvatarSize, selfAvatarSize);
  } else {
    ctx.fillStyle = '#546E7A';
    ctx.fillRect(avatarX, avatarY, selfAvatarSize, selfAvatarSize);
    ctx.fillStyle = '#90A4AE';
    ctx.beginPath();
    ctx.arc(avatarX + selfAvatarSize / 2, avatarY + selfAvatarSize * 0.35, selfAvatarSize * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 头像外圈发光
  ctx.strokeStyle = COLORS.selfCardBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(avatarX + selfAvatarSize / 2, avatarY + selfAvatarSize / 2, selfAvatarSize / 2 + 3, 0, Math.PI * 2);
  ctx.stroke();

  // 昵称
  const textX = avatarX + selfAvatarSize + 28;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
  const nickname = (myInfo && myInfo.nickname) ? myInfo.nickname : '我';
  ctx.fillText(nickname, textX, cardY + cardH * 0.35);

  // 排名标签
  const rankLabel = myRank > 0 ? `第 ${myRank} 名` : '未上榜';
  const rankColor = myRank === 1 ? COLORS.medalGold :
                    myRank === 2 ? COLORS.medalSilver :
                    myRank === 3 ? COLORS.medalBronze : '#90A4AE';
  ctx.fillStyle = rankColor;
  ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(rankLabel, textX, cardY + cardH * 0.65);

  // 分数 - 右侧
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.scoreAccent;
  ctx.font = 'bold 38px "PingFang SC", "Microsoft YaHei", sans-serif';
  const displayScore = myScore > 0 ? myScore : (myInfo && myInfo._score) || 0;
  ctx.fillText(formatScore(displayScore), cardX + cardW - 28, cardY + cardH * 0.4);

  ctx.fillStyle = '#667788';
  ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('分', cardX + cardW - 28, cardY + cardH * 0.72);
}

/** 绘制标题 */
function drawTitle() {
  const titleY = SELF_CARD_H + 44;

  // "好友排行榜"
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('好友排行榜', DW / 2, titleY);

  // 好友人数
  ctx.fillStyle = '#556677';
  ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`${totalFriends} 位好友`, DW / 2, titleY + 32);
}

/** 绘制好友列表 */
function drawFriendList() {
  if (friendData.length === 0) {
    ctx.fillStyle = '#667788';
    ctx.font = '26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('暂无好友数据', DW / 2, (LIST_TOP + LIST_BOTTOM) / 2);
    ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('快去邀请好友一起玩吧！', DW / 2, (LIST_TOP + LIST_BOTTOM) / 2 + 40);
    return;
  }

  // 裁剪区域
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, LIST_TOP, DW, LIST_BOTTOM - LIST_TOP);
  ctx.clip();

  const effectiveOffset = scrollOffset + bounceOffset;
  const startIndex = Math.max(0, Math.floor(effectiveOffset / ITEM_H) - 1);
  const endIndex = Math.min(friendData.length, Math.ceil((effectiveOffset + (LIST_BOTTOM - LIST_TOP)) / ITEM_H) + 1);

  for (let i = startIndex; i < endIndex; i++) {
    const item = friendData[i];
    const y = LIST_TOP + i * ITEM_H - effectiveOffset;
    drawFriendItem(item, y, i);
  }

  ctx.restore();
}

/** 绘制单个好友行 */
function drawFriendItem(item, y, index) {
  const isSelf = myInfo && item.avatarUrl === myInfo.avatarUrl;

  // 斑马纹
  if (isSelf) {
    ctx.fillStyle = COLORS.highlightBg;
  } else {
    ctx.fillStyle = index % 2 === 0 ? COLORS.zebraEven : COLORS.zebraOdd;
  }
  ctx.fillRect(0, y, DW, ITEM_H);

  // 排名
  const rankX = PADDING + 30;
  const rankY = y + ITEM_H / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  if (item.rank <= 3) {
    drawMedal(rankX, rankY, item.rank);
  } else {
    ctx.fillStyle = COLORS.rankNormal;
    ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${item.rank}`, rankX, rankY);
  }

  // 头像
  const avatarX = rankX + 48;
  const avatarY = y + (ITEM_H - AVATAR_SIZE) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarX + AVATAR_SIZE / 2, avatarY + AVATAR_SIZE / 2, AVATAR_SIZE / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (item._avatarImage) {
    ctx.drawImage(item._avatarImage, avatarX, avatarY, AVATAR_SIZE, AVATAR_SIZE);
  } else {
    ctx.fillStyle = '#546E7A';
    ctx.fillRect(avatarX, avatarY, AVATAR_SIZE, AVATAR_SIZE);
    ctx.fillStyle = '#90A4AE';
    ctx.beginPath();
    ctx.arc(avatarX + AVATAR_SIZE / 2, avatarY + AVATAR_SIZE * 0.35, AVATAR_SIZE * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 昵称
  const nameX = avatarX + AVATAR_SIZE + 18;
  ctx.textAlign = 'left';
  ctx.fillStyle = isSelf ? '#FF6B6B' : COLORS.name;
  ctx.font = (isSelf ? 'bold ' : '') + '25px "PingFang SC", "Microsoft YaHei", sans-serif';

  const maxNameW = DW - nameX - 150;
  let name = item.nickname;
  if (ctx.measureText(name).width > maxNameW) {
    while (ctx.measureText(name + '…').width > maxNameW && name.length > 0) {
      name = name.slice(0, -1);
    }
    name += '…';
  }
  ctx.fillText(name, nameX, rankY);

  // (我) 标记
  if (isSelf) {
    ctx.fillStyle = '#FF6B6B';
    ctx.font = '18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('(我)', nameX + ctx.measureText(name).width + 6, rankY);
  }

  // 分数
  ctx.textAlign = 'right';
  ctx.fillStyle = isSelf ? COLORS.scoreAccent : COLORS.score;
  ctx.font = (isSelf ? 'bold ' : '') + '26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(formatScore(item.score), DW - PADDING, rankY);
}

/** 绘制奖牌（几何风格） */
function drawMedal(cx, cy, rank) {
  const outerR = 20;
  const innerR = 14;
  const colors = rank === 1
    ? [COLORS.medalGold, COLORS.medalGoldInner]
    : rank === 2
    ? [COLORS.medalSilver, COLORS.medalSilverInner]
    : [COLORS.medalBronze, COLORS.medalBronzeInner];

  // 外圈
  ctx.fillStyle = colors[0];
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  // 内圈
  ctx.fillStyle = colors[1];
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fill();

  // 数字
  ctx.fillStyle = '#FFF';
  ctx.font = 'bold 18px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${rank}`, cx, cy + 1);
}

/** 关闭按钮 */
function drawCloseButton(pressed = false) {
  const btnW = 260, btnH = 60;
  const btnX = (DW - btnW) / 2;
  const btnY = DH - 100;

  ctx.fillStyle = pressed ? COLORS.closeBgPress : COLORS.closeBg;
  roundRect(ctx, btnX, btnY, btnW, btnH, 14);
  ctx.fill();

  ctx.fillStyle = pressed ? '#FFFFFF' : COLORS.closeText;
  ctx.font = '26px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('关闭', DW / 2, btnY + btnH / 2);

  // 存储按钮区域供交互检测
  drawCloseButton._rect = { x: btnX, y: btnY, w: btnW, h: btnH };
}

/** 获取关闭按钮区域（给 touch end 使用） */
function getCloseButtonRect() {
  const btnW = 260, btnH = 60;
  return {
    x: (DW - btnW) / 2,
    y: DH - 100,
    w: btnW,
    h: btnH,
  };
}

// ==================== 惯性滚动更新循环 ====================

function updateInertia() {
  if (isTouching) return;

  // 边界回弹
  if (scrollOffset < 0 && bounceOffset === 0 && velocity <= 0) {
    bounceVelocity = -scrollOffset * 0.15;
    bounceOffset = 0;
  } else if (scrollOffset > maxScroll && bounceOffset === 0 && velocity >= 0) {
    bounceVelocity = -(scrollOffset - maxScroll) * 0.15;
    bounceOffset = 0;
  }

  if (Math.abs(bounceVelocity) > 0.05) {
    bounceOffset += bounceVelocity;
    bounceVelocity *= 0.85;
    if (scrollOffset + bounceOffset < 0 && bounceVelocity < 0) {
      bounceVelocity *= -0.3;
      bounceOffset = -scrollOffset;
    }
    if (scrollOffset + bounceOffset > maxScroll && bounceVelocity > 0) {
      bounceVelocity *= -0.3;
      bounceOffset = maxScroll - scrollOffset;
    }
    if (Math.abs(bounceVelocity) < 0.1) {
      bounceOffset = 0;
      bounceVelocity = 0;
    }
  } else {
    bounceOffset = 0;
    bounceVelocity = 0;
  }

  // 惯性滚动
  if (Math.abs(velocity) > 0.2 && !isTouching && bounceOffset === 0) {
    scrollOffset += velocity;
    velocity *= 0.94;
    if (Math.abs(velocity) < 0.2) velocity = 0;
  }

  // 钳制
  scrollOffset = Math.max(0, Math.min(maxScroll, scrollOffset));

  // 动画 alpha
  const alphaSpeed = 0.08;
  if (Math.abs(animAlpha - animTarget) > 0.001) {
    animAlpha += (animTarget - animAlpha) * alphaSpeed;
    if (Math.abs(animAlpha - animTarget) < 0.002) animAlpha = animTarget;
  }

  // 加载动画帧
  if (isLoading) loadingFrame++;

  render();
  requestAnimationFrame(updateInertia);
}

// 启动更新循环
requestAnimationFrame(updateInertia);

// ==================== 触摸事件 ====================

wx.onTouchStart((e) => {
  if (e.touches.length > 0) {
    isTouching = true;
    velocity = 0;
    bounceOffset = 0;
    bounceVelocity = 0;
    touchStartY = e.touches[0].clientY;
    touchStartTime = Date.now();
    lastTouchY = touchStartY;
    lastTouchTime = touchStartTime;
    scrollStart = scrollOffset;

    // 检测关闭按钮按下
    const rect = getCloseButtonRect();
    const scaleX = DW / canvas.width;
    const scaleY = DH / canvas.height;
    const cx = touchStartY;
    const cy = e.touches[0].clientX;
    // 注意：touch 坐标是 (x, y) - clientX 是 x, clientY 是 y
    const tx = e.touches[0].clientX * scaleX;
    const ty = e.touches[0].clientY * scaleY;
    if (tx >= rect.x && tx <= rect.x + rect.w && ty >= rect.y && ty <= rect.y + rect.h) {
      closePressed = true;
      render();
    }
  }
});

wx.onTouchMove((e) => {
  if (e.touches.length > 0 && isTouching) {
    const currentY = e.touches[0].clientY;
    const dy = touchStartY - currentY;
    scrollOffset = Math.max(0, Math.min(maxScroll, scrollStart + dy));

    // 追踪速度
    const now = Date.now();
    const dt = Math.max(1, now - lastTouchTime);
    const moveDy = lastTouchY - currentY;
    velocity = moveDy / dt * 16;
    lastTouchY = currentY;
    lastTouchTime = now;

    // 取消按下态
    if (closePressed && Math.abs(dy) > 10) {
      closePressed = false;
    }

    render();
  }
});

wx.onTouchEnd((e) => {
  if (!isTouching) return;
  isTouching = false;

  if (closePressed) {
    closePressed = false;
    // 检测是否还在按钮范围内
    const rect = getCloseButtonRect();
    const scaleX = DW / canvas.width;
    const scaleY = DH / canvas.height;
    if (e.changedTouches.length > 0) {
      const tx = e.changedTouches[0].clientX * scaleX;
      const ty = e.changedTouches[0].clientY * scaleY;
      if (tx >= rect.x && tx <= rect.x + rect.w && ty >= rect.y && ty <= rect.y + rect.h) {
        // 按下态 -> 正常态 -> 延迟关闭
        render();
        setTimeout(() => {
          // 通知主域关闭（通过 postMessage 回传）
          wx.postMessage({ action: 'close' });
        }, 120);
        return;
      }
    }
  }

  // 结束触摸，让惯性接管
  const dt = Math.max(1, Date.now() - touchStartTime);
  const totalDy = touchStartY - (e.changedTouches[0] ? e.changedTouches[0].clientY : touchStartY);
  if (Math.abs(totalDy) < 3 && dt < 300) {
    // 点按（基本没动），停止
    velocity = 0;
  } else {
    // 用最后追踪到的速度
  }

  render();
});

// ==================== 消息监听 ====================

wx.onMessage((data) => {
  if (!data || !data.action) return;

  switch (data.action) {
    case 'show':
      isLoading = true;
      loadingFrame = 0;
      animAlpha = 0;
      animTarget = 0;
      friendData = [];
      closePressed = false;

      // 接收主域传入的自己的信息
      if (data.myAvatarUrl || data.myNickname) {
        myInfo = {
          avatarUrl: data.myAvatarUrl || '',
          nickname: data.myNickname || '',
          _score: data.myScore || 0,
        };
      } else {
        myInfo = null;
      }

      fetchFriendData(data.shareTicket || null);
      break;

    case 'updateScore':
      // 更新自己的分数后刷新
      if (data.score !== undefined && myInfo) {
        myInfo._score = data.score;
      }
      fetchFriendData(null);
      break;

    case 'hide':
      // 淡出动画
      animTarget = 0;
      break;

    default:
      break;
  }
});

// 初始化空白背景
ctx.fillStyle = COLORS.bg;
ctx.fillRect(0, 0, DW, DH);
