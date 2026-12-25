# v1.9.0 AI 美术生成记录（主体 56 张）

> 对应方案：`M4.7_AI美术全量重绘方案.md`（本次落地 B「主体优先」）。生成日期 2026-12-24。
> 生成方式：WorkBuddy 内置 ImageGen（`hy-image-3.5`）：透明主体类先输出纯白底（模型不支持透明底），再用 `buddy-image-processing` 抠图（matting）得到透明 PNG；场景/图标直接生成。
> 原始大图（`art_gen/p0、p1、p2/raw`、`processed`、`norm`、`prev`，约 100MB）只保存在本地、不入库（见 `.git/info/exclude`）；入库的成品在 `assets/art/**`（同名同 key，WebP），可用 `tools/build_art_ai.mjs` 从本地 `art_gen/` 重新导出。

## 1. 统一风格提示词（已由 P0 用户确认「通过」）

**Style prefix（每张都带）**

```
frosting pastel, light impasto style: warm dark-brown ink outlines (never pure black),
soft watercolor gradients, 2-3 tone cel shading with creamy buttermilk highlights,
milky pastel palette, light from upper left, subtle paper grain,
clean readable silhouette / sticker-like cutout. No text, no watermark.
```

- 透明主体：`Isolated on a seamless completely flat pure white background, no floor shadow, no gradient. Only this one creature/character/pet, no text, no watermark.` → 白底 PNG → matting。
- 场景：`Original 2D mobile RPG game scene illustration` + 4:3（2368×1728）+ 「底部约 1/4 为战斗地面带、中左留空、pastel 不脏」。
- 英雄：`Single chibi hero character, full body, 2-head-tall cute proportions, three-quarter view facing slightly right` + 职业设定（见 §2）。
- 挥击姿态：对已选立绘做 **edit**：`Using image 1, keep exactly the same character design, colors, outfit, face, proportions and art style. Change only the pose: ...`（由同一张立绘派生，保证同一角色）。
- 图标（P0 试做 2 张、本次未入 B 范围）：满版圆角徽章方图，程序加圆角 alpha；后续 P3 沿用。

## 2. 逐项生成要点

### 场景（6）— 1024×768 → `bg/<key>.webp`（q86）
| key | 画面要点 |
|---|---|
| ch1_meadow | 阳光草地、起伏绿丘、右丘奶白+珊瑚风车、红帽蘑菇、粉黄白花、蓝天奶云+右上暖阳、底部草地带 |
| ch2_forest | 暮色蘑菇森林、青绿树干、发光翡翠菇、洋红孢子、金色光柱、萤火、底部苔藓地 |
| ch3_dunes | 蜂蜜金沙丘、砂岩拱门/石柱、远处残碑、小仙人掌、杏色到浅青天空、左下暖阳、底部沙带 |
| ch4_frost | 圆润雪丘、浅青冰晶尖塔、覆雪冷杉、薰衣草到蜜桃晨曦+极光、雪带地面 |
| ch5_citadel | 深紫靛夜空+大金月、蘑菇形哥特城堡剪影（暖窗、绯红旌旗）、青绿丘陵、灯笼火星、石板地带 |
| tower_corridor | 星界回廊：漂浮古石柱/拱门+金色符文环、紫靛星云、星屑、金色光径地带 |

### BOSS（6）— 320×340 透明，底部对齐 → `boss/boss_<k>.webp`（q90）
| key | 造型 |
|---|---|
| slimeking | 圆胖亮绿史莱姆王、红披风金边、歪戴金冠、自信眼、小虎牙、肚内气泡 |
| sporeshroom | 紫帽金斑毒光菇王、奶白身体、尖牙坏笑、金叶小冠+紫孢子云 |
| scorpion | 蜜金甲壳沙蝎王、双大钳、上翘尾刺（绯红晶石）、金眼、小金冠、沙尘星光 |
| frostyeti | 蓬松白毛冰怪、浅冰蓝阴影、冰晶王冠、深蓝大眼、粉蓝鼻、小虎牙、雪花 |
| nightmushroom | 深靛紫星纹菇王、金星纹帽、金冠、深紫金边披风、粉红发光眼 |
| towerguard | 深靛球体+金白四角星核、浮空石臂/石足、金紫符文光环、金菱形饰 |

