/* 菇菇远征 · 单机原型 —— 纯数值逻辑（浏览器与 Node 共用） */
(function (global) {
  'use strict';

  var RARITIES = [
    { key: 'common', name: '普通', color: '#9aa4b2', mult: 1.00 },
    { key: 'fine',   name: '精良', color: '#3fae5a', mult: 1.25 },
    { key: 'rare',   name: '稀有', color: '#3b8cff', mult: 1.55 },
    { key: 'epic',   name: '史诗', color: '#9b59f5', mult: 1.95 },
    { key: 'legend', name: '传说', color: '#ff9419', mult: 2.45 },
    { key: 'myth',   name: '神话', color: '#ff4d5e', mult: 3.10 }
  ];

  var SLOTS = [
    { key: 'weapon', name: '武器', stat: 'atk' },
    { key: 'helmet', name: '头盔', stat: 'hp'  },
    { key: 'armor',  name: '护甲', stat: 'def' },
    { key: 'boots',  name: '靴子', stat: 'spd' }
  ];

  var STAT_LABEL = { atk: '攻击', hp: '生命', def: '防御', spd: '攻速' };

  var BASE = { atk: 12, hp: 150, def: 2, spd: 1.0, crit: 0.15, critMult: 1.7 };

  var ENEMIES_PER_STAGE = 6;
  var SKILL_INTERVAL = 6;
  var SKILL_MULT = 2.2;
  var ENHANCE_STEP = 0.08;
  var OFFLINE_CAP_SEC = 4 * 3600;
  var OFFLINE_MIN_SEC = 60;
  var SAVE_VERSION = 1;

  function round2(n) { return Math.round(n * 100) / 100; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function slotByKey(key) {
    for (var i = 0; i < SLOTS.length; i++) if (SLOTS[i].key === key) return SLOTS[i];
    return SLOTS[0];
  }

  /* 稀有度权重：神灯等级越高，高品质装备越常见 */
  function rarityWeights(lampLv) {
    return [
      Math.max(8, 70 - lampLv * 4),
      22 + lampLv * 1.2,
      6 + lampLv * 1.6,
      1.5 + lampLv * 1.1,
      0.3 + lampLv * 0.55,
      0.03 + lampLv * 0.22
    ];
  }

  function rollRarity(lampLv, rng) {
    rng = rng || Math.random;
    var w = rarityWeights(lampLv);
    var total = 0, i;
    for (i = 0; i < w.length; i++) total += w[i];
    var r = rng() * total;
    for (i = 0; i < w.length; i++) {
      r -= w[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  /* 史诗及以上概率，用于界面提示 */
  function epicPlusChance(lampLv) {
    var w = rarityWeights(lampLv);
    var total = 0, hi = 0;
    for (var i = 0; i < w.length; i++) { total += w[i]; if (i >= 3) hi += w[i]; }
    return hi / total;
  }

  function rollItem(lampLv, rng) {
    rng = rng || Math.random;
    var slot = SLOTS[Math.floor(rng() * SLOTS.length)];
    return { slot: slot.key, rar: rollRarity(lampLv, rng), ilvl: lampLv, enh: 0 };
  }

  /* 单件装备的主属性：基础值 × 稀有度倍率，强化每级再固定加一档（保证每级都有提升） */
  function itemStats(item) {
    var slot = slotByKey(item.slot);
    var r = RARITIES[item.rar] || RARITIES[0];
    var lv = item.ilvl || 1, enh = item.enh || 0;
    var base;
    if (slot.key === 'weapon') {
      base = (4 + lv * 1.6) * r.mult;
      return { key: 'atk', value: Math.round(base) + Math.max(1, Math.round(base * ENHANCE_STEP)) * enh };
    }
    if (slot.key === 'helmet') {
      base = (30 + lv * 10) * r.mult;
      return { key: 'hp', value: Math.round(base) + Math.max(1, Math.round(base * ENHANCE_STEP)) * enh };
    }
    if (slot.key === 'armor') {
      base = (2 + lv * 0.55) * r.mult;
      return { key: 'def', value: Math.round(base) + Math.max(1, Math.round(base * ENHANCE_STEP)) * enh };
    }
    base = (0.08 + lv * 0.012) * r.mult;
    return { key: 'spd', value: round2(base + base * ENHANCE_STEP * enh) };
  }

  function computeStats(equipped) {
    var s = { atk: BASE.atk, hp: BASE.hp, def: BASE.def, spd: BASE.spd, crit: BASE.crit, critMult: BASE.critMult };
    SLOTS.forEach(function (slot) {
      var it = equipped && equipped[slot.key];
      if (!it) return;
      var st = itemStats(it);
      s[st.key] += st.value;
    });
    s.spd = Math.min(4.5, round2(s.spd));
    return s;
  }

  function power(stats) {
    return Math.round(stats.atk * 2 + stats.hp * 0.25 + stats.def * 4 + stats.spd * 60);
  }

  function enhanceCost(item) {
    var r = RARITIES[item.rar] || RARITIES[0];
    return Math.round(20 * Math.pow(1.32, item.enh || 0) * r.mult * (1 + 0.15 * (item.ilvl || 1)));
  }

  function lampUpgradeCost(lampLv) {
    return Math.round(25 * Math.pow(1.33, lampLv - 1));
  }

  function salvageValue(item) {
    var r = RARITIES[item.rar] || RARITIES[0];
    return Math.round((6 + (item.ilvl || 1) * 3) * r.mult);
  }

  /* 敌人：每 5 关的最后一只是 BOSS */
  function isBossStage(stage) { return stage % 5 === 0; }

  function enemyFor(stage, index) {
    var boss = isBossStage(stage) && index === ENEMIES_PER_STAGE - 1;
    var hp = 30 * Math.pow(1.36, stage - 1) * (boss ? 5.5 : 1);
    var atk = 7 * Math.pow(1.27, stage - 1) * (boss ? 1.4 : 1);
    return {
      isBoss: boss,
      maxHp: Math.max(1, Math.round(hp)),
      atk: Math.max(1, Math.round(atk)),
      kind: boss ? 3 : (stage + index) % 3,
      speed: boss ? 46 : 78 + Math.min(20, stage * 2)
    };
  }

  function killGold(stage, isBoss) {
    return Math.round(6 * Math.pow(1.22, stage - 1) * (isBoss ? 6 : 1));
  }

  function stageClearGold(stage) {
    return Math.round(12 * Math.pow(1.25, stage - 1));
  }

  function offlineRate(stage) {
    return round2(0.9 * Math.pow(1.12, Math.max(1, stage) - 1));
  }

  function offlineGold(stage, elapsedSec) {
    if (elapsedSec < OFFLINE_MIN_SEC) return 0;
    return Math.floor(Math.min(elapsedSec, OFFLINE_CAP_SEC) * offlineRate(stage));
  }

  function newSave(now) {
    return {
      v: SAVE_VERSION,
      stage: 1,
      kills: 0,
      gold: 0,
      lampLv: 1,
      equipped: { weapon: null, helmet: null, armor: null, boots: null },
      selected: 'weapon',
      totalLamps: 0,
      bestStage: 1,
      sound: true,
      lastTime: now || Date.now()
    };
  }

  /* 校验并补全读入的存档，损坏时返回新档 */
  function sanitizeSave(raw, now) {
    var fresh = newSave(now);
    if (!raw || typeof raw !== 'object') return fresh;
    var s = fresh;
    s.stage = clamp(Math.floor(Number(raw.stage) || 1), 1, 9999);
    s.kills = clamp(Math.floor(Number(raw.kills) || 0), 0, ENEMIES_PER_STAGE);
    s.gold = Math.max(0, Math.floor(Number(raw.gold) || 0));
    s.lampLv = clamp(Math.floor(Number(raw.lampLv) || 1), 1, 999);
    s.selected = slotByKey(raw.selected).key;
    s.totalLamps = Math.max(0, Math.floor(Number(raw.totalLamps) || 0));
    s.bestStage = Math.max(s.stage, Math.floor(Number(raw.bestStage) || 1));
    s.sound = raw.sound !== false;
    s.lastTime = Number(raw.lastTime) || (now || Date.now());
    if (raw.equipped && typeof raw.equipped === 'object') {
      SLOTS.forEach(function (slot) {
        var it = raw.equipped[slot.key];
        if (!it || typeof it !== 'object') return;
        s.equipped[slot.key] = {
          slot: slot.key,
          rar: clamp(Math.floor(Number(it.rar) || 0), 0, RARITIES.length - 1),
          ilvl: clamp(Math.floor(Number(it.ilvl) || 1), 1, 999),
          enh: clamp(Math.floor(Number(it.enh) || 0), 0, 999)
        };
      });
    }
    return s;
  }

  var api = {
    RARITIES: RARITIES, SLOTS: SLOTS, SLOT_BY_KEY: SLOTS.reduce(function (m, s) { m[s.key] = s; return m; }, {}),
    STAT_LABEL: STAT_LABEL, BASE: BASE,
    ENEMIES_PER_STAGE: ENEMIES_PER_STAGE, SKILL_INTERVAL: SKILL_INTERVAL, SKILL_MULT: SKILL_MULT,
    ENHANCE_STEP: ENHANCE_STEP, OFFLINE_CAP_SEC: OFFLINE_CAP_SEC, OFFLINE_MIN_SEC: OFFLINE_MIN_SEC,
    round2: round2, clamp: clamp, slotByKey: slotByKey,
    rarityWeights: rarityWeights, rollRarity: rollRarity, epicPlusChance: epicPlusChance, rollItem: rollItem,
    itemStats: itemStats, computeStats: computeStats, power: power,
    enhanceCost: enhanceCost, lampUpgradeCost: lampUpgradeCost, salvageValue: salvageValue,
    isBossStage: isBossStage, enemyFor: enemyFor, killGold: killGold, stageClearGold: stageClearGold,
    offlineRate: offlineRate, offlineGold: offlineGold,
    newSave: newSave, sanitizeSave: sanitizeSave
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.GameLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
