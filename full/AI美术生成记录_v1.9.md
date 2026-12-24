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

## 5. 未做 / 后续
- P3 图标（42 装备 + 30 技能 + 12 符文）、品质框/空槽、导航/横幅/面板/品牌、P4 VFX：本次未换，仍为原创矢量。P0 已试做 `skill_whirl`、`equip_t3_weapon` 两张图标样张（在 `art_gen/p0/raw`，未入库），如后续点头可继续。
- 真机复验 v1.9.0 待做。
