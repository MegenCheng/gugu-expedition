# 菇菇远征（Gugu Expedition）

离线单机放置 RPG（原创同玩法作品），竖版自动战斗 + 点灯开装备 + 多技能构筑 + 背包与强化 + 关卡词缀 / 副本试炼 / 矿山 / 庄园 / 成就，Android 端用 WebView 壳打包，纯静态无依赖、断网可玩。

> 当前版本：**v1.9.2**（versionCode 15，Android 7.0+，APK 约 3.74 MB；场景/BOSS/英雄/图标/UI/品牌/VFX 等 164 张美术为 AI 同风格重绘）。v1.2.0、v1.6.0 已通过真机验证，v1.7.0–v1.9.2 待真机复验。

## 目录结构

```
.
├── 完整单机版开发计划.md        # 完整版的系统设计、数值、里程碑
├── mvp/                          # 最早的可玩原型（4 部位装备 + 点灯，已归档）
└── full/                         # 当前主线工程（v1.9.2）
    ├── index.html                # 页面骨架
    ├── style.css                 # 界面样式
    ├── js/
    │   ├── data.js               # 数值表：品质/部位/词条/套装/技能/符文/同伴/词缀/试炼/矿山/庄园/成就
    │   ├── logic.js              # 纯逻辑层（可 Node 直接单测）：掉落、属性、存档、词缀、试炼等
    │   ├── game.js               # 战斗层 Canvas：渲染、敌人、技能、特效、护盾、灼烧、词缀与试炼运行时
    │   ├── ui.js                 # 界面与交互：弹窗、背包、人物面板、存档、离线收益
    │   ├── audio.js              # 程序化 WebAudio：5 首 BGM + 25+ 音效
    │   └── art.js                # 美术资源清单/预加载/映射（加载失败或 ?art=0 回退矢量）
    ├── assets/art/               # 正式美术资产（WebP）：英雄/头像/小怪/BOSS/同伴/装备/技能/符文/场景/品质框/空槽/导航/横幅/VFX/启动页/Logo（约 1.48 MB）
    ├── tests/
    │   ├── logic.test.mjs        # 491 条逻辑单测（node 直接跑）
    │   ├── sim.mjs               # 18 小时数值模拟器（多技能/符文/套装/同伴/灯焰爆发/关卡词缀）
    │   └── sim-report.txt        # 定稿参数下的模拟报告
    ├── tools/
    │   ├── audit.mjs             # 无头 Chrome 全流程回归
    │   ├── test-m4.mjs           # M4 多技能槽/背包端到端测试
    │   ├── test-m42.mjs          # M4.2 符文/套装/同伴/扩容/BGM 端到端测试
    │   ├── test-m45.mjs          # v1.7 灯焰爆发/2 倍速/套装保护/构筑预设端到端测试
    │   ├── test-m46.mjs          # v1.8 词缀/首领机制/试炼端到端测试
    │   ├── build_art_ai.mjs      # v1.9 AI 美术构建（art_gen 原图 → assets/art 164 张：主体 56 + 图标/UI/品牌 96 + VFX 12）
    │   ├── test-m3.mjs           # M3 试炼/矿山/庄园/成就端到端测试
    │   ├── test-inherit.mjs      # 强化归部位专项测试
    │   ├── playtest.mjs          # 108 秒实时试玩
    │   ├── debug10.mjs           # 卡关/复活诊断脚本
    │   ├── make_icons.mjs        # 生成各密度桌面图标
    │   ├── test-art.mjs          # 美术验收（资产完整性/预加载/图标映射/?art=0 回退）
    │   ├── build_art.mjs         # 美术总构建（SVG → WebP + 桌面图标）
    │   └── art_lib.mjs / art_icons.mjs / art_scenes.mjs  # 原创矢量美术源生成器（其余 121 张）
    ├── android/                  # Android WebView 壳工程（aapt2+javac+d8+zipalign+apksigner 手动管线）
    └── release/                  # 签名 APK 产出目录（不纳入版本库）
```

## 本地运行

直接双击 `full/index.html`（Chrome / Edge）即可离线游玩；也可起一个静态服务器：

