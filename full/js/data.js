/* 菇菇远征 v1.0 —— 数据表（纯数据，浏览器与 Node 共用） */
(function (root) {
  'use strict';
  var GG = root.GG = root.GG || {};
  var D = {};

  D.VERSION = 6;
  D.SAVE_KEY = 'gugu_expedition_save_v2';
  D.OLD_SAVE_KEY = 'gugu_expedition_save_v1';

  /* ================= v2.0：多角色（角色槽 / 独立进度） ================= */
  D.ROSTER_MAX = 3;              /* 角色槽数：每槽是一份完整独立角色存档 */
  D.ROSTER_NAME_MAX = 8;         /* 角色名最多字数 */
  D.GUIDE_STEPS = 4;             /* 新手引导步数（与 ui.js GUIDE 长度一致） */
  D.ROSTER_QUICK = {             /* 快速起步：Lv.10 自选基础职业 + 起步补给 */
    level: 10, gold: 500, oil: 30, books: 2,
    classes: ['warrior', 'mage', 'archer'],
    starterSlot: 'weapon', starterRar: 2, starterIlvl: 10, starterSet: 1
  };

  /* 品质：名称 / 颜色 / 倍率 / 词条条数 */
  D.RARITIES = [
    { key: 'common', name: '普通', color: '#9aa4b2', mult: 1.00, affixes: 0 },
    { key: 'fine',   name: '精良', color: '#3fae5a', mult: 1.25, affixes: 0 },
    { key: 'rare',   name: '稀有', color: '#3b8cff', mult: 1.55, affixes: 1 },
    { key: 'epic',   name: '史诗', color: '#9b59f5', mult: 1.95, affixes: 2 },
    { key: 'legend', name: '传说', color: '#ff9419', mult: 2.45, affixes: 3 },
    { key: 'myth',   name: '神话', color: '#ff4d5e', mult: 3.10, affixes: 3 }
  ];

  /* 6 个装备部位 */
  D.SLOTS = [
    { key: 'weapon',   name: '武器', stat: 'atk' },
    { key: 'helmet',   name: '头盔', stat: 'hp' },
    { key: 'armor',    name: '护甲', stat: 'def' },
    { key: 'boots',    name: '靴子', stat: 'spd' },
    { key: 'necklace', name: '项链', stat: 'crit' },
    { key: 'ring',     name: '戒指', stat: 'atkPct' }
  ];
  D.SLOT_BY_KEY = {};
  D.SLOTS.forEach(function (s) { D.SLOT_BY_KEY[s.key] = s; });

  D.STAT_LABEL = { atk: '攻击', hp: '生命', def: '防御', spd: '攻速', crit: '暴击', critDmg: '暴伤', atkPct: '攻击加成', lifesteal: '吸血' };
  D.STAT_SHORT = { atk: '攻', hp: '血', def: '防', spd: '速', crit: '暴', atkPct: '攻%' };

  /* 随机词条池：稀有 1 条、史诗 2 条、传说/神话 3 条 */
  D.AFFIXES = [
    { key: 'atk',       name: '攻击' },
    { key: 'hp',        name: '生命' },
    { key: 'def',       name: '防御' },
    { key: 'crit',      name: '暴击' },
    { key: 'critDmg',   name: '暴伤' },
    { key: 'spd',       name: '攻速' },
    { key: 'lifesteal', name: '吸血' }
  ];
  D.AFFIX_BY_KEY = {};
  D.AFFIXES.forEach(function (a) { D.AFFIX_BY_KEY[a.key] = a; });

  /* 套装：3 套，同一套按件数触发 2/4/6 件效果；item.set：0 非套装 / 1 菇菇 / 2 烈焰 / 3 荆棘 */
  D.SETS = [
    { id: 1, key: 'gugu', name: '菇菇', glyph: '菇', color: '#e0a52a', bg: '#fff1c9', border: '#e6b23a', rules: [
      { pieces: 2, text: '攻击 +10%', atkPct: 0.10 },
      { pieces: 4, text: '生命 +20%', hpPct: 0.20 },
      { pieces: 6, text: '攻速 +15%，暴击 +8%', spdMul: 1.15, critAdd: 0.08 }
    ] },
    { id: 2, key: 'fire', name: '烈焰', glyph: '焰', color: '#f0652f', bg: '#ffe3d6', border: '#ffad8c', rules: [
      { pieces: 2, text: '技能伤害 +12%', skillDmgMul: 1.12 },
      { pieces: 4, text: '攻击 +15%', atkPct: 0.15 },
      { pieces: 6, text: '技能冷却 -15%，技能伤害 +20%', skillCdMul: 0.85, skillDmgMul: 1.20 }
    ] },
    { id: 3, key: 'thorn', name: '荆棘', glyph: '棘', color: '#2f9e62', bg: '#dff3e4', border: '#8fd2a6', rules: [
      { pieces: 2, text: '生命 +15%', hpPct: 0.15 },
      { pieces: 4, text: '防御 +25%，受到伤害 -8%', defMul: 1.25, dmgTakenMul: 0.92 },
      { pieces: 6, text: '反伤 +35%，每秒回复 0.5% 生命', thornsAdd: 0.35, hpRegenPct: 0.005 }
    ] }
  ];
  D.SET_BY_ID = {}; D.SET_BY_KEY = {};
  D.SETS.forEach(function (x) { D.SET_BY_ID[x.id] = x; D.SET_BY_KEY[x.key] = x; });
  D.SET_CHANCE = 0.22; /* 稀有及以上装备成为套装部件的概率 */
  D.SET_PICK = [0.4, 0.3, 0.3]; /* 出套装时：菇菇 40% / 烈焰 30% / 荆棘 30% */

  /* 英雄基础属性 */
  D.BASE = { atk: 12, hp: 150, def: 2, spd: 1.0, crit: 0.15, critMult: 1.7 };
  D.LEVEL_GAIN = { atk: 1.0, hp: 10, def: 0.3 }; /* 每级固定加成 */
  D.LEVEL_CAP = 60;

  /* 职业：见习者 → 战士/法师/射手 → 6 个进阶 */
  D.CLASSES = {
    novice: {
      name: '见习者', tier: 0, desc: '还没找到自己道路的小菇菇。10 级后可以选择职业。',
      evolves: ['warrior', 'mage', 'archer'], evolveLv: 10, mods: {}
    },
    warrior: {
      name: '战士', tier: 1, parent: 'novice', desc: '生命 +20%，防御 +25%', evolves: ['berserker', 'paladin'], evolveLv: 25,
      mods: { hpMul: 1.2, defMul: 1.25 }
    },
    mage: {
      name: '法师', tier: 1, parent: 'novice', desc: '攻击 +18%，暴击 +5%', evolves: ['elementalist', 'arcanist'], evolveLv: 25,
      mods: { atkMul: 1.18, critAdd: 0.05 }
    },
    archer: {
      name: '射手', tier: 1, parent: 'novice', desc: '攻速 +15%，暴击 +8%', evolves: ['ranger', 'demonhunter'], evolveLv: 25,
      mods: { spdMul: 1.15, critAdd: 0.08 }
    },
    berserker: {
      name: '狂战士', tier: 2, parent: 'warrior', desc: '攻击 +25%，吸血 +3%', mods: { atkMul: 1.25, lifestealAdd: 0.03 }
    },
    paladin: {
      name: '圣盾骑士', tier: 2, parent: 'warrior', desc: '防御 +40%，受到伤害 -10%，反伤 25%', mods: { defMul: 1.4, dmgTakenMul: 0.9, thornsAdd: 0.25 }
    },
    elementalist: {
      name: '元素使', tier: 2, parent: 'mage', desc: '攻击 +10%，技能伤害 +50%，技能冷却 -20%', mods: { atkMul: 1.1, skillDmgMul: 1.5, skillCdMul: 0.8 }
    },
    arcanist: {
      name: '秘术师', tier: 2, parent: 'mage', desc: '暴击 +12%，暴伤 +35%', mods: { critAdd: 0.12, critMultAdd: 0.35 }
    },
    ranger: {
      name: '游侠', tier: 2, parent: 'archer', desc: '攻速 +20%，暴伤 +30%', mods: { spdMul: 1.2, critMultAdd: 0.3 }
    },
    demonhunter: {
      name: '猎魔人', tier: 2, parent: 'archer', desc: '攻击 +15%，对 BOSS 伤害 +35%', mods: { atkMul: 1.15, bossDmgMul: 1.35 }
    }
  };


  /* ================= M4：技能（多技能槽） =================
     target: near=自身前方半径内全部 / all=全体 / maxHp=血量最高的敌人 / self=自身（护盾/增益）
     pwr: 计入战力的等效倍率（非伤害技能按收益折算）
     buff: { atk, spd, lifesteal, dmgTaken, dur }  其中 dmgTaken 为负数表示减伤
     shield: 护盾量 = 最大生命 × shield（持续 shieldDur 秒） */
  D.SKILL_SLOT_MAX = 3;
  D.SKILLS = {
    /* 见习 */
    smash:       { key: 'smash',       name: '重击',     desc: '对近战范围内的敌人造成 180% 攻击伤害', cd: 5.0,  mult: 1.8, pwr: 1.8, target: 'near', radius: 150, fx: 'beam',   color: '#ffd166' },
    /* 战士系 */
    whirl:       { key: 'whirl',       name: '旋风斩',   desc: '对近战范围内的敌人造成 220% 攻击伤害', cd: 6.0,  mult: 2.2, pwr: 2.2, target: 'near', radius: 150, fx: 'spin',   color: '#ffffff' },
    warcry:      { key: 'warcry',      name: '战吼',     desc: '6 秒内攻击速度 +25%',                  cd: 12.0, mult: 0,   pwr: 1.0, target: 'self', fx: 'ring', color: '#ffb066', buff: { spd: 0.25, dur: 6 } },
    bloodwhirl:  { key: 'bloodwhirl',  name: '狂血旋斩', desc: '对近战范围内的敌人造成 280% 攻击伤害，并回复伤害的 15%', cd: 5.5, mult: 2.8, pwr: 2.8, target: 'near', radius: 150, fx: 'spin', color: '#ff6a5e', lifesteal: 0.15 },
    bloodrage:   { key: 'bloodrage',   name: '血怒',     desc: '6 秒内攻击 +25%、吸血 +8%',            cd: 14.0, mult: 0,   pwr: 1.3, target: 'self', fx: 'ring', color: '#ff6a5e', buff: { atk: 0.25, lifesteal: 0.08, dur: 6 } },
    holyshock:   { key: 'holyshock',   name: '圣盾冲击', desc: '对全体敌人造成 180% 攻击伤害，并回复 10% 生命', cd: 6.0, mult: 1.8, pwr: 1.9, target: 'all', fx: 'ring', color: '#ffe066', heal: 0.10 },
    holyshield:  { key: 'holyshield',  name: '圣光壁垒', desc: '获得 25% 最大生命的护盾（8 秒），期间受到伤害 -15%', cd: 16.0, mult: 0, pwr: 1.4, target: 'self', fx: 'ring', color: '#ffe066', shield: 0.25, shieldDur: 8, buff: { dmgTaken: -0.15, dur: 8 } },
    /* 法师系 */
    meteor:      { key: 'meteor',      name: '陨石术',   desc: '对全体敌人造成 150% 攻击伤害',        cd: 6.5,  mult: 1.5, pwr: 1.5, target: 'all',  fx: 'meteor', color: '#ff8a3d' },
    iceshield:   { key: 'iceshield',   name: '寒冰护盾', desc: '获得 20% 最大生命的护盾（8 秒）',      cd: 14.0, mult: 0,   pwr: 1.2, target: 'self', fx: 'ring', color: '#8fd3ff', shield: 0.20, shieldDur: 8 },
    firestorm:   { key: 'firestorm',   name: '烈焰风暴', desc: '对大范围敌人造成 270% 攻击伤害',      cd: 5.6,  mult: 2.7, pwr: 2.7, target: 'near', radius: 190, fx: 'meteor', color: '#ff7a2d' },
    pyroblast:   { key: 'pyroblast',   name: '炎爆',     desc: '对最强的敌人造成 420% 攻击伤害',      cd: 7.5,  mult: 4.2, pwr: 4.2, target: 'maxHp', fx: 'beam', color: '#ff8a3d' },
    void:        { key: 'void',        name: '虚空湮灭', desc: '对全体敌人造成 240% 攻击伤害',        cd: 7.5,  mult: 2.4, pwr: 2.4, target: 'all',  fx: 'rain', color: '#c39bff' },
    arcane:      { key: 'arcane',      name: '奥术涌动', desc: '6 秒内攻击 +20%、攻击速度 +15%',       cd: 13.0, mult: 0,   pwr: 1.2, target: 'self', fx: 'ring', color: '#c39bff', buff: { atk: 0.20, spd: 0.15, dur: 6 } },
    /* 射手系 */
    arrowrain:   { key: 'arrowrain',   name: '箭雨',     desc: '对全体敌人造成 140% 攻击伤害',        cd: 5.5,  mult: 1.4, pwr: 1.4, target: 'all',  fx: 'rain', color: '#8fe06a' },
    windstep:    { key: 'windstep',    name: '疾风步',   desc: '5 秒内攻击速度 +30%',                  cd: 11.0, mult: 0,   pwr: 1.0, target: 'self', fx: 'ring', color: '#8fe06a', buff: { spd: 0.30, dur: 5 } },
    explode:     { key: 'explode',     name: '爆裂箭',   desc: '对全体敌人造成 200% 攻击伤害',        cd: 5.0,  mult: 2.0, pwr: 2.0, target: 'all',  fx: 'rain', color: '#8fe06a' },
    armorpierce: { key: 'armorpierce', name: '穿甲箭',   desc: '对前方 230 范围里的敌人造成 320% 攻击伤害', cd: 6.5, mult: 3.2, pwr: 3.2, target: 'near', radius: 230, fx: 'beam', color: '#ffe08a' },
    pierce:      { key: 'pierce',      name: '穿云箭',   desc: '对最强的敌人造成 420% 攻击伤害',      cd: 5.5,  mult: 4.2, pwr: 4.2, target: 'maxHp', fx: 'beam', color: '#ffd166' },
    huntmark:    { key: 'huntmark',    name: '猎杀印记', desc: '6 秒内攻击 +30%',                      cd: 15.0, mult: 0,   pwr: 1.2, target: 'self', fx: 'ring', color: '#ffd166', buff: { atk: 0.30, dur: 6 } },
    /* ===== M4.2 新增 11 个技能 ===== */
    shieldbash:     { key: 'shieldbash',     name: '盾击',     desc: '对近战范围内的敌人造成 210% 攻击伤害，并获得 8% 最大生命的护盾（6 秒）', cd: 9.0,  mult: 2.1, pwr: 1.9, target: 'near', radius: 150, fx: 'ring', color: '#ffb066', shield: 0.08, shieldDur: 6 },
    earthsplit:     { key: 'earthsplit',     name: '裂地斩',   desc: '对近战范围内的敌人造成 330% 攻击伤害，对生命低于 35% 的目标伤害 ×1.4', cd: 7.5, mult: 3.3, pwr: 3.3, target: 'near', radius: 150, fx: 'spin', color: '#ff6a5e', execute: 0.35 },
    holysmite:      { key: 'holysmite',      name: '惩戒之锤', desc: '对全体敌人造成 160% 攻击伤害，并回复 8% 生命', cd: 7.0, mult: 1.6, pwr: 1.7, target: 'all', fx: 'ring', color: '#ffe066', heal: 0.08 },
    fireball:       { key: 'fireball',       name: '火球术',   desc: '对最强的敌人造成 260% 攻击伤害，并使其灼烧 4 秒（每秒 30% 攻击）', cd: 5.5, mult: 2.6, pwr: 2.6, target: 'maxHp', fx: 'beam', color: '#ff8a3d', burn: { ratio: 0.30, dur: 4 } },
    lavaburst:      { key: 'lavaburst',      name: '熔岩喷发', desc: '对大范围敌人造成 180% 攻击伤害，并使其灼烧 4 秒（每秒 45% 攻击）', cd: 8.0, mult: 1.8, pwr: 2.2, target: 'near', radius: 190, fx: 'meteor', color: '#ff7a2d', burn: { ratio: 0.45, dur: 4 } },
    arcanemissiles: { key: 'arcanemissiles', name: '奥术飞弹', desc: '对全体敌人造成 120% 攻击伤害（高频小技能）', cd: 3.5, mult: 1.2, pwr: 1.2, target: 'all', fx: 'rain', color: '#c39bff' },
    poisonarrow:    { key: 'poisonarrow',    name: '毒箭',     desc: '对最强的敌人造成 190% 攻击伤害，并使其中毒灼烧 4 秒（每秒 25% 攻击）', cd: 4.5, mult: 1.9, pwr: 1.9, target: 'maxHp', fx: 'beam', color: '#8fe06a', burn: { ratio: 0.25, dur: 4 } },
    snipe:          { key: 'snipe',          name: '弱点狙击', desc: '对最强的敌人造成 360% 攻击伤害，对生命低于 35% 的目标伤害 ×1.4', cd: 6.5, mult: 3.6, pwr: 3.6, target: 'maxHp', fx: 'beam', color: '#ffe08a', execute: 0.35 },
    dragonbane:     { key: 'dragonbane',     name: '屠龙箭',   desc: '对最强的敌人造成 300% 攻击伤害，对生命低于 35% 的目标伤害 ×1.4', cd: 5.5, mult: 3.0, pwr: 3.0, target: 'maxHp', fx: 'beam', color: '#ffd166', execute: 0.35 },
    firstaid:       { key: 'firstaid',       name: '急救术',   desc: '回复 15% 生命，并获得 8% 最大生命的护盾（6 秒）', cd: 22.0, mult: 0, pwr: 1.3, target: 'self', fx: 'ring', color: '#7fe0a0', heal: 0.15, shield: 0.08, shieldDur: 6 },
    fighting:       { key: 'fighting',       name: '斗志',     desc: '6 秒内攻击 +15%、暴击率 +8%', cd: 14.0, mult: 0, pwr: 1.1, target: 'self', fx: 'ring', color: '#ffd166', buff: { atk: 0.15, crit: 0.08, dur: 6 } }
  };
  /* 各职业自身新增的技能（顺序 = 技能池优先顺序，第 1 个是招牌技能）；父职业的 own 会递归继承 */
  D.CLASS_OWN_SKILLS = {
    novice: ['smash'],
    warrior: ['whirl', 'warcry', 'shieldbash'],      berserker: ['bloodwhirl', 'bloodrage', 'earthsplit'], paladin: ['holyshock', 'holyshield', 'holysmite'],
    mage: ['meteor', 'iceshield', 'fireball'],       elementalist: ['firestorm', 'pyroblast', 'lavaburst'], arcanist: ['void', 'arcane', 'arcanemissiles'],
    archer: ['arrowrain', 'windstep', 'poisonarrow'], ranger: ['explode', 'armorpierce', 'snipe'],     demonhunter: ['pierce', 'huntmark', 'dragonbane']
  };
  /* 通用技能：追加在每个职业技能池末尾（新增技能排后，不打乱旧档自动填充） */
  D.UNIVERSAL_SKILLS = ['firstaid', 'fighting'];

  /* ================= M4.2：符文（被动） ================= */
  D.RUNE_SLOTS_UNLOCK = [15, 30, 45]; /* 第 1/2/3 个符文槽解锁等级 */
  D.RUNES = [
    { key: 'keen',    name: '锋锐', desc: '攻击 +8%',              need: '达到 Lv.5',        check: function (s) { return (s.level || 1) >= 5; },   mods: { atkMul: 1.08 } },
    { key: 'tough',   name: '坚韧', desc: '生命 +12%',             need: '达到 Lv.10',       check: function (s) { return (s.level || 1) >= 10; },  mods: { hpMul: 1.12 } },
    { key: 'greed',   name: '贪欲', desc: '金币获取 +15%',         need: '通关第 15 关',     check: function (s) { return (s.cleared || 0) >= 15; }, mods: { goldMul: 1.15 } },
    { key: 'lethal',  name: '致命', desc: '暴击率 +5%',            need: '达到 Lv.20',       check: function (s) { return (s.level || 1) >= 20; },  mods: { critAdd: 0.05 } },
    { key: 'focus',   name: '专注', desc: '技能冷却 -10%',         need: '通关第 30 关',     check: function (s) { return (s.cleared || 0) >= 30; }, mods: { skillCdMul: 0.90 } },
    { key: 'amplify', name: '增幅', desc: '技能伤害 +18%',         need: '达到 Lv.30',       check: function (s) { return (s.level || 1) >= 30; },  mods: { skillDmgMul: 1.18 } },
    { key: 'bulwark', name: '坚壁', desc: '护盾量 +30%',           need: '通关第 40 关',     check: function (s) { return (s.cleared || 0) >= 40; }, mods: { shieldBoost: 1.30 } },
    { key: 'regen',   name: '回春', desc: '每秒回复 0.6% 最大生命', need: '庄园累计收获 5 次', check: function (s) { return ((s.life && s.life.harvest) || 0) >= 5; }, mods: { hpRegenPct: 0.006 } },
    { key: 'thorns',  name: '荆棘', desc: '反伤 +15%',             need: '达到 Lv.35',       check: function (s) { return (s.level || 1) >= 35; },  mods: { thornsAdd: 0.15 } },
    { key: 'execute', name: '处决', desc: '对 BOSS 伤害 +20%',     need: '通关第 60 关',     check: function (s) { return (s.cleared || 0) >= 60; }, mods: { bossDmgMul: 1.20 } },
    { key: 'wick',    name: '灯芯', desc: '灯油恢复速度 +15%',     need: '累计点灯 300 次',  check: function (s) { return (s.totalLamps || 0) >= 300; }, mods: { oilRegenMul: 1.15 } },
    { key: 'hunter',  name: '猎手', desc: '暴击伤害 +25%',         need: '达到 Lv.45',       check: function (s) { return (s.level || 1) >= 45; },  mods: { critMultAdd: 0.25 } }
  ];
  D.RUNE_BY_KEY = {};
  D.RUNES.forEach(function (r) { D.RUNE_BY_KEY[r.key] = r; });

  /* ================= M4：背包 ================= */
  D.BAG_SIZE = 48;          /* 初始容量 */
  D.BAG_CAP_STEP = 24;      /* 每次扩容 +24 → 72 → 96 */
  D.BAG_MAX_CAP = 2;        /* 最多扩容 2 次（96 格） */
  D.BAG_UPGRADES = [
    { cap: 1, cleared: 30, gold: 8000, ore: 0 },
    { cap: 2, cleared: 70, gold: 35000, ore: 200 }
  ];
  D.AUTO_SALVAGE_MIN = -1; /* 不自动分解 */
  D.AUTO_SALVAGE_MAX = 3;  /* 普通(0) / 精良(1) / 稀有(2) / 史诗(3) 及以下自动分解 */
  D.AUTO_SALVAGE_DEFAULT = 1;
  D.TOWER_MILESTONE = 10;  /* 无尽塔每 10 层首通里程碑奖励 */

  /* ================= v1.7：战斗爆发键 / 2 倍速 / 构筑预设 ================= */
  D.BURST = {
    max: 100,
    gainHit: 3,      /* 普攻弹道命中一只敌人 */
    gainSkill: 5,    /* 每次成功施放技能（按施放计一次，与目标数无关） */
    gainKill: 4,     /* 击杀一只敌人 */
    mult: 3.5,       /* 全屏爆发：攻击 × 3.5 */
    autoDelay: 6,    /* 满槽后自动释放等待（秒，战斗时钟） */
    resetCd: true    /* 释放后所有技能槽冷却清零 */
  };
  D.SPEED2_UNLOCK_CLEARED = 10; /* 通关第 10 关解锁 2 倍速 */
  D.PRESET_SLOTS = 3;           /* 构筑预设槽数 */

  /* ================= v1.8：关卡词缀 / 首领机制 / 副本试炼 ================= */
  D.AFFIX_FREE_UNTIL = 10;      /* 第 1–10 关无词缀，第 11 关起每关 1 个 */
  D.STAGE_AFFIX = {
    regen:  { key: 'regen',  name: '再生',   glyph: '生', color: '#3fae5a', short: '每5秒回2%',
              desc: '敌人每 5 秒回复 2% 最大生命', regenPct: 0.02, regenEvery: 5 },
    thorns: { key: 'thorns', name: '荆棘甲', glyph: '棘', color: '#e08a3d', short: '反伤4%',
              desc: '敌人受击时反弹本次伤害的 4%（单次不超过你最大生命的 2.5%，可被护盾吸收）', reflectPct: 0.04, reflectCap: 0.025 },
    slow:   { key: 'slow',   name: '迟缓',   glyph: '缓', color: '#6f8fe8', short: '攻速-15%',
              desc: '你的攻击速度降低 15%', heroSpdMul: 0.85 },
    twin:   { key: 'twin',   name: '双生',   glyph: '双', color: '#b06fe0', short: '半血分裂',
              desc: 'BOSS 生命降到一半时分裂成两只小 BOSS（各 35% 生命、攻击 75%）', bossOnly: true,
              splitAt: 0.5, splitHpPct: 0.35, splitAtkMul: 0.75, splitGapMul: 1.1 },
    swift:  { key: 'swift',  name: '疾行',   glyph: '疾', color: '#3fb6c9', short: '移速+25%',
              desc: '敌人移动速度 +25%，攻击间隔 -10%', enemySpdMul: 1.25, enemyGapMul: 0.9 },
    rage:   { key: 'rage',   name: '狂怒',   glyph: '怒', color: '#e0503d', short: '攻击+15%',
              desc: '敌人攻击力 +15%', enemyAtkMul: 1.15 }
  };
  /* 按章节轮换：normal 普通关池（按关序取模）、boss 首领池（按本章第几个 BOSS 取模） */
  D.AFFIX_POOL = [
    { normal: ['regen', 'slow'],                  boss: ['regen'] },
    { normal: ['regen', 'slow', 'thorns'],        boss: ['regen', 'thorns'] },
    { normal: ['slow', 'thorns', 'swift'],        boss: ['twin', 'thorns'] },
    { normal: ['regen', 'thorns', 'swift', 'rage'], boss: ['twin', 'swift'] },
    { normal: ['thorns', 'swift', 'rage', 'regen'], boss: ['rage', 'twin'] }
  ];
  D.AFFIX_POOL_TOWER = {
    normal: ['regen', 'slow', 'thorns', 'swift', 'rage'],
    boss: ['twin', 'thorns', 'rage', 'regen']
  };

  /* 试炼（替代旧 3 副本）：真实战斗 + S–D 评级 */
  D.CHALLENGES = [
    { key: 'dps', name: '限时爆发', glyph: '爆', color: '#f0652f', mode: 'dps', dur: 60, max: 2, recoverSec: 3 * 3600,
      desc: '60 秒内对训练桩打出尽可能高的伤害', rule: '60 秒 · 全技能 + 灯焰爆发' },
    { key: 'survive', name: '生存试炼', glyph: '守', color: '#3fae5a', mode: 'survive', dur: 45, max: 2, recoverSec: 3 * 3600,
      desc: '在持续增援的敌群中撑过 45 秒（击杀不回血）', rule: '45 秒 · 场上最多 5 只' },
    { key: 'bossrush', name: '首领连战', glyph: '王', color: '#9b59f5', mode: 'bossrush', dur: 180, max: 2, recoverSec: 4 * 3600,
      desc: '连续击败 3 个首领，期间不回复生命', rule: '3 连首领 · 不回复' },
    { key: 'restrict', name: '限制试炼', glyph: '限', color: '#3b8cff', mode: 'restrict', dur: 120, max: 2, recoverSec: 4 * 3600,
      desc: '在今日限制下击败首领（禁技 / 禁爆发 / 禁符文每日轮换）', rule: '每日限制 · 单个首领' }
  ];
  D.CHALLENGE_BY_KEY = {};
  D.CHALLENGES.forEach(function (c) { D.CHALLENGE_BY_KEY[c.key] = c; });
  D.CH_RESTRICTIONS = [
    { key: 'noskill', name: '禁技', desc: '技能槽全部失效，只能普攻与灯焰爆发' },
    { key: 'noburst', name: '禁爆发', desc: '灯焰爆发不可用' },
    { key: 'norune',  name: '禁符文', desc: '符文不生效（属性按无符文计算）' }
  ];
  D.CH_RESTRICTION_BY_KEY = {};
  D.CH_RESTRICTIONS.forEach(function (r) { D.CH_RESTRICTION_BY_KEY[r.key] = r; });
  D.CH_TIER_ORDER = ['D', 'C', 'B', 'A', 'S'];
  D.CH_TIER_COLOR = { S: '#ff9419', A: '#9b59f5', B: '#3b8cff', C: '#3fae5a', D: '#9aa4b2' };
  D.CH_TIER_MULT = { S: 1, A: 0.75, B: 0.5, C: 0.25, D: 0 };
  D.CH_GEAR_TIER = { S: 4, A: 3, B: 2, C: 1, D: 0 };
  D.CH_BOSS = { bossrush: { hpMul: 0.8, atkMul: 0.85, count: 3 }, restrict: { hpMul: 1, atkMul: 1, count: 1 } };
  D.CH_SURVIVE = { maxAlive: 5, spawnEvery: 1.5, firstSpawn: 0.8 };
  D.CH_DPS = { dummyHp: 1e15, dummyX: 150, dummyScale: 1.25 };
  /* 限时爆发评级：score / (入场战力 × 60 / 2.3) 的阈值（实施时用 playtest 校准） */
  D.CH_DPS_TIER = { S: 1.15, A: 1.0, B: 0.85, C: 0.65 };
  D.CH_BOSS_HP_CAP = 0; /* 预留 */

  /* ================= v2.1：遗物（12 件 / 3 槽） ================= */
  D.RELIC_SLOTS_UNLOCK = [30, 60, 90]; /* 通关第 30 / 60 / 90 关解锁 3 个遗物槽 */
  D.RELICS = [
    { key: 'bloodcup',   name: '血杯',     glyph: '血', color: '#e0503d', need: '通关第 40 关',
      desc: '吸血 +5%，但最大生命 -10%', mods: { lifestealAdd: 0.05, hpMul: 0.90 },
      check: function (s) { return (s.cleared || 0) >= 40; } },
    { key: 'ember',      name: '余烬之心', glyph: '烬', color: '#ff8a3d', need: '通关第 45 关',
      desc: '灯焰爆发倍率 +1.0（3.5→4.5），但灯焰充能速度 -15%', mods: { burstMultAdd: 1.0, burstGainMul: 0.85 },
      check: function (s) { return (s.cleared || 0) >= 45; } },
    { key: 'warden',     name: '守夜灯',   glyph: '灯', color: '#3bb6d9', need: '任意试炼获得 S 评级',
      desc: '护盾量 +40%；护盾被击破时对全体敌人造成最大生命 8% 的伤害',
      mods: { shieldBoost: 1.4, shieldBreakPct: 0.08 },
      check: function (s) { var b = s.chBest || {}; return D.CHALLENGES.some(function (c) { return b[c.key] === 'S'; }); } },
    { key: 'feather',    name: '疾风羽',   glyph: '羽', color: '#4fb8e8', need: '通关第 50 关',
      desc: '攻速 +12%，但暴击率 -5%', mods: { spdMul: 1.12, critAdd: -0.05 },
      check: function (s) { return (s.cleared || 0) >= 50; } },
    { key: 'glutton',    name: '贪食袋',   glyph: '袋', color: '#e0a52a', need: '通关第 65 关',
      desc: '金币获取 +30%，但灯油恢复速度 -10%', mods: { goldMul: 1.30, oilRegenMul: 0.90 },
      check: function (s) { return (s.cleared || 0) >= 65; } },
    { key: 'thorncrown', name: '荆棘冠冕', glyph: '棘', color: '#2f9e62', need: '通关第 70 关',
      desc: '反伤 +50%，但受到伤害 +8%', mods: { thornsAdd: 0.50, dmgTakenMul: 1.08 },
      check: function (s) { return (s.cleared || 0) >= 70; } },
    { key: 'hourglass',  name: '秘术沙漏', glyph: '漏', color: '#9b59f5', need: '通关第 80 关',
      desc: '技能冷却 -18%，但技能伤害 -8%', mods: { skillCdMul: 0.82, skillDmgMul: 0.92 },
      check: function (s) { return (s.cleared || 0) >= 80; } },
    { key: 'hunter',     name: '猎手印记', glyph: '猎', color: '#b06fe0', need: '通关第 85 关',
      desc: '对 BOSS 伤害 +35%，但对普通怪伤害 -6%', mods: { bossDmgMul: 1.35, normalDmgMul: 0.94 },
      check: function (s) { return (s.cleared || 0) >= 85; } },
    { key: 'finale',     name: '终焉印记', glyph: '终', color: '#ff4d5e', need: '通关第 100 关',
      desc: '斩杀阈值 +10%（生命低于 45% 即触发斩杀）', mods: { executeAdd: 0.10 },
      check: function (s) { return (s.cleared || 0) >= 100; } },
    { key: 'bulwark',    name: '磐石徽记', glyph: '磐', color: '#6f8299', need: '累计挖矿 50 次',
      desc: '防御 +60%，但攻速 -8%', mods: { defMul: 1.60, spdMul: 0.92 },
      check: function (s) { return ((s.life && s.life.digs) || 0) >= 50; } },
    { key: 'seed',       name: '复苏之种', glyph: '种', color: '#5ee08a', need: '累计收获 30 次',
      desc: '每秒回复 1% 最大生命，但攻击 -8%', mods: { hpRegenPct: 0.010, atkMul: 0.92 },
      check: function (s) { return ((s.life && s.life.harvest) || 0) >= 30; } },
    { key: 'cinder',     name: '灼热核心', glyph: '核', color: '#ff7a2d', need: '累计点灯 500 次',
      desc: '灼烧伤害 +60%', mods: { burnMul: 1.60 },
      check: function (s) { return (s.totalLamps || 0) >= 500; } }
  ];
  D.RELIC_BY_KEY = {};
  D.RELICS.forEach(function (r) { D.RELIC_BY_KEY[r.key] = r; });

  /* ================= v2.1：菇灵觉醒（Lv.60 后经验转精华 → 9 天赋） ================= */
  D.TALENT_UNLOCK_LV = 60;
  D.ESSENCE_RATE = 0.25;          /* Lv.60 后击杀经验转化为菇灵精华的比例 */
  D.TOWER_MILESTONE_ESSENCE = 25; /* 无尽塔里程碑：每层另给 25 精华（层数 × 25） */
  D.TALENT_BRANCHES = [
    { key: 'blade',   name: '锋', title: '锋之悟', color: '#f0652f', bg: '#ffe7dc', desc: '攻击 · 技能 · 首领' },
    { key: 'guard',   name: '守', title: '守之悟', color: '#2f9e62', bg: '#dff3e4', desc: '生命 · 防御 · 回复' },
    { key: 'fortune', name: '富', title: '富之悟', color: '#d99a12', bg: '#fff1c9', desc: '金币 · 灯油 · 灯焰' }
  ];
  D.TALENT_BY_BRANCH = {};
  D.TALENT_BRANCHES.forEach(function (b) { D.TALENT_BY_BRANCH[b.key] = []; });
  D.TALENTS = [
    { id: 'blade1', branch: 'blade',   tier: 1, name: '锋刃',     desc: '攻击 +8%',                       cost: 400,  mods: { atkMul: 1.08 } },
    { id: 'blade2', branch: 'blade',   tier: 2, name: '破势',     desc: '对 BOSS 伤害 +15%',              cost: 1200, need: 'blade1', mods: { bossDmgMul: 1.15 } },
    { id: 'blade3', branch: 'blade',   tier: 3, name: '终式',     desc: '技能伤害 +12%，技能冷却 -6%',     cost: 3000, need: 'blade2', mods: { skillDmgMul: 1.12, skillCdMul: 0.94 } },
    { id: 'guard1', branch: 'guard',   tier: 1, name: '根性',     desc: '生命 +10%',                       cost: 400,  mods: { hpMul: 1.10 } },
    { id: 'guard2', branch: 'guard',   tier: 2, name: '铁壁',     desc: '防御 +20%，受到伤害 -5%',         cost: 1200, need: 'guard1', mods: { defMul: 1.20, dmgTakenMul: 0.95 } },
    { id: 'guard3', branch: 'guard',   tier: 3, name: '回生',     desc: '每秒回复 0.8% 生命，护盾量 +20%', cost: 3000, need: 'guard2', mods: { hpRegenPct: 0.008, shieldBoost: 1.20 } },
    { id: 'fort1',  branch: 'fortune', tier: 1, name: '拾荒',     desc: '金币获取 +15%',                   cost: 400,  mods: { goldMul: 1.15 } },
    { id: 'fort2',  branch: 'fortune', tier: 2, name: '精炼',     desc: '灯油恢复速度 +20%',               cost: 1200, need: 'fort1', mods: { oilRegenMul: 1.20 } },
    { id: 'fort3',  branch: 'fortune', tier: 3, name: '灯焰精通', desc: '灯焰爆发倍率 +0.5，灯焰充能 +15%', cost: 3000, need: 'fort2', mods: { burstMultAdd: 0.5, burstGainMul: 1.15 } }
  ];
  D.TALENT_BY_ID = {};
  D.TALENTS.forEach(function (t) {
    D.TALENT_BY_ID[t.id] = t;
    if (D.TALENT_BY_BRANCH[t.branch]) D.TALENT_BY_BRANCH[t.branch].push(t);
  });

  /* 同伴：共 4 只，首次击败对应关卡的 BOSS 解锁，可上阵 2 只 */
  D.COMPANIONS = [
    { key: 'miner',  name: '矿工菇', desc: '金币获取 +20%',           mods: { goldMul: 1.2 },                  unlockStage: 5,  unlockShort: '第 5 关 BOSS' },
    { key: 'sprite', name: '风精灵', desc: '攻击速度 +10%',           mods: { spdMul: 1.1 },                   unlockStage: 25, unlockShort: '第 25 关 BOSS' },
    { key: 'fox',    name: '火尾狐', desc: '攻击 +12%',               mods: { atkMul: 1.12 },                  unlockStage: 45, unlockShort: '第 45 关 BOSS' },
    { key: 'turtle', name: '盾卫龟', desc: '生命 +18%，受到伤害 -10%', mods: { hpMul: 1.18, dmgTakenMul: 0.9 }, unlockStage: 65, unlockShort: '第 65 关 BOSS' },
    { key: 'thunderbird', name: '雷鸟',   desc: '技能伤害 +15%',  mods: { skillDmgMul: 1.15 },                 unlock: function (s) { return (s.cleared || 0) >= 85; }, unlockShort: '第 85 关 BOSS' },
    { key: 'star',        name: '星灵',   desc: '技能冷却 -8%',   mods: { skillCdMul: 0.92 },                  unlock: function (s) { return (s.cleared || 0) >= 100; }, unlockShort: '通关第 100 关' },
    { key: 'oreling',     name: '矿灵',   desc: '矿石获取 +20%',  mods: { oreMul: 1.2 },                       unlock: function (s) { return !!(s.mine && s.mine.depth >= 20); }, unlockShort: '矿山 20 层' },
    { key: 'gardener',    name: '园丁菇', desc: '庄园收获产出 +25%', mods: { harvestMul: 1.25 },             unlock: function (s) { return ((s.life && s.life.harvest) || 0) >= 15; }, unlockShort: '累计收获 15 次' }
  ];
  D.COMPANION_BY_KEY = {};
  D.COMPANIONS.forEach(function (c) { D.COMPANION_BY_KEY[c.key] = c; });
  D.TEAM_SIZE = 2;              /* 基础上阵位 */
  D.TEAM_SLOTS_UNLOCK = 60;     /* 通关该关后解锁第 3 个同伴位 */

  /* 关卡结构 */
  D.ENEMIES_PER_STAGE = 6;
  D.CHAPTERS = 5;
  D.STAGES_PER_CHAPTER = 20;
  D.TOTAL_STORY_STAGES = 100; /* 101 关起进入无尽塔 */

  /* 灯油（点灯资源） */
  D.OIL_START = 30;
  D.OIL_REGEN_SEC = 23;           /* 每 15 秒恢复 1 点 */
  D.OIL_CAP_BASE = 30;
  D.OIL_CAP_PER_LAMP = 3;         /* 神灯每升 1 级，灯油上限 +3 */
  D.OIL_CAP_MAX = 300;
  D.TEN_PULL_COST = 10;

  /* 探索与离线 */
  D.OFFLINE_CAP_SEC = 4 * 3600;
  D.OFFLINE_MIN_SEC = 60;

  /* 保底 */
  D.PITY_MAX = 30;

  /* 数值参数（模拟器调参入口） */
  D.BAL = {
    /* 敌人：hp = base * (1 + lin*(stage-1))^pow */
    enemyHpBase: 30, enemyHpLin: 0.185, enemyHpPow: 2.19, /* M4.2 加入符文/3 套套装/新技能/同伴后再上调 */
    enemyAtkBase: 7, enemyAtkLin: 0.14, enemyAtkPow: 1.74,
    bossHpMul: 3.8, bossAtkMul: 1.26,
    chapterBossHpMul: 5.0, chapterBossAtkMul: 1.38,
    /* 金币 */
    killGoldBase: 6, killGoldLin: 0.16, killGoldPow: 1.75,
    clearGoldBase: 12, clearGoldLin: 0.18, clearGoldPow: 1.8,
    /* 经验 */
    expKillBase: 5, expKillLin: 0.13, expKillPow: 1.4,
    expNeedBase: 52, expNeedLin: 0.28, expNeedPow: 1.64,
    /* 神灯升级 */
    lampCostBase: 30, lampCostLin: 0.32, lampCostPow: 2.80, /* 强化可继承后上调，保持主线节奏 */
    /* 强化 */
    enhBase: 22, enhGrowth: 1.32, enhIlvl: 0.10, enhStep: 0.08,
    /* 部位成长斜率 */
    ringPctLin: 0.26, bootsSpdLin: 0.0030,
    /* 离线金币速率（每秒） */
    offlineBase: 0.9, offlineLin: 0.14, offlinePow: 1.45,
    /* M4：多技能整体倍率（技能伤害/治疗/护盾与战力中的技能部分统一乘此值） */
    skillScale: 0.84
  };

  /* ================= M3：矿山 / 庄园 / 成就（副本 v1.8 起由试炼替代） ================= */
  D.MINE = { picksMax: 30, pickRecoverSec: 180, digsPerLayer: 8, critChance: 0.12, critMul: 2.5 };
  D.MINE_TECH = [
    { key: 'atk',  name: '攻击强化', desc: '攻击 +3% / 级',   per: 0.03, costBase: 20, costGrow: 1.45 },
    { key: 'hp',   name: '生命强化', desc: '生命 +4% / 级',   per: 0.04, costBase: 20, costGrow: 1.45 },
    { key: 'def',  name: '防御强化', desc: '防御 +5% / 级',   per: 0.05, costBase: 25, costGrow: 1.50 },
    { key: 'gold', name: '淘金技巧', desc: '金币获取 +5% / 级', per: 0.05, costBase: 30, costGrow: 1.50 }
  ];
  D.MINE_TECH_BY_KEY = {};
  D.MINE_TECH.forEach(function (t) { D.MINE_TECH_BY_KEY[t.key] = t; });
  D.TECH_MAX = 50;

  D.CROPS = [
    { key: 'gold', name: '金菇',   glyph: '金', color: '#e8a81c', mins: 10, desc: '金币' },
    { key: 'ore',  name: '矿菇',   glyph: '矿', color: '#6f8299', mins: 30, desc: '矿石' },
    { key: 'book', name: '技能草', glyph: '书', color: '#5b8cff', mins: 60, desc: '技能书' }
  ];
  D.CROP_BY_KEY = {};
  D.CROPS.forEach(function (c) { D.CROP_BY_KEY[c.key] = c; });
  D.MANOR_PLOT_UNLOCK = [0, 0, 20, 40]; /* 各块田需要的通关关卡数（0 = 初始开放） */
  D.MANOR_PLOTS = 4;

  D.SKILL_LV_MAX = 20;
  D.SKILL_LV_STEP = 0.10; /* 技能每升 1 级 +10% 技能伤害 */

  /* 成就：奖励可含 gold / books / ore；check 只读存档字段 */
  D.ACHIEVEMENTS = [
    { id: 'lamp1',    name: '初点神灯',   desc: '累计点灯 1 次',                 reward: { gold: 30 },           check: function (s) { return s.totalLamps >= 1; } },
    { id: 'lamp100',  name: '点灯达人',   desc: '累计点灯 100 次',               reward: { gold: 300, books: 1 }, check: function (s) { return s.totalLamps >= 100; } },
    { id: 'stage10',  name: '走出新手村', desc: '通关第 10 关',                  reward: { gold: 120 },          check: function (s) { return s.cleared >= 10; } },
    { id: 'stage20',  name: '初章通关',   desc: '通关第 20 关',                  reward: { ore: 30 },            check: function (s) { return s.cleared >= 20; } },
    { id: 'stage50',  name: '半程英雄',   desc: '通关第 50 关',                  reward: { books: 1, ore: 40 },  check: function (s) { return s.cleared >= 50; } },
    { id: 'stage100', name: '主线通关',   desc: '通关第 100 关',                 reward: { books: 3, ore: 100 }, check: function (s) { return s.cleared >= 100; } },
    { id: 'tower130', name: '塔中勇者',   desc: '通关第 130 关（无尽塔 30 层）', reward: { books: 2 },           check: function (s) { return s.cleared >= 130; } },
    { id: 'lv10',     name: '首次转职',   desc: '角色达到 Lv.10',                reward: { gold: 200 },          check: function (s) { return s.level >= 10; } },
    { id: 'lv25',     name: '进阶之路',   desc: '角色达到 Lv.25',                reward: { books: 1 },           check: function (s) { return s.level >= 25; } },
    { id: 'lv60',     name: '满级菇菇',   desc: '角色达到 Lv.60',                reward: { books: 2 },           check: function (s) { return s.level >= 60; } },
    { id: 'myth',     name: '神话降临',   desc: '开出 1 件神话品质装备',          reward: { books: 1 },           check: function (s) { return !!(s.flags && s.flags.myth); } },
    { id: 'set6',     name: '套装齐鸣',   desc: '同时装备 6 件菇菇套装',          reward: { gold: 888 },          check: function (s) { return !!(s.flags && s.flags.set6); } },
    { id: 'enh20',    name: '强化大师',   desc: '把任意装备强化到 +20',           reward: { books: 1 },           check: function (s) { return !!(s.flags && s.flags.enh20); } },
    { id: 'partner4', name: '伙伴满堂',   desc: '解锁全部 4 只同伴',              reward: { books: 1, ore: 50 },  check: function (s) { return s.companions && s.companions.unlocked.length >= 4; } },
    { id: 'dig10',    name: '矿业新星',   desc: '累计挖矿 10 次',                 reward: { ore: 20 },            check: function (s) { return s.life && s.life.digs >= 10; } },
    { id: 'harvest10', name: '庄园主',    desc: '累计收获 10 次',                 reward: { gold: 500, books: 1 }, check: function (s) { return s.life && s.life.harvest >= 10; } },
    { id: 'dungeon10', name: '副本常客',  desc: '累计通关副本 10 次',             reward: { books: 1 },           check: function (s) { return s.life && s.life.dungeon >= 10; } },
    { id: 'tech10',   name: '科技先锋',   desc: '矿山科技总等级达到 10',           reward: { ore: 40 },            check: function (s) { var t = (s.mine && s.mine.tech) || {}; return ((t.atk || 0) + (t.hp || 0) + (t.def || 0) + (t.gold || 0)) >= 10; } },
    /* ===== M4.2 新增 12 项（18 → 30） ===== */
    { id: 'lamp300',  name: '点灯成瘾',   desc: '累计点灯 300 次',                 reward: { gold: 600, ore: 30 },  check: function (s) { return (s.totalLamps || 0) >= 300; } },
    { id: 'stage60',  name: '中章旅人',   desc: '通关第 60 关',                    reward: { gold: 800 },           check: function (s) { return (s.cleared || 0) >= 60; } },
    { id: 'stage150', name: '塔中行者',   desc: '通关第 150 关（无尽塔 50 层）',    reward: { books: 2, ore: 80 },   check: function (s) { return (s.cleared || 0) >= 150; } },
    { id: 'stage200', name: '塔顶挑战者', desc: '通关第 200 关（无尽塔 100 层）',   reward: { books: 3, ore: 150 },  check: function (s) { return (s.cleared || 0) >= 200; } },
    { id: 'rune3',    name: '符文入门',   desc: '同时装备 3 个符文',               reward: { gold: 600 },           check: function (s) { return (s.runes || []).filter(Boolean).length >= 3; } },
    { id: 'runeAll',  name: '符文收藏家', desc: '解锁全部 12 个符文',              reward: { books: 2 },            check: function (s) { return D.RUNES.every(function (r) { return r.check(s); }); } },
    { id: 'setFire6', name: '烈焰齐鸣',   desc: '同时装备 6 件烈焰套',             reward: { gold: 1000 },          check: function (s) { return !!(s.flags && s.flags.setFire6); } },
    { id: 'setThorn6', name: '荆棘壁垒',  desc: '同时装备 6 件荆棘套',             reward: { gold: 1000 },          check: function (s) { return !!(s.flags && s.flags.setThorn6); } },
    { id: 'partner8', name: '伙伴满堂 II', desc: '解锁全部 8 只同伴',              reward: { books: 2, ore: 60 },   check: function (s) { return !!(s.companions && s.companions.unlocked.length >= 8); } },
    { id: 'team3',    name: '三人同行',   desc: '同时上阵 3 只同伴',               reward: { gold: 800 },           check: function (s) { return !!(s.companions && s.companions.team.length >= 3); } },
    { id: 'bag96',    name: '满载而归',   desc: '背包扩容到 96 格',                reward: { books: 2 },            check: function (s) { return !!(s.bag && s.bag.cap >= 2); } },
    { id: 'bagLock10', name: '守财奴',    desc: '背包内锁定 10 件装备',            reward: { ore: 100 },            check: function (s) { return !!(s.bag && s.bag.items && s.bag.items.filter(function (i) { return i.lock; }).length >= 10); } },
    /* ===== v1.8 新增 2 项（30 → 32） ===== */
    { id: 'chS',      name: '试炼之星',   desc: '任意试炼获得 S 评级',             reward: { gold: 1000, ore: 50 },  check: function (s) { var b = s.chBest || {}; return D.CHALLENGES.some(function (c) { return b[c.key] === 'S'; }); } },
    { id: 'chAllS',   name: '全能试炼者', desc: '四项试炼全部获得 S 评级',         reward: { books: 3, ore: 150 },   check: function (s) { var b = s.chBest || {}; return D.CHALLENGES.every(function (c) { return b[c.key] === 'S'; }); } },
    /* ===== v2.1 新增 2 项（32 -> 34） ===== */
    { id: 'relic3',   name: '遗物收藏家', desc: '同时装备 3 件遗物',               reward: { gold: 888, ore: 40 },  check: function (s) { return (s.relics || []).filter(Boolean).length >= 3; } },
    { id: 'awaken3',  name: '觉醒者',     desc: '参悟 3 个菇灵天赋',               reward: { books: 2, ore: 80 },   check: function (s) { var t = s.talents || {}; return D.TALENTS.filter(function (x) { return t[x.id]; }).length >= 3; } }
  ];

  GG.data = D;
})(typeof window !== 'undefined' ? window : globalThis);
