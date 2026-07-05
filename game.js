/**
 * game.js - 弹跳冲刺 (Bounce Dash) 游戏主入口
 * 微信小游戏原生框架，纯 JS + Canvas 实现
 */
import { GameManager } from './js/gameManager.js';
import { Leaderboard } from './js/leaderboard.js';

// 微信小游戏 Canvas 尺寸与设计分辨率适配
const canvas = wx.createCanvas();
const ctx = canvas.getContext('2d');

// 设计分辨率 750×1334（竖屏）
const DESIGN_WIDTH = 750;
const DESIGN_HEIGHT = 1334;

/** 根据屏幕实际宽高计算缩放比例与偏移 */
function calcLayout() {
  const sysInfo = wx.getSystemInfoSync();
  const screenWidth = sysInfo.screenWidth;
  const screenHeight = sysInfo.screenHeight;

  canvas.width = screenWidth;
  canvas.height = screenHeight;

  // 按宽度等比例缩放
  const scaleX = screenWidth / DESIGN_WIDTH;
  const scaleY = screenHeight / DESIGN_HEIGHT;
  const scale = Math.min(scaleX, scaleY);

  return {
    width: screenWidth,
    height: screenHeight,
    scale,
    offsetX: (screenWidth - DESIGN_WIDTH * scale) / 2,
    offsetY: (screenHeight - DESIGN_HEIGHT * scale) / 2,
  };
}

const layout = calcLayout();

// 初始化排行榜管理器
const leaderboard = new Leaderboard();

// 启动游戏管理器
const game = new GameManager(ctx, layout, DESIGN_WIDTH, DESIGN_HEIGHT, leaderboard);

// 启动游戏循环
game.start();