### 英雄（10 职业）— 立绘 420×300 → `hero/hero_<cls>.webp`；挥击 → `hero/hero_<cls>_attack.webp`；头像 → `avatar/avatar_<cls>.webp`（由立绘头部裁切，160×160）
| cls | 立绘设定（颜色沿用 `HERO_CFG`） | 挥击姿态（edit 派生） |
|---|---|---|
| novice | 珊瑚红圆帽+金扣、奶白短衫、珊瑚领巾、木杖、无披风、小芽呆毛 | 前冲杖指前方、金色火花、领巾扬起 |
| warrior | 焦橙战帽+金带+奶白羽饰、米色战袍、焦橙披风、金短剑、肩甲 | 前冲挥剑下劈、金色弧光、披风翻飞（P0 定稿） |
| berserker | 火焰刺猬红橙发、深棕皮甲+毛边、暗红破披风、金护腕、大斧 | 前冲双手大斧横挥、金色拖尾、怒吼 |
| paladin | 金色圆盔+天蓝宝石+奶白羽、象牙白袍金边、奶金披风、金战锤+金盾 | 前冲双手锤砸、金白冲击弧、举盾 |
| mage | 蓝色尖顶巫师帽+金带+星饰、浅蓝长袍金腰带、深蓝披风、星顶法杖 | 前倾杖指前方、蓝白星芒、帽檐摆动 |
| elementalist | 橙焰短发+余烬橙小尖帽、奶橙长袍金边、焦橙披风、火焰法杖 | 前倾火焰杖、旋涡橙焰爆发 |
| arcanist | 深紫尖兜帽+星漩涡纹、薰衣草袍+宇宙边、暗紫披风、虚空法杖+紫球 | 前倾虚空杖、紫色星系旋涡 |
| archer | 叶绿兜帽+羽饰、浅绿短衫+皮腰带、森林绿披风、绿叶短弓+箭囊 | 前倾拉放短弓、翠绿箭+风痕 |
| ranger | 深青绿兜帽+长围巾、薄荷短衫+皮带、青绿披风、青色长弓+箭囊 | 前倾拉放长弓、青绿箭+气流 |
| demonhunter | 深紫兜帽+一对小弯角饰、暗板岩紫甲+绯红边、暗紫披风、紧凑弩 | 前倾举弩射击、绯红箭+紫痕 |

### 小怪（6）— 240×240 → `enemy/<k>.webp`
slime_green（亮绿圆润，2 气泡）、slime_blue（天空蓝+头顶水滴冠+小侧臂）、slime_purple（紫罗兰+单颗小虎牙+俏皮眼）、bat（圆胖紫夜蝠+大耳+金眼）、ghost（奶蓝小幽灵+蘑菇帽檐+三瓣飘尾）、beetle（钢蓝分段甲壳石甲虫+六短腿）。

### 同伴（8）— 160×150 → `pet/pet_<k>.webp`
miner（金帽矿工菇+头灯+镐）、sprite（浅青风云灵+风旋+透明小翼）、fox（橙珊瑚火尾狐+火焰尾尖）、turtle（绿叶龟+六边甲纹+小芽）、thunderbird（奶黄金鸟+闪电冠+雷花）、star（奶金五角星灵+光晕）、oreling（板岩蓝矿灵+背生青晶）、gardener（可可棕帽园丁菇+围裙+薄荷浇水壶）。

## 3. 后处理流程（`tools/build_art_ai.mjs`）

1. 白底 PNG → `buddy-image-processing matting` → `art_gen/processed/<key>.png`（透明底；四角 alpha=0 已由 test-art 断言）。
2. `sharp` 裁 alpha 包围盒 → 等比缩放 → 按原画布底部居中贴放：
   - BOSS 320×340（左右留 8px、底留 8px）
   - 英雄 420×300（左右 10、底 6、内容高 ≤268）
   - 小怪 240×240（左右 14、底 10、内容高 ≤212）
   - 同伴 160×150（左右 8、底 6、内容高 ≤134）
   - 头像 160×160：从立绘 bbox 顶部取 `min(宽, 高×0.56)` 方形头部区域 → 148 内缩放 → 居中
3. WebP 输出：bg q86 / boss q90 / hero q90 / avatar q92 / enemy q88 / pet q88（alphaQuality 100, smartSubsample, effort 5）写入 `assets/art/**`；`manifest.json` 不变。
4. `tools/build_art.mjs` 已加 `AI_OUT` 跳过集：重跑旧矢量构建不会再覆盖这 56 张（其余 121 张照常生成）。

## 4. 体积与结果

| 类别 | 文件数 | v1.8 旧矢量 | v1.9 AI 成品 |
|---|---|---|---|
| bg 场景 | 6 | 150 KB | 637 KB（最大 ch2_forest 145 KB） |
| boss | 6 | 81 KB | 165 KB（最大 scorpion 31 KB） |
| hero（立绘+挥击） | 20 | 273 KB | 461 KB（最大 ranger_attack 28 KB） |
| avatar | 10 | 68 KB | 118 KB |
| enemy | 6 | 45 KB | 78 KB |
| pet | 8 | 41 KB | 61 KB |
| **合计 56** | 56 | **658 KB** | **1,519 KB** |