```bash
python -m http.server 8000 -d full
```

手机浏览器访问 `http://<电脑IP>:8000`，菜单里「添加到主屏幕」即可全屏离线运行。

## 测试

```bash
cd full
node tests/logic.test.mjs        # 491 条逻辑单测
node tests/sim.mjs                # 18h 数值模拟（HOURS=18 node tests/sim.mjs；BURST=0 关闭爆发；AFFIX=0 关闭词缀）
node tools/audit.mjs              # 无头全流程回归（需本机 Chrome）
node tools/test-m4.mjs            # M4 端到端
node tools/test-m42.mjs           # M4.2 端到端
node tools/test-m45.mjs           # v1.7 端到端（58 项）
node tools/test-m46.mjs           # v1.8 端到端（101 项）
node tools/build_art_ai.mjs       # 从本地 art_gen/ 重新导出 164 张 AI 美术（源图不入库；--only equip|skill|rune|ui|brand|fx）
node tools/test-m3.mjs            # M3 端到端（35 项）
node tools/test-inherit.mjs       # 强化归部位
node tools/playtest.mjs           # 108 秒实时试玩
node tools/test-art.mjs           # M4-Art 美术验收（78 项）
```

重新生成美术资产（可选，需要构建期依赖 sharp）：

```bash
cd full/tools/.tooling && npm install sharp@0.33.5
cd ../.. && node tools/build_art.mjs
```

## 打包 Android APK

依赖 `D:/andtools` 下的 JDK 17 + Android SDK 34（`build-tools/34.0.0`、`platforms/android-34`）：

```bash
cd full
bash android/build_apk.sh
# 产出 release/gugu-expedition-<版本>.apk，v2+v3 签名
```

> 签名密钥 `android/gugu-release.keystore` 与 `release/*.apk` 不纳入版本库，需在构建机本地保留；升级安装必须使用同一密钥。

## 玩法概要

- **战斗**：上半屏自动战斗，5 章 × 20 关共 100 关 + 无尽塔；每 5 关 BOSS、每章末章节首领、BOSS 半血狂暴；幽灵菇（31 关起）与石甲虫（51 关起）两种特殊怪；**灯焰爆发**（命中/施放/击杀蓄能，满槽点击或 6 秒自动释放全屏 3.5× 攻击并清零技能冷却）；**2 倍速**（通关第 10 关解锁，只加速战斗时钟）。
- **点灯开装备**：消耗灯油开装备，更强自动换上；6 部位、6 档品质、随机词条、3 套套装（菇菇 / 烈焰 / 荆棘）2/4/6 件效果、30 抽必出史诗保底；**套装保护**默认开启（会拆散套装的更高战力掉落改为入包并提示，可在背包关闭）。
- **构筑预设**：3 槽，一键保存/应用当前 6 件装备 + 技能 + 符文 + 上阵同伴（装备按 uid 交换、强化与背包件数不变，失效件提示并保留当前装备）。
- **成长**：等级上限 60；Lv.10 选职业（战士/法师/射手），Lv.25 进阶；多技能槽（1→2→3），19→30 个技能（含灼烧、斩杀、护盾、自身增益），共享技能等级 Lv.1–20。
- **符文**：12 个被动符文 / 3 槽（Lv.15/30/45 解锁），按进度免费解锁。
- **背包与强化**：48 格可扩容至 72 / 96；锁定、5 档自动分解线、一键分解；强化归部位（`slotEnh`），换装零损失。
- **玩法（v1.8）**：关卡词缀（6 种 + 首领词缀，11 关起）、副本试炼 4 类（限时爆发 / 生存 / 首领连战 / 限制试炼，S–D 评级奖励，每日 2 次）、矿山（挖矿+科技）、庄园（4 块田种作物）、成就 32 项。
- **同伴**：8 只可解锁、最多上阵 3 只（通关 60 关解锁第 3 位）。
- **离线收益**：金币 + 灯油 + 矿镐 + 试炼次数（4 项各最多累计 2 次），上限 4 小时。

## 文档

