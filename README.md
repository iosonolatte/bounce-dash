# 弹跳冲刺 (Bounce Dash)

微信小游戏 · 跑酷躲避类 · 纯 Canvas 手绘

## 玩法

点击屏幕蓄力跳跃，躲避尖刺、移动墙和飞弹。参考跳一跳手感 + Flappy Bird 即死机制。

- 按住蓄力 → 松手跳跃
- 连续躲避触发 Combo 加分
- 收集金币 + 道具（无敌之星 / 磁铁）
- 好友排行榜

## 快速开始

用**微信开发者工具**打开本项目文件夹，选择「小游戏」项目类型即可运行。

> 本项目基于微信小游戏原生框架（纯 JS + Canvas），零外部依赖，无需安装任何第三方库。

## 项目结构

```
bounce-dash/
├── game.js                 # 主入口
├── game.json               # 小游戏配置
├── project.config.json     # 开发者工具配置
└── js/
    ├── player.js           # 角色类
    ├── obstacle.js         # 障碍物管理
    ├── background.js       # 视差背景
    ├── gameManager.js      # 游戏主循环
    ├── ui.js               # UI层
    └── leaderboard.js      # 排行榜管理
openDataContext/
    ├── index.js            # 开放数据域（好友排行榜）
    └── index.json          # 开放数据域配置
```

## 技术栈

- 微信小游戏原生 API
- ES6+ Canvas 绘制
- 开放数据域（好友排行榜）