`assets/art` 总计 1,478 KB → **2,340 KB**（硬上限 5,500 KB）；APK 1.73 MB → **2.61 MB**（versionCode 13 / 1.9.0），低于方案按 4.5–5.2 MB 的预算——AI 插画大面积平涂压缩率高于预期，质量档已调高到 q86–q92，未再放大分辨率。

## 5. P3 图标 / UI / 品牌（v1.9.1，96 张）

用户追加确认后按同一风格前缀批量生成；P0 的 `equip_t3_weapon`、`skill_whirl` 直接复用（`art_gen/p0/raw` → `art_gen/p3/raw`），新生成 94 张、无需抠图（全部满版构图，图标用圆角遮罩）。

| 分组 | 关键提示词要点 | 输出 |
|---|---|---|
| 装备 42 | 徽章底按套系分色：t1 `warm sand-beige` / t2 `muted steel-blue` / t3 `deep-blue` / t4 `rich royal amber-brown` / 菇菇 `soft coral-rose` / 烈焰 `deep ember-crimson` / 荆棘 `deep forest-green`；符号按部位（weapon 斜 45° 剑 / helmet 头盔 / armor 胸甲 / boots 成对靴 / necklace 吊坠项链 / ring 宝石戒指）+ 套系主题（t1 朴素青铜皮革、t2 钢蓝+琥珀石、t3 天蓝+金翼+青色符文石、t4 金色+橙红宝石+星形饰、菇菇金奶油+红蘑菇（菌盖护手 / 蘑菇帽盔 / 蘑菇徽章胸甲 / 红蘑菇靴口 / 蘑菇吊坠 / 蘑菇宝石戒）、烈焰橙红+焰形纹、荆棘叶绿+藤蔓尖刺） | `equip/equip_<style>_<slot>.webp` 128×128 q90 |
| 技能 30 | 统一 `deep warm amber-brown` 底 + `<技能色>` 光晕；符号逐一按 `D.SKILLS` 设定（重击弧斩、旋风双弧、战吼号角、狂血红旋、血怒火拳、圣盾冲击、圣光壁垒、陨石、寒冰盾、烈焰风暴、炎爆、虚空湮灭、奥术涌动、箭雨、疾风步、爆裂箭、穿甲箭、穿云箭、猎杀印记、盾击、裂地斩、惩戒之锤、火球、熔岩喷发、奥术飞弹、毒箭、弱点狙击、屠龙箭、急救术、斗志） | `skill/skill_<k>.webp` 128×128 q90 |
| 符文 12 | 统一 `pale cream parchment` 底 + `<符文色>` 光环 + 象牙色符文石符号（锋锐刃 / 坚韧盾 / 贪欲金币 / 致命靶 / 专注沙漏 / 增幅四芒星 / 坚壁城垛+盾 / 回春嫩芽+露珠 / 荆棘藤盾 / 处决刃+月牙 / 灯芯烛焰 / 猎手弓+爪痕） | `rune/rune_<k>.webp` 128×128 q90 |
| 导航 5 | 圆角彩色徽章 + 单一大符号：传送门（金橙）/ 镐+水晶（板岩蓝）/ 幼苗土堆（叶绿）/ 奖杯星（柔紫）/ 皮背包（暖棕），按 24px 可读设计 | `ui/nav_<k>.webp` 96×96 q90 |
| 横幅 3 | 16:9 全景（主体居中带，上下留景），取中央 3:1：石质传送门+金色光涡 / 晶洞+矿车金矿+木梁 / 菜园+蘑菇稻草人+白栅栏 | `ui/banner_<k>.webp` 720×240 q86 |
| 纸纹面板 | `Seamless warm cream parchment paper texture`，无物体无边框；构建时 `.linear([1,1,1],[17,23,32])` 提亮到奶油色（内部 253/248/232）+ 矢量描边/虚线缝线/金钉 | `ui/panel.webp` 192×192 q92 |
| 应用图标 | 蘑菇主角（珊瑚红白点菌盖、奶油身体、大眼）+ 小绿史莱姆 + 草地晴天 → 512 圆角 rx112 PNG（png9 压缩 106 KB） | `brand/app_icon_512.png` |
| 启动页 | 9:16：蘑菇主角+史莱姆站在绿丘，金/紫巨菇、花朵、云、右上暖阳；下 1/3 留草坪；构建叠加矢量标题（与旧版坐标同比例） | `brand/splash.webp` 720×1280 q84 |
| Logo | 圆形奶油徽章内蘑菇主角头像 + 金环；裁中央 90% 圆遮罩 208px + 矢量「菇菇远征 / GUGU EXPEDITION」 | `brand/logo.webp` 640×240 q92 |

**P3 体积**：图标 84 张 496 KB、ui 9 文件 125 KB（含导航/横幅/面板）、brand 218 KB；`assets/art` 2,340 → **2,718 KB**（177 文件；上限 5,500）；APK **2.96 MB**（versionCode 14 / 1.9.1）。