- `full/README.md`：当前版本完整说明、更新记录与数值曲线
- `完整单机版开发计划.md`：完整版规划与里程碑
- `full/M4_多技能槽与背包方案.md`：M4 多技能槽与背包设计及实施备注
- `full/M4.2_内容与体验扩展方案.md`：M4 后续内容扩展设计与实施结果
- `full/M4-Art_美术完善方案.md`：美术去占位化方案与 v1.5.0/v1.6.0 实施结果
- `full/M4.5_v1.7_战斗操作与构筑预设方案.md`：v1.7 方案与实施结果（灯焰爆发 / 2 倍速 / 套装保护 / 构筑预设 / 存档 v5）
- `full/M4.6_v1.8_关卡词缀与副本试炼方案.md`：v1.8 方案与 §15 实施结果（词缀 / 首领机制 / 4 类试炼 / 存档 v6）
- `full/M4.7_AI美术全量重绘方案.md`：v1.9 方案与实施结果（B 主体 56 + P3 图标/UI/品牌 96 + P4 VFX 12 张已落地）
- `full/M4.8_v2.0_多角色玩法方案.md`：v2.0 方案（未实施）—— 多角色槽 / 独立进度 / 存档 v7 / 整号导出 / 切换流程 / 测试计划
- `full/AI美术生成记录_v1.9.md`：164 张 AI 美术的提示词、设定要点、后处理与体积记录

## 版本

- v1.9.1：P3 补齐 AI 同风格图标/UI/品牌 96 张（装备 42 / 技能 30 / 符文 12 / 导航 5 / 横幅 3 / 纸纹面板 / 应用图标 / Logo / 启动页）；AI 美术共 152 张，assets/art 2.65 MB，APK 约 2.96 MB（versionCode 14）
- v1.9.2：P4 VFX 12 组 AI 帧条（hit 6 / crit 8 / spin 8 / ring 8 / beam 6 / meteor 10 / rain 8 / burst 8 / shield 10 / shieldbreak 8 / burn 4 / level 10 帧；黑底单行帧条 → 去底噪/羽化/亮度 matte → S×n 横条）；AI 美术共 164 张，assets/art 3.44 MB，APK 约 3.74 MB（versionCode 15）
- v1.9.0：AI 同风格重绘主体 56 张（场景 6 / BOSS 6 / 英雄 10 立绘+挥击+头像 / 小怪 6 / 同伴 8；只改美术，存档仍 v6）；assets/art 2.29 MB；APK 约 2.49 MB（versionCode 13）
- v1.8.0：关卡词缀（6 种 + 首领词缀）、首领机制（双生半血分裂）、副本试炼 4 类（限时爆发 / 生存 / 首领连战 / 限制试炼，S–D 评级与奖励）；存档 v6 / `GUGU6.` 兼容 `GUGU2–5`；APK 约 1.65 MB（versionCode 12）
- v1.7.0：战斗与构筑体验（灯焰爆发键、2 倍速、套装保护、3 槽构筑预设；存档 v5 / `GUGU5.` 兼容旧码；APK 约 1.72 MB）
- v1.6.0：M4-Art 完整美术（补全品质框 6 / 空槽剪影 6 / 导航图标 5 / 9-slice 纸艺弹窗面板 / 3 张横幅 / 12 组 VFX 序列帧 / 启动页与进度条 / 英雄挥击姿态 10 张；APK 约 1.7 MB）
- v1.5.0：M4-Art 核心美术（10 职业手绘风立绘与头像、6 小怪、6 BOSS、8 同伴、42 装备图标、30 技能图标、12 符文图标、6 张章节场景、品牌图标与 Logo，APK 约 1.05 MB）
- v1.4.0：M4 后续内容（符文 / 30 技能 / 3 套装 / 同伴 8 / 背包扩容 / 成就 30 / 塔里程碑 / 新敌型 / 程序化 BGM）
- v1.2.0：M4.1 多技能槽 + 背包 + 强化归部位（真机验证通过）
- v1.1.0：M3 副本 / 矿山 / 庄园 / 成就 / 技能升级
- v1.0.3：同伴弹窗修复 + 人物面板
- v1.0.2：装备强化继承
- v1.0.1：修复 1-10 后卡关
- v1.0.0：核心完整版