**未做 / 后续**
- 品质框 6、空槽剪影 6（叠加件，保留矢量，与 AI 图标边缘兼容）；P4 VFX 12 组帧条保留矢量。
- 真机复验 v1.9.1。
- P3 图标（42 装备 + 30 技能 + 12 符文）、品质框/空槽、导航/横幅/面板/品牌、P4 VFX：本次未换，仍为原创矢量。P0 已试做 `skill_whirl`、`equip_t3_weapon` 两张图标样张（在 `art_gen/p0/raw`，未入库），如后续点头可继续。
- 真机复验 v1.9.0 待做。

---

## 6. P4 VFX 12 组帧条（v1.9.2）

用户看过候选预览后回「全部保留」；12 组全部由 AI 帧条替换，**未再手动重出**。

**提示词骨架（每组一份，仅改帧数、效果名与阶段）**

```
VFX sprite sheet strip for a 2D mobile RPG: one single horizontal row of exactly N equal square
frames side by side, evenly spaced, on a flat pure solid black background (#000000). Each frame
shows the same <effect> at a later stage, centered in its cell, drawn ONLY in luminous pure white
with pale warm-ivory highlights (bright glow fading smoothly into black), no colors, no lines or
borders, no dividing grid.
Sequence left to right: 1) ... N) ...
Bold stylized game VFX, clean crisp shapes with soft glow, consistent size and center across frames.
No text, no letters, no numbers, no watermark, no UI, no grid, no frame borders.
```

aspect_ratio=21:9 → 3104×1344；12 张 raw 合计约 25 MB（本地 `art_gen/p4/raw`，不入库）。

| key | n / S | 逐帧阶段 | 候选/成品 |
|---|---|---|---|
| hit | 6 / 192 | 星点 → 月牙弧 → 宽弧带火花 → 尾段变细 → 碎星 | 23 KB（原 5） |
| crit | 8 / 224 | 光点 → 8 芒星 → 冠环峰值 → 长射线 → 碎星 | 106 KB（原 28） |
| spin | 8 / 224 | 三弧旋涡由小到大旋转消散 | 98 KB（原 22） |
| ring | 8 / 256 | 小环 → 扩环带星点 → 碎环 | 119 KB（原 41） |
| beam | 6 / 256 | 左端亮球 → 半程射束 → 满宽白芯 → 变细消散 | 42 KB（原 7） |
| meteor | 10 / 288 | 5 帧斜落带尾 → 撞击闪 → 星爆扩环 → 余烬 | 162 KB（原 26） |
| rain | 8 / 192 | 多道斜落光箭 → 落点星闪 → 稀疏消散 | 39 KB（原 8） |
| burst | 8 / 224 | 紧凑闪 → 8 芒爆发 → 星爆带环 → 火星 | 81 KB（原 25） |
| shield | 10 / 256 | 环成形 → 球体+符纹微光 → 脉动 → 淡环碎点 | 208 KB（原 56） |
| shieldbreak | 8 / 192 | 环裂 → 晶片外飞 → 散落 → 余辉 | 83 KB（原 12） |
| burn | 4 / 128 | 单朵火焰四段摇曳（象牙内芯、余烬上浮） | 15 KB（原 3） |
| level | 10 / 256 | 星点 → 星+环 → 射线+上升星屑 → 淡环 | 131 KB（原 69） |

**matte 参数（预览与构建一致，小瑕疵都已处理）**
- 原图黑底存在 4–8 级底噪 + 约 30 级单元格缝线（会在 additive 叠加下显出淡矩形框）：`PED=14` 扣底噪、边缘 `SEAM=3px` 清零、外圈 `EW=max(4, side*6%)` smoothstep 羽化（同时柔化贴边大发光 `shield/shieldbreak/level/meteor` 的硬切）。
- alpha = `pow((max(r,g,b)-PED)/(255-PED), 0.92)*255*1.05`；RGB 归一化按去底噪后的 mx（与预览候选字节一致；Blender 端直接落盘 WebP q84，避免 sharp 二次有损转码）。
- 帧分割：按 n 等分列取每列中央正方形（边=列宽）——原始列中心与等分槽位偏差 ≤ 2% 帧宽，无需逐帧检测。

**结果**：成品 12 组 1,106 KB（与预览候选 md5 完全一致）；`assets/art` 2,718 → **3,523 KB**（177 文件）；APK **3,925,055 字节（约 3.74 MB）**，v1.9.2 / versionCode 15；`test-art` 78/0；logic 491、m46 101、m45 58、m3 35、m4 50、m42 43、inherit 9、audit、playtest 108s 全过。
**剩余**：品质框 6 / 空槽剪影 6 保留矢量；真机复验 v1.9.2。

