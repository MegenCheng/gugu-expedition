/* 菇菇远征 v1.0 —— 纯数值逻辑（浏览器与 Node 共用；不碰 DOM） */
(function (root) {
  'use strict';
  var D = root.GG.data;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round1(n) { return Math.round(n * 10) / 10; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function round3(n) { return Math.round(n * 1000) / 1000; }

  /* ================= 稀有度与掉落 ================= */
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
    var w = rarityWeights(lampLv), total = 0, i;
    for (i = 0; i < w.length; i++) total += w[i];
    var r = rng() * total;
    for (i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
    return 0;
  }
  function rarityChanceAtLeast(lampLv, minRar) {
    var w = rarityWeights(lampLv), total = 0, hi = 0;
    for (var i = 0; i < w.length; i++) { total += w[i]; if (i >= minRar) hi += w[i]; }
    return hi / total;
  }

  function affixValue(k, ilvl, rng) {
    var v = 0.85 + 0.3 * rng();
    switch (k) {
      case 'atk': return Math.max(1, Math.round((2 + 0.45 * ilvl) * v));
      case 'hp': return Math.max(1, Math.round((15 + 3.5 * ilvl) * v));
      case 'def': return Math.max(1, Math.round((1 + 0.18 * ilvl) * v));
      case 'crit': return round1((0.6 + 0.03 * ilvl) * v);
      case 'critDmg': return Math.round((3 + 0.25 * ilvl) * v);
      case 'spd': return round2((0.02 + 0.0008 * ilvl) * v);
      case 'lifesteal': return round2(Math.min(4, (0.3 + 0.012 * ilvl) * v));
    }
    return 0;
  }

  /* 生成一件装备；pity 为当前保底计数，返回 { item, pity } */
  /* 出套装时按权重选 1 菇菇 / 2 烈焰 / 3 荆棘 */
  function rollSetId(rng) {
    rng = rng || Math.random;
    var w = D.SET_PICK, total = 0, i, r;
    for (i = 0; i < w.length; i++) total += w[i];
    r = rng() * total;
    for (i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i + 1; }
    return 1;
  }
  function rollDrop(lampLv, pity, rng, minRar, slotKey) {
    rng = rng || Math.random;
    lampLv = clamp(Math.floor(lampLv || 1), 1, 999);
    pity = Math.max(0, Math.floor(pity || 0));
    var rar = rollRarity(lampLv, rng);
    if (minRar) rar = Math.max(rar, clamp(Math.floor(minRar), 0, D.RARITIES.length - 1));
    if (pity + 1 >= D.PITY_MAX) rar = Math.max(rar, 3);
    var newPity = rar >= 3 ? 0 : pity + 1;
    /* v1.8：指定部位（试炼奖励）；未指定时均匀随机 */
    var slot = (slotKey && D.SLOT_BY_KEY[slotKey]) ? D.SLOT_BY_KEY[slotKey] : D.SLOTS[Math.floor(rng() * D.SLOTS.length)];
    var item = { slot: slot.key, rar: rar, ilvl: lampLv, set: 0, affixes: [], lock: 0 };
    if (rar >= 2 && rng() < D.SET_CHANCE) item.set = rollSetId(rng);
    var n = D.RARITIES[rar].affixes;
    if (n > 0) {
      var pool = D.AFFIXES.map(function (a) { return a.key; });
      for (var i = 0; i < n && pool.length; i++) {
        var k = pool.splice(Math.floor(rng() * pool.length), 1)[0];
        item.affixes.push({ k: k, v: affixValue(k, item.ilvl, rng) });
      }
    }
    return { item: item, pity: newPity };
  }
  function rollItem(lampLv, rng) { return rollDrop(lampLv, 0, rng).item; }

  /* ================= 装备属性 ================= */
  function itemStats(item, enh) {
    var slot = D.SLOT_BY_KEY[item.slot] || D.SLOTS[0];
    var r = D.RARITIES[item.rar] || D.RARITIES[0];
    var lv = item.ilvl || 1, step = D.BAL.enhStep;
    enh = Math.max(0, Math.floor(Number(enh) || 0));
    var base, add;
    switch (slot.key) {
      case 'weapon':
        base = (4 + lv * 1.6) * r.mult; add = Math.max(1, Math.round(base * step));
        return { key: 'atk', value: Math.round(base) + add * enh };
      case 'helmet':
        base = (30 + lv * 10) * r.mult; add = Math.max(1, Math.round(base * step));
        return { key: 'hp', value: Math.round(base) + add * enh };
      case 'armor':
        base = (2 + lv * 0.55) * r.mult; add = Math.max(1, Math.round(base * step));
        return { key: 'def', value: Math.round(base) + add * enh };
      case 'boots':
        base = (0.05 + lv * D.BAL.bootsSpdLin) * r.mult;
        return { key: 'spd', value: round2(base * (1 + step * enh)) };
      case 'necklace':
        base = (1.5 + lv * 0.14) * r.mult; add = Math.max(0.1, round1(base * step));
        return { key: 'crit', value: round1(base + add * enh) };
      case 'ring':
        base = (2 + lv * D.BAL.ringPctLin) * r.mult; add = Math.max(1, Math.round(base * step));
        return { key: 'atkPct', value: Math.round(base) + add * enh };
    }
    return { key: 'atk', value: 1 };
  }

  function statText(key, value) {
    if (key === 'crit' || key === 'atkPct') return D.STAT_LABEL[key] + ' +' + (Math.round(value * 10) / 10) + '%';
    if (key === 'spd') return D.STAT_LABEL[key] + ' +' + value.toFixed(2);
    return D.STAT_LABEL[key] + ' +' + value;
  }
  function statShort(key, value) {
    if (key === 'crit' || key === 'atkPct') return D.STAT_SHORT[key] + ' ' + (Math.round(value * 10) / 10) + '%';
    if (key === 'spd') return D.STAT_SHORT[key] + ' ' + value.toFixed(2);
    return D.STAT_SHORT[key] + ' ' + value;
  }
  function affixText(a) {
    var name = (D.AFFIX_BY_KEY[a.k] || { name: a.k }).name;
    if (a.k === 'crit' || a.k === 'critDmg' || a.k === 'lifesteal') return name + ' +' + a.v + '%';
    if (a.k === 'spd') return name + ' +' + Number(a.v).toFixed(2);
    return name + ' +' + a.v;
  }

  /* ================= 英雄属性 ================= */
  function computeStats(save) {
    var B = D.BASE, LG = D.LEVEL_GAIN;
    var f = { atk: 0, hp: 0, def: 0, spd: 0, crit: 0 };
    var pctAtk = 0, pctHp = 0, critAdd = 0, critMultAdd = 0, lifesteal = 0, thorns = 0;
    var regenPct = 0, shieldBoost = 1, oilRegenMul = 1, oreMul = 1, harvestMul = 1;
    var burstMultAdd = 0, burstGainMul = 1, shieldBreakPct = 0, normalDmgMul = 1, burnMul = 1, executeAdd = 0; /* v2.1：遗物 / 天赋新钩子 */
    var mul = { atk: 1, hp: 1, def: 1, spd: 1, dmgTaken: 1, skillDmg: 1, skillCd: 1, bossDmg: 1, goldMul: 1 };
    var setCounts = {}, setCount = 0, i;
    D.SETS.forEach(function (x) { setCounts[x.id] = 0; });
    var eq = save.equipped || {};
    var slotEnh = save.slotEnh || {};

    function applyMods(mo) {
      if (!mo) return;
      if (mo.atkMul) mul.atk *= mo.atkMul;
      if (mo.hpMul) mul.hp *= mo.hpMul;
      if (mo.defMul) mul.def *= mo.defMul;
      if (mo.spdMul) mul.spd *= mo.spdMul;
      if (mo.dmgTakenMul) mul.dmgTaken *= mo.dmgTakenMul;
      if (mo.skillDmgMul) mul.skillDmg *= mo.skillDmgMul;
      if (mo.skillCdMul) mul.skillCd *= mo.skillCdMul;
      if (mo.bossDmgMul) mul.bossDmg *= mo.bossDmgMul;
      if (mo.goldMul) mul.goldMul *= mo.goldMul;
      if (mo.critAdd) critAdd += mo.critAdd;
      if (mo.critMultAdd) critMultAdd += mo.critMultAdd;
      if (mo.lifestealAdd) lifesteal += mo.lifestealAdd;
      if (mo.thornsAdd) thorns += mo.thornsAdd;
      if (mo.atkPct) pctAtk += mo.atkPct;
      if (mo.hpPct) pctHp += mo.hpPct;
      if (mo.shieldBoost) shieldBoost *= mo.shieldBoost;
      if (mo.hpRegenPct) regenPct += mo.hpRegenPct;
      if (mo.oilRegenMul) oilRegenMul *= mo.oilRegenMul;
      if (mo.oreMul) oreMul *= mo.oreMul;
      if (mo.harvestMul) harvestMul *= mo.harvestMul;
      if (mo.burstMultAdd) burstMultAdd += mo.burstMultAdd;
      if (mo.burstGainMul) burstGainMul *= mo.burstGainMul;
      if (mo.shieldBreakPct) shieldBreakPct += mo.shieldBreakPct;
      if (mo.normalDmgMul) normalDmgMul *= mo.normalDmgMul;
      if (mo.burnMul) burnMul *= mo.burnMul;
      if (mo.executeAdd) executeAdd += mo.executeAdd;
    }

    for (i = 0; i < D.SLOTS.length; i++) {
      var slot = D.SLOTS[i], it = eq[slot.key];
      if (!it) continue;
      var st = itemStats(it, slotEnh[slot.key] || 0);
      if (it.set && D.SET_BY_ID[it.set]) setCounts[it.set]++;
      if (st.key === 'atkPct') pctAtk += st.value / 100;
      else if (st.key === 'crit') f.crit += st.value / 100;
      else f[st.key] += st.value;
      var afs = it.affixes || [];
      for (var j = 0; j < afs.length; j++) {
        var a = afs[j];
        if (a.k === 'atk') f.atk += a.v;
        else if (a.k === 'hp') f.hp += a.v;
        else if (a.k === 'def') f.def += a.v;
        else if (a.k === 'spd') f.spd += a.v;
        else if (a.k === 'crit') f.crit += a.v / 100;
        else if (a.k === 'critDmg') critMultAdd += a.v / 100;
        else if (a.k === 'lifesteal') lifesteal += a.v / 100;
      }
    }

    D.SETS.forEach(function (set) {
      var cnt = setCounts[set.id] || 0;
      if (cnt > setCount) setCount = cnt;
      for (var ri = 0; ri < set.rules.length; ri++) {
        if (cnt >= set.rules[ri].pieces) applyMods(set.rules[ri]);
      }
    });

    var cls = D.CLASSES[save.cls] || D.CLASSES.novice;
    applyMods(cls.mods);
    var team = (save.companions && save.companions.team) || [];
    for (i = 0; i < team.length; i++) {
      var c = D.COMPANION_BY_KEY[team[i]];
      if (c) applyMods(c.mods);
    }
    var runeArr = Array.isArray(save.runes) ? save.runes : [];
    for (i = 0; i < runeArr.length; i++) {
      var rn = D.RUNE_BY_KEY[runeArr[i]];
      if (rn) applyMods(rn.mods);
    }
    /* v2.1：遗物（带代价的取舍型被动） */
    var relicArr = Array.isArray(save.relics) ? save.relics : [];
    for (i = 0; i < relicArr.length; i++) {
      var rl = D.RELIC_BY_KEY[relicArr[i]];
      if (rl) applyMods(rl.mods);
    }
    /* v2.1：菇灵觉醒天赋 */
    var talMap = save.talents || {};
    for (i = 0; i < D.TALENTS.length; i++) {
      if (talMap[D.TALENTS[i].id]) applyMods(D.TALENTS[i].mods);
    }

    /* 矿山科技与技能等级（M3） */
    var tech = (save.mine && save.mine.tech) || {};
    D.MINE_TECH.forEach(function (t) {
      var tl = tech[t.key] || 0;
      if (!tl) return;
      if (t.key === 'atk') mul.atk *= 1 + t.per * tl;
      else if (t.key === 'hp') mul.hp *= 1 + t.per * tl;
      else if (t.key === 'def') mul.def *= 1 + t.per * tl;
      else if (t.key === 'gold') mul.goldMul *= 1 + t.per * tl;
    });
    var skLv = Math.max(1, Math.min(D.SKILL_LV_MAX, save.skillLv || 1));
    if (skLv > 1) mul.skillDmg *= 1 + D.SKILL_LV_STEP * (skLv - 1);
    if (D.BAL.skillScale) mul.skillDmg *= D.BAL.skillScale;

    /* 多技能槽：已装备技能的等效频率 Σ(pwr / cd)，进入战力公式 */
    var skillRate = 0;
    for (i = 0; i < D.SKILL_SLOT_MAX; i++) {
      var skKey = Array.isArray(save.skills) ? save.skills[i] : '';
      var skDef = skKey ? D.SKILLS[skKey] : null;
      if (skDef && skDef.cd > 0) skillRate += skDef.pwr / skDef.cd;
    }
    if (!Array.isArray(save.skills)) {
      /* 兼容未经过 sanitize 的裸存档对象：按当前职业招牌技能估算 */
      var own = D.CLASS_OWN_SKILLS[save.cls] || D.CLASS_OWN_SKILLS.novice;
      var firstSk = D.SKILLS[own[0]];
      if (firstSk) skillRate = firstSk.pwr / firstSk.cd;
    }

    var lv = Math.max(0, Math.min(D.LEVEL_CAP, (save.level || 1)) - 1);
    var atk = (B.atk + f.atk + LG.atk * lv) * (1 + pctAtk) * mul.atk;
    var hp = (B.hp + f.hp + LG.hp * lv) * (1 + pctHp) * mul.hp;
    var def = (B.def + f.def + LG.def * lv) * mul.def;
    var spd = Math.min(4.5, Math.max(0.2, (B.spd + f.spd) * mul.spd));
    var crit = Math.min(0.85, Math.max(0, B.crit + f.crit + critAdd));
    var critMult = B.critMult + critMultAdd;

    return {
      atk: Math.max(1, Math.round(atk)), hp: Math.max(1, Math.round(hp)), def: Math.round(def),
      spd: round2(spd), crit: round3(crit), critMult: round2(critMult),
      atkPct: pctAtk, setCount: setCount, setCounts: setCounts, skillRate: round3(skillRate),
      dmgTaken: round3(mul.dmgTaken), skillDmg: round2(mul.skillDmg), skillCd: round2(mul.skillCd),
      bossDmg: round2(mul.bossDmg), goldMul: round2(mul.goldMul),
      lifesteal: round3(Math.min(0.3, lifesteal)), thorns: round2(thorns),
      hpRegenPct: round3(regenPct), shieldBoost: round2(shieldBoost),
      oilRegenMul: round2(oilRegenMul), oreMul: round2(oreMul), harvestMul: round2(harvestMul),
      normalDmgMul: round3(normalDmgMul), burstMultAdd: round2(burstMultAdd), burstGainMul: round3(burstGainMul),
      shieldBreakPct: round3(shieldBreakPct), burnMul: round2(burnMul), executeAdd: round3(executeAdd)
    };
  }

  function power(st) {
    var critFactor = 1 + st.crit * (st.critMult - 1);
    var dps = st.atk * st.spd * critFactor;
    /* 单技能（重击 1.8/5）时：skillRate × 2.5 = 0.9，与旧公式完全一致 */
    var skillPart = st.atk * st.skillDmg / st.skillCd * (st.skillRate || 0) * 2.5;
    return Math.round((dps + skillPart) * 2.3 + st.hp * 0.3 + st.def * 4.5 + st.lifesteal * 1200 + st.thorns * st.atk * 0.4);
  }

  /* ================= 花费与收益 ================= */
  function enhanceCost(item, enh) {
    var r = D.RARITIES[item.rar] || D.RARITIES[0];
    var e = enh === undefined ? (item.enh || 0) : enh;
    e = Math.max(0, Math.floor(Number(e) || 0));
    return Math.round(D.BAL.enhBase * Math.pow(D.BAL.enhGrowth, e) * r.mult * (1 + D.BAL.enhIlvl * ((item.ilvl || 1) - 1)));
  }
  function lampUpgradeCost(lampLv) {
    return Math.round(D.BAL.lampCostBase * Math.pow(1 + D.BAL.lampCostLin * (lampLv - 1), D.BAL.lampCostPow));
  }
  function oilCap(lampLv) {
    return Math.min(D.OIL_CAP_MAX, D.OIL_CAP_BASE + (Math.max(1, lampLv) - 1) * D.OIL_CAP_PER_LAMP);
  }
  function salvageValue(item) {
    var r = D.RARITIES[item.rar] || D.RARITIES[0];
    return Math.round((6 + (item.ilvl || 1) * 3) * r.mult * (1 + 0.05 * ((item.affixes || []).length) + (item.set ? 0.3 : 0)));
  }

  /* ================= 关卡与敌人 ================= */
  function isBossStage(stage) { return stage % 5 === 0; }
  function isChapterBossStage(stage) { return stage <= D.TOTAL_STORY_STAGES && stage % D.STAGES_PER_CHAPTER === 0; }
  function chapterOf(stage) { return Math.floor((stage - 1) / D.STAGES_PER_CHAPTER) + 1; }
  function stageLabel(stage) {
    if (stage > D.TOTAL_STORY_STAGES) return '无尽塔 ' + (stage - D.TOTAL_STORY_STAGES) + ' 层';
    return chapterOf(stage) + '-' + ((stage - 1) % D.STAGES_PER_CHAPTER + 1) + ' 关';
  }
  function killGold(stage, isBoss, isChapterBoss) {
    var B = D.BAL;
    return Math.round(B.killGoldBase * Math.pow(1 + B.killGoldLin * (stage - 1), B.killGoldPow) * (isChapterBoss ? 8 : isBoss ? 6 : 1));
  }
  function stageClearGold(stage) {
    var B = D.BAL;
    return Math.round(B.clearGoldBase * Math.pow(1 + B.clearGoldLin * (stage - 1), B.clearGoldPow));
  }
  function expKill(stage, isBoss, isChapterBoss) {
    var B = D.BAL;
    return Math.round(B.expKillBase * Math.pow(1 + B.expKillLin * (stage - 1), B.expKillPow) * (isChapterBoss ? 8 : isBoss ? 6 : 1));
  }
  function expNeed(level) {
    var B = D.BAL;
    return Math.round(B.expNeedBase * Math.pow(1 + B.expNeedLin * (level - 1), B.expNeedPow));
  }
function addExp(save, amount) {
  if (save.level >= D.LEVEL_CAP) {
    save.exp = 0;
    /* v2.1：满级后经验按 ESSENCE_RATE 转化为菇灵精华（用于觉醒天赋） */
    var gain = Math.max(0, Math.floor(amount)) * (D.ESSENCE_RATE || 0);
    if (gain > 0) save.essence = Math.max(0, Math.floor((Number(save.essence) || 0) + gain));
    return 0;
  }
    save.exp += Math.max(0, Math.floor(amount));
    var ups = 0;
    while (save.level < D.LEVEL_CAP && save.exp >= expNeed(save.level)) {
      save.exp -= expNeed(save.level);
      save.level++; ups++;
    }
    if (save.level >= D.LEVEL_CAP) save.exp = 0;
    return ups;
  }
  function offlineRate(stage) {
    var B = D.BAL;
    return round2(B.offlineBase * Math.pow(1 + B.offlineLin * (Math.max(1, stage) - 1), B.offlinePow));
  }
  function offlineGold(stage, elapsedSec) {
    if (elapsedSec < D.OFFLINE_MIN_SEC) return 0;
    return Math.floor(Math.min(elapsedSec, D.OFFLINE_CAP_SEC) * offlineRate(stage));
  }

  /* ================= v1.8：关卡词缀（确定性轮换，不占存档） ================= */
  function affixPoolFor(stage, boss) {
    if (stage > D.TOTAL_STORY_STAGES) return boss ? D.AFFIX_POOL_TOWER.boss : D.AFFIX_POOL_TOWER.normal;
    var chap = Math.min(D.CHAPTERS, chapterOf(stage)) - 1;
    var p = D.AFFIX_POOL[chap] || D.AFFIX_POOL[0];
    return boss ? p.boss : p.normal;
  }
  function stageAffix(stage) {
    stage = Math.max(1, Math.floor(Number(stage) || 1));
    if (stage <= D.AFFIX_FREE_UNTIL) return null;
    var boss = isBossStage(stage);
    var pool = affixPoolFor(stage, boss), key;
    if (stage > D.TOTAL_STORY_STAGES) {
      key = pool[(stage - D.TOTAL_STORY_STAGES - 1) % pool.length];
    } else {
      var inChap = (stage - 1) % D.STAGES_PER_CHAPTER; /* 0..19 */
      key = pool[boss ? (Math.floor(inChap / 5) % pool.length) : (inChap % pool.length)];
    }
    return key && D.STAGE_AFFIX[key] ? D.STAGE_AFFIX[key] : null;
  }

  function enemyFor(stage, index, opts) {
    var B = D.BAL;
    var boss = isBossStage(stage) && index === D.ENEMIES_PER_STAGE - 1;
    var chap = boss && isChapterBossStage(stage);
    var hp = B.enemyHpBase * Math.pow(1 + B.enemyHpLin * (stage - 1), B.enemyHpPow) * (chap ? B.chapterBossHpMul : boss ? B.bossHpMul : 1);
    var atk = B.enemyAtkBase * Math.pow(1 + B.enemyAtkLin * (stage - 1), B.enemyAtkPow) * (chap ? B.chapterBossAtkMul : boss ? B.bossAtkMul : 1);
    var kind;
    if (boss) kind = 3;
    else if (stage >= 51 && (stage + index) % 4 === 1) kind = 6;       /* 石甲虫（M4.3）：高血慢速高攻 */
    else if (stage >= 31 && (stage + index) % 5 === 3) kind = 5;       /* 幽灵菇（M4.3）：高速低血、受击后冲刺 */
    else if (stage >= 13 && (stage + index) % 2 === 0) kind = 4;       /* 暗夜蝙蝠 */
    else kind = (stage + index) % 3;
    var speed = boss ? (chap ? 42 : 46) : (kind === 4 ? 104 : 86 + Math.min(24, stage * 0.4));
    var atkGap = 1, gold = killGold(stage, boss, chap);
    if (kind === 5) { hp *= 0.85; speed *= 1.2; }
    else if (kind === 6) { hp *= 1.5; atk *= 1.15; speed *= 0.75; gold = Math.round(gold * 1.15); atkGap = 1.2; }
    /* v1.8：词缀只改 atk / speed / atkGap，maxHp 不变；opts.noAffix 可关词缀（模拟对照 / 测试） */
    var af = (opts && opts.noAffix) ? null : stageAffix(stage);
    if (af) {
      if (af.enemyAtkMul) atk *= af.enemyAtkMul;
      if (af.enemySpdMul) speed *= af.enemySpdMul;
      if (af.enemyGapMul) atkGap *= af.enemyGapMul;
    }
    return {
      isBoss: boss, isChapterBoss: !!chap, kind: kind, speed: speed, atkGap: atkGap,
      maxHp: Math.max(1, Math.round(hp)), atk: Math.max(1, Math.round(atk)),
      exp: expKill(stage, boss, chap), gold: gold
    };
  }

  /* ================= v1.8：试炼纯逻辑（评级 / 奖励 / 次数） ================= */
  function challengeDef(key) { return D.CHALLENGE_BY_KEY[key] || null; }
  function challengeRestriction(now) {
    var day = Math.floor((now || Date.now()) / 86400000);
    return D.CH_RESTRICTIONS[((day % D.CH_RESTRICTIONS.length) + D.CH_RESTRICTIONS.length) % D.CH_RESTRICTIONS.length];
  }
  /* 试炼敌人规格：dps 用训练桩（game.js 自建）；survive 用普通敌人模板（无词缀、无金币/经验）；bossrush/restrict 用普通 BOSS 模板（不吃章节倍率） */
  function challengeEnemy(key, stage, i) {
    var def = D.CHALLENGE_BY_KEY[key];
    if (!def) return null;
    if (def.mode === 'survive') {
      var e = enemyFor(stage, (i || 0) % 5, { noAffix: true });
      e.isBoss = false; e.isChapterBoss = false; e.gold = 0; e.exp = 0;
      return e;
    }
    var B = D.BAL, st = Math.max(1, stage), cfg = D.CH_BOSS[def.mode] || { hpMul: 1, atkMul: 1 };
    var hp = B.enemyHpBase * Math.pow(1 + B.enemyHpLin * (st - 1), B.enemyHpPow) * B.bossHpMul * cfg.hpMul;
    var atk = B.enemyAtkBase * Math.pow(1 + B.enemyAtkLin * (st - 1), B.enemyAtkPow) * B.bossAtkMul * cfg.atkMul;
    return {
      isBoss: true, isChapterBoss: false, kind: 3, speed: 46, atkGap: 1,
      maxHp: Math.max(1, Math.round(hp)), atk: Math.max(1, Math.round(atk)), exp: 0, gold: 0
    };
  }
  /* 评级：info 字段见方案 §5；返回 'S'|'A'|'B'|'C'|'D' */
  function challengeTier(key, info) {
    info = info || {};
    var def = D.CHALLENGE_BY_KEY[key];
    if (!def) return 'D';
    if (def.mode === 'dps') {
      var pw = Math.max(1, Number(info.power) || 0);
      var ratio = (Number(info.score) || 0) / (pw * def.dur / 2.3);
      var t = D.CH_DPS_TIER;
      return ratio >= t.S ? 'S' : ratio >= t.A ? 'A' : ratio >= t.B ? 'B' : ratio >= t.C ? 'C' : 'D';
    }
    if (def.mode === 'survive') {
      var tt = Number(info.t) || 0, hpPct = Number(info.hpPct) || 0;
      if (!info.done) return tt >= 30 ? 'C' : 'D';
      return hpPct >= 0.6 ? 'S' : hpPct >= 0.35 ? 'A' : 'B';
    }
    if (def.mode === 'bossrush') {
      var k = Math.floor(Number(info.kills) || 0), t2 = Number(info.t) || 0;
      if (k >= (D.CH_BOSS.bossrush.count || 3)) return t2 <= 45 ? 'S' : t2 <= 75 ? 'A' : 'B';
      return k >= 2 ? 'C' : 'D';
    }
    /* restrict */
    if (!info.killed) return 'D';
    var t3 = Number(info.t) || 0;
    return t3 <= 25 ? 'S' : t3 <= 40 ? 'A' : t3 <= 60 ? 'B' : 'C';
  }
  function betterTier(a, b) {
    var ia = D.CH_TIER_ORDER.indexOf(a), ib = D.CH_TIER_ORDER.indexOf(b);
    return ia >= ib ? (a || '') : (b || '');
  }
  /* 奖励：{ gold, books, ore, gear }（gear 为装备件数，由界面走 resolveDrop 发放；D 级保底见方案 §5.5） */
  function challengeReward(save, key, tier, reason) {
    var out = { gold: 0, books: 0, ore: 0, gear: 0 };
    var def = D.CHALLENGE_BY_KEY[key];
    if (!def || !D.CH_TIER_MULT.hasOwnProperty(tier)) return out;
    if (reason === 'quit') return out; /* v1.8.0 修正：主动放弃不计奖励（不发 D 级 bossrush 金币保底） */
    var mul = D.CH_TIER_MULT[tier], stage = Math.max(1, Math.floor((save && save.stage) || 1));
    var g = Math.round(stageClearGold(stage) * 8 * mul);
    if (def.mode === 'dps') {
      out.books = Math.round((2 + Math.floor(stage / 25)) * mul);
    } else if (def.mode === 'survive') {
      out.ore = Math.round((20 + Math.floor(stage * 0.6)) * mul);
    } else if (def.mode === 'bossrush') {
      out.gold = tier === 'D' ? Math.round(stageClearGold(stage)) : g; /* D 级保底 1 倍通关金币 */
      out.gear = D.CH_GEAR_TIER[tier] || 0;
    } else { /* restrict */
      out.gold = g;
      out.books = Math.round((1 + Math.floor(stage / 40)) * mul);
      out.ore = Math.round((15 + Math.floor(stage / 2)) * mul);
    }
    return out;
  }

  /* ================= 职业与同伴 ================= */
  function classOf(save) { return D.CLASSES[save.cls] || D.CLASSES.novice; }
  function evolveInfo(save) {
    var c = classOf(save);
    if (c.evolves && save.level >= c.evolveLv) return { ok: true, options: c.evolves.slice(), evolveLv: c.evolveLv };
    return { ok: false, options: (c.evolves || []).slice(), evolveLv: c.evolveLv || 0 };
  }
  function evolve(save, clsKey) {
    var info = evolveInfo(save);
    if (!info.ok || info.options.indexOf(clsKey) < 0) return false;
    save.cls = clsKey;
    autoFillSkills(save); /* 新解锁的技能槽/职业树新技能自动填充 */
    return true;
  }
  /* 当前可上阵同伴位：基础 2 + 通关第 60 关后 +1 */
  function teamSize(save) {
    return D.TEAM_SIZE + (((save && save.cleared) || 0) >= D.TEAM_SLOTS_UNLOCK ? 1 : 0);
  }
  /* 解锁同伴：老的 4 只按 unlockStage，新 4 只按 unlock(save) 条件；返回新解锁的 key 列表 */
  function unlockCheck(save) {
    var out = [];
    if (!save.companions) save.companions = { unlocked: [], team: [] };
    var cap = teamSize(save);
    for (var i = 0; i < D.COMPANIONS.length; i++) {
      var c = D.COMPANIONS[i];
      var ok = c.unlockStage !== undefined ? ((save.cleared || 0) >= c.unlockStage) : (typeof c.unlock === 'function' ? !!c.unlock(save) : false);
      if (ok && save.companions.unlocked.indexOf(c.key) < 0) {
        save.companions.unlocked.push(c.key);
        if (save.companions.team.length < cap) save.companions.team.push(c.key);
        out.push(c.key);
      }
    }
    return out;
  }
  function toggleTeam(save, key) {
    var comp = save.companions;
    if (comp.unlocked.indexOf(key) < 0) return false;
    var idx = comp.team.indexOf(key);
    if (idx >= 0) { comp.team.splice(idx, 1); return true; }
    if (comp.team.length >= teamSize(save)) return false;
    comp.team.push(key);
    return true;
  }

  /* ================= M4：多技能槽 ================= */
  /* 职业自身技能（从当前职业沿 parent 往上拼接，靠前优先） */
  function classSkillPool(clsKey) {
    var out = [], key = clsKey, guard = 0;
    while (key && D.CLASSES[key] && guard++ < 12) {
      var own = D.CLASS_OWN_SKILLS[key] || [];
      for (var i = 0; i < own.length; i++) if (D.SKILLS[own[i]] && out.indexOf(own[i]) < 0) out.push(own[i]);
      key = D.CLASSES[key].parent;
    }
    if (out.length) {
      for (var u = 0; u < D.UNIVERSAL_SKILLS.length; u++) {
        if (out.indexOf(D.UNIVERSAL_SKILLS[u]) < 0) out.push(D.UNIVERSAL_SKILLS[u]);
      }
    }
    return out;
  }
  /* 技能槽数：未转职 1 / 一转 2 / 进阶 3 */
  function skillSlotCount(save) {
    var c = D.CLASSES[(save && save.cls) || 'novice'] || D.CLASSES.novice;
    return Math.min(D.SKILL_SLOT_MAX, 1 + (c.tier >= 1 ? 1 : 0) + (c.tier >= 2 ? 1 : 0));
  }
  function equippedSkills(save) {
    var out = [], arr = (save && Array.isArray(save.skills)) ? save.skills : [];
    for (var i = 0; i < D.SKILL_SLOT_MAX; i++) {
      var sk = D.SKILLS[arr[i]];
      if (sk) out.push({ slot: i, skill: sk });
    }
    if (!out.length && !Array.isArray(save && save.skills)) {
      var own = D.CLASS_OWN_SKILLS[(save && save.cls) || 'novice'] || D.CLASS_OWN_SKILLS.novice;
      var sig = D.SKILLS[own[0]];
      if (sig) out.push({ slot: 0, skill: sig });
    }
    return out;
  }
  /* 清理并补满技能槽（迁移 / 转职 / 存档校验共用），返回是否发生变更 */
  function autoFillSkills(save) {
    if (!save) return false;
    var changed = false, i, j;
    if (!Array.isArray(save.skills)) { save.skills = []; changed = true; }
    while (save.skills.length < D.SKILL_SLOT_MAX) { save.skills.push(''); changed = true; }
    if (save.skills.length > D.SKILL_SLOT_MAX) { save.skills.length = D.SKILL_SLOT_MAX; changed = true; }
    var slots = skillSlotCount(save), pool = classSkillPool(save.cls);
    for (i = D.SKILL_SLOT_MAX - 1; i >= 0; i--) {
      var k = save.skills[i];
      if (i >= slots) { if (k) { save.skills[i] = ''; changed = true; } continue; }
      if (!k) continue;
      if (pool.indexOf(k) < 0 || save.skills.indexOf(k) !== i) { save.skills[i] = ''; changed = true; }
    }
    for (i = 0; i < slots; i++) {
      if (save.skills[i]) continue;
      for (j = 0; j < pool.length; j++) {
        if (save.skills.indexOf(pool[j]) < 0) { save.skills[i] = pool[j]; changed = true; break; }
      }
    }
    return changed;
  }
  /* 把 key 装到第 idx 槽；若 key 已在别的槽则两槽互换。返回是否成功 */
  function equipSkill(save, idx, key) {
    if (!save || !D.SKILLS[key]) return false;
    if (!Array.isArray(save.skills)) autoFillSkills(save);
    var slots = skillSlotCount(save), pool = classSkillPool(save.cls);
    if (idx < 0 || idx >= slots || pool.indexOf(key) < 0) return false;
    var cur = save.skills[idx] || '';
    if (cur === key) return false;
    var other = save.skills.indexOf(key);
    if (other >= 0 && other < slots) save.skills[other] = cur;
    save.skills[idx] = key;
    return true;
  }

  /* ================= M4：背包与锁定 ================= */
  function bagItems(save) { return (save && save.bag && save.bag.items) || []; }
  function autoSalvageLine(save) {
    var v = save && save.bag ? save.bag.autoSalvage : D.AUTO_SALVAGE_DEFAULT;
    if (typeof v !== 'number' || isNaN(v)) v = D.AUTO_SALVAGE_DEFAULT;
    return clamp(Math.floor(v), D.AUTO_SALVAGE_MIN, D.AUTO_SALVAGE_MAX);
  }
  function setAutoSalvage(save, v) {
    if (!save.bag) save.bag = { autoSalvage: D.AUTO_SALVAGE_DEFAULT, items: [] };
    var n = Number(v);
    if (isNaN(n)) n = D.AUTO_SALVAGE_DEFAULT;
    save.bag.autoSalvage = clamp(Math.floor(n), D.AUTO_SALVAGE_MIN, D.AUTO_SALVAGE_MAX);
    return save.bag.autoSalvage;
  }
  /* v1.7 套装保护开关（默认开） */
  function setSetProtect(save, v) {
    if (!save) return false;
    save.setProtect = !!v;
    return save.setProtect;
  }
  function dropAutoSalvaged(save, item) {
    var line = autoSalvageLine(save);
    return line >= 0 && item.rar <= line;
  }
  /* 把 item 装到 slotKey 后的属性（不修改 save） */
  function statsWithEquip(save, slotKey, item) {
    var trial = {}, k;
    for (k in save) if (Object.prototype.hasOwnProperty.call(save, k)) trial[k] = save[k];
    trial.equipped = {};
    for (var i = 0; i < D.SLOTS.length; i++) {
      var key = D.SLOTS[i].key;
      trial.equipped[key] = (save && save.equipped && save.equipped[key]) || null;
    }
    trial.equipped[slotKey] = item || null;
    return computeStats(trial);
  }
  /* 把 item 装到 slotKey 后的战力（不修改 save） */
  function powerWithEquip(save, slotKey, item) {
    return power(statsWithEquip(save, slotKey, item));
  }
  /* 各套装当前生效档位：6 / 4 / 2 / 0（取最高已激活档） */
  function setTiers(st) {
    var counts = (st && st.setCounts) || {}, out = {};
    D.SETS.forEach(function (set) {
      var c = counts[set.id] || 0;
      out[set.id] = c >= 6 ? 6 : c >= 4 ? 4 : c >= 2 ? 2 : 0;
    });
    return out;
  }
  /* 装备唯一 id：保证 equipped 与背包内物品都有不重复正整数 uid（幂等） */
  function ensureUids(save) {
    if (!save) return save;
    var seen = {}, next = Math.max(1, Math.floor(Number(save.nextUid) || 1));
    function visit(it) {
      if (!it || typeof it !== 'object') return;
      var u = Math.floor(Number(it.uid) || 0);
      if (u > 0 && !seen[u]) { seen[u] = 1; it.uid = u; if (u >= next) next = u + 1; }
      else { it.uid = next++; seen[it.uid] = 1; }
    }
    if (save.equipped) {
      for (var i = 0; i < D.SLOTS.length; i++) visit(save.equipped[D.SLOTS[i].key]);
    }
    var items = bagItems(save);
    for (var j = 0; j < items.length; j++) visit(items[j]);
    save.nextUid = next;
    return save;
  }
  function cloneItem(it) {
    if (!it) return null;
    var afs = [];
    var src = it.affixes || [];
    for (var i = 0; i < src.length; i++) afs.push({ k: src[i].k, v: src[i].v });
    return { uid: Math.floor(Number(it.uid) || 0), slot: it.slot, rar: it.rar, ilvl: it.ilvl, set: it.set || 0, affixes: afs, lock: it.lock ? 1 : 0 };
  }
  function findItemByUid(save, uid) {
    uid = Math.floor(Number(uid) || 0);
    if (!save || uid <= 0) return null;
    if (save.equipped) {
      for (var i = 0; i < D.SLOTS.length; i++) {
        var key = D.SLOTS[i].key, it = save.equipped[key];
        if (it && Number(it.uid) === uid) return { where: 'equipped', slot: key, item: it };
      }
    }
    var items = bagItems(save);
    for (var j = 0; j < items.length; j++) if (items[j] && Number(items[j].uid) === uid) return { where: 'bag', idx: j, item: items[j] };
    return null;
  }
  /* 背包某件装备的对比信息 */
  function previewBagItem(save, idx) {
    var items = bagItems(save), it = items[idx];
    if (!it) return null;
    var curP = power(computeStats(save)), newP = powerWithEquip(save, it.slot, it);
    var cur = save.equipped ? save.equipped[it.slot] : null;
    return { item: it, power: newP, current: curP, delta: newP - curP, better: newP > curP, slotLocked: !!(cur && cur.lock), value: salvageValue(it) };
  }
  function findLowestUnlocked(save) {
    var items = bagItems(save), best = -1, bv = Infinity;
    for (var i = 0; i < items.length; i++) {
      if (items[i].lock) continue;
      var v = salvageValue(items[i]);
      if (v < bv) { bv = v; best = i; }
    }
    return { idx: best, value: best >= 0 ? bv : 0 };
  }
  /* 尝试把 item 放入背包；满时：若包内有未锁定且价值更低的装备则分解它腾位，否则放不下 */
  function bagTryAdd(save, item) {
    var items = bagItems(save);
    if (items.length < bagCapacity(save)) { items.push(item); return { ok: true, sold: 0, gold: 0 }; }
    var selfVal = salvageValue(item), low = findLowestUnlocked(save);
    var allowLower = low.idx >= 0 && (item.lock ? true : low.value < selfVal);
    if (allowLower) {
      var removed = items.splice(low.idx, 1)[0];
      items.push(item);
      return { ok: true, sold: 1, gold: low.value, removed: removed };
    }
    return { ok: false, sold: 0, gold: 0 };
  }
  /* 开灯 / 装备副本掉落判定（统一入口） */
  function resolveDrop(save, item) {
    ensureUids(save);
    if (item && !(Number(item.uid) > 0)) { item.uid = save.nextUid || 1; save.nextUid = item.uid + 1; }
    var eq = save.equipped || {}, cur = eq[item.slot] || null;
    var slotLocked = !!(cur && cur.lock);
    var curStats = computeStats(save), curP = power(curStats);
    var trialStats = statsWithEquip(save, item.slot, item), newP = power(trialStats);
    var better = newP > curP;
    var out = { action: 'salvaged', equipped: false, bagged: false, gold: 0, old: null, delta: 0, bagFull: false, locked: slotLocked, autoSold: 0, item: item, protected: false, breakInfo: null };
    /* v1.7 套装保护：自动换装若会让任一套装档位（6/4/2）下降 → 不换上，绕过自动分解线进包 */
    if (better && !slotLocked && save.setProtect !== false) {
      var tb = setTiers(curStats), ta = setTiers(trialStats);
      for (var si = 0; si < D.SETS.length; si++) {
        var sid = D.SETS[si].id;
        if (ta[sid] < tb[sid]) {
          out.protected = true;
          out.breakInfo = { setId: sid, key: D.SETS[si].key, name: D.SETS[si].name, before: tb[sid], after: ta[sid] };
          break;
        }
      }
    }
    if (out.protected) {
      var rp = bagTryAdd(save, item);
      if (rp.ok) {
        out.action = 'bagged'; out.bagged = true;
        if (rp.gold) { save.gold += rp.gold; out.gold += rp.gold; out.autoSold += rp.sold; }
        return out;
      }
      var gp = salvageValue(item); save.gold += gp; out.gold += gp; out.bagFull = true;
      return out;
    }
    if (better && !slotLocked) {
      eq[item.slot] = item;
      out.action = 'equipped'; out.equipped = true; out.delta = newP - curP; out.old = cur || null;
      if (cur) {
        if (dropAutoSalvaged(save, cur)) {
          var g1 = salvageValue(cur); save.gold += g1; out.gold += g1;
        } else {
          var r1 = bagTryAdd(save, cur);
          if (r1.ok) { if (r1.gold) { save.gold += r1.gold; out.gold += r1.gold; out.autoSold += r1.sold; } }
          else { var g2 = salvageValue(cur); save.gold += g2; out.gold += g2; out.bagFull = true; }
        }
      }
      return out;
    }
    /* 比当前弱（或部位已锁定）：走分解线 / 入包 */
    if (!better && dropAutoSalvaged(save, item)) {
      var g3 = salvageValue(item); save.gold += g3; out.gold += g3;
      return out;
    }
    var r2 = bagTryAdd(save, item);
    if (r2.ok) {
      out.action = 'bagged'; out.bagged = true;
      if (r2.gold) { save.gold += r2.gold; out.gold += r2.gold; out.autoSold += r2.sold; }
      return out;
    }
    var g4 = salvageValue(item); save.gold += g4; out.gold += g4; out.bagFull = true;
    return out;
  }
  /* 手动把背包第 idx 件换到身上：新装备上身、旧装备进包（净格数不变） */
  function equipFromBag(save, idx) {
    var items = bagItems(save), it = items[idx];
    if (!it) return { ok: false, reason: 'index' };
    var before = power(computeStats(save));
    items.splice(idx, 1);
    var old = (save.equipped && save.equipped[it.slot]) || null;
    save.equipped[it.slot] = it;
    if (old) items.push(old);
    var after = power(computeStats(save));
    return { ok: true, old: old, item: it, delta: after - before };
  }
  function toggleBagLock(save, idx) {
    var it = bagItems(save)[idx];
    if (!it) return false;
    it.lock = it.lock ? 0 : 1;
    return !!it.lock;
  }
  function toggleEquipLock(save, slotKey) {
    var it = save && save.equipped ? save.equipped[slotKey] : null;
    if (!it) return false;
    it.lock = it.lock ? 0 : 1;
    return !!it.lock;
  }
  /* 分解背包第 idx 件（已锁定不可分解），返回金币或 null */
  function salvageBag(save, idx) {
    var items = bagItems(save), it = items[idx];
    if (!it || it.lock) return null;
    items.splice(idx, 1);
    var g = salvageValue(it);
    save.gold += g;
    return g;
  }
  /* 一键分解：所有未锁定且不优于当前同部位装备的物品，返回 { count, gold } */
  function salvageJunk(save) {
    var items = bagItems(save), curP = power(computeStats(save));
    var count = 0, gold = 0, kept = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it.lock && powerWithEquip(save, it.slot, it) <= curP) {
        var g = salvageValue(it); save.gold += g; gold += g; count++;
      } else kept.push(it);
    }
    if (count) save.bag.items = kept;
    return { count: count, gold: gold };
  }
  function bagRecycleValue(save) {
    var items = bagItems(save), v = 0;
    for (var i = 0; i < items.length; i++) if (!items[i].lock) v += salvageValue(items[i]);
    return v;
  }

  /* ================= M4.2：符文（被动） ================= */
  function runeSlotCount(save) {
    var lv = (save && save.level) || 1, n = 0;
    for (var i = 0; i < D.RUNE_SLOTS_UNLOCK.length; i++) if (lv >= D.RUNE_SLOTS_UNLOCK[i]) n++;
    return n;
  }
  function runeUnlocked(save, runeOrKey) {
    var r = typeof runeOrKey === 'string' ? D.RUNE_BY_KEY[runeOrKey] : runeOrKey;
    return !!(r && r.check(save || {}));
  }
  function unlockedRunes(save) { return D.RUNES.filter(function (r) { return r.check(save || {}); }); }
  function equippedRunes(save) {
    var out = [], arr = (save && Array.isArray(save.runes)) ? save.runes : [];
    for (var i = 0; i < arr.length; i++) { var r = D.RUNE_BY_KEY[arr[i]]; if (r) out.push({ slot: i, rune: r }); }
    return out;
  }
  /* 清理非法/未解锁/重复符文，并把有空的已解锁槽自动填上（按 D.RUNES 顺序取未装备的已解锁符文） */
  function autoFillRunes(save) {
    if (!save) return false;
    var changed = false, i, j;
    if (!Array.isArray(save.runes)) { save.runes = []; changed = true; }
    while (save.runes.length < D.RUNE_SLOTS_UNLOCK.length) { save.runes.push(''); changed = true; }
    if (save.runes.length > D.RUNE_SLOTS_UNLOCK.length) { save.runes.length = D.RUNE_SLOTS_UNLOCK.length; changed = true; }
    var slots = runeSlotCount(save);
    for (i = save.runes.length - 1; i >= 0; i--) {
      var k = save.runes[i];
      if (i >= slots) { if (k) { save.runes[i] = ''; changed = true; } continue; }
      if (!k) continue;
      var r = D.RUNE_BY_KEY[k];
      if (!r || !r.check(save) || save.runes.indexOf(k) !== i) { save.runes[i] = ''; changed = true; }
    }
    var avail = unlockedRunes(save);
    for (i = 0; i < slots; i++) {
      if (save.runes[i]) continue;
      for (j = 0; j < avail.length; j++) {
        if (save.runes.indexOf(avail[j].key) < 0) { save.runes[i] = avail[j].key; changed = true; break; }
      }
    }
    return changed;
  }
  /* 把已解锁符文装到第 idx 槽；若已在别槽则互换 */
  function equipRune(save, idx, key) {
    if (!save || !D.RUNE_BY_KEY[key]) return false;
    if (!Array.isArray(save.runes)) autoFillRunes(save);
    var slots = runeSlotCount(save);
    if (idx < 0 || idx >= slots || !runeUnlocked(save, key)) return false;
    var cur = save.runes[idx] || '';
    if (cur === key) return false;
    var other = save.runes.indexOf(key);
    if (other >= 0 && other < slots) save.runes[other] = cur;
    save.runes[idx] = key;
    return true;
  }

  /* ================= v2.1：遗物（12 件 / 3 槽） ================= */
  function relicSlotCount(save) {
    var c = (save && save.cleared) || 0, n = 0;
    for (var i = 0; i < D.RELIC_SLOTS_UNLOCK.length; i++) if (c >= D.RELIC_SLOTS_UNLOCK[i]) n++;
    return n;
  }
  function relicUnlocked(save, relicOrKey) {
    var r = typeof relicOrKey === 'string' ? D.RELIC_BY_KEY[relicOrKey] : relicOrKey;
    return !!(r && typeof r.check === 'function' && r.check(save || {}));
  }
  function unlockedRelics(save) { return D.RELICS.filter(function (r) { return r.check(save || {}); }); }
  function equippedRelics(save) {
    var out = [], arr = (save && Array.isArray(save.relics)) ? save.relics : [], slots = relicSlotCount(save || {});
    for (var i = 0; i < arr.length && i < slots; i++) { var r = D.RELIC_BY_KEY[arr[i]]; if (r) out.push({ slot: i, relic: r }); }
    return out;
  }
  /* 清理非法/未解锁/越槽/重复遗物；与符文不同：不自动填充（带代价，由玩家选择） */
  function sanitizeRelics(save) {
    if (!save) return false;
    var changed = false, i;
    if (!Array.isArray(save.relics)) { save.relics = []; changed = true; }
    while (save.relics.length < D.RELIC_SLOTS_UNLOCK.length) { save.relics.push(''); changed = true; }
    if (save.relics.length > D.RELIC_SLOTS_UNLOCK.length) { save.relics.length = D.RELIC_SLOTS_UNLOCK.length; changed = true; }
    var slots = relicSlotCount(save);
    for (i = 0; i < save.relics.length; i++) {
      var k = save.relics[i];
      if (!k) continue;
      if (i >= slots || !D.RELIC_BY_KEY[k] || !relicUnlocked(save, k) || save.relics.indexOf(k) !== i) { save.relics[i] = ''; changed = true; }
    }
    return changed;
  }
  /* 把已解锁遗物装到第 idx 槽（'' = 卸下）；若已在别槽则两槽互换 */
  function equipRelic(save, idx, key) {
    if (!save) return false;
    if (!Array.isArray(save.relics)) sanitizeRelics(save);
    var slots = relicSlotCount(save);
    if (!(idx >= 0 && idx < slots)) return false;
    key = key || '';
    if (key && !relicUnlocked(save, key)) return false;
    var cur = save.relics[idx] || '';
    if (cur === key) return false;
    if (key) {
      var other = save.relics.indexOf(key);
      if (other >= 0 && other < slots) save.relics[other] = cur;
    }
    save.relics[idx] = key;
    return true;
  }

  /* ================= v2.1：菇灵觉醒（Lv.60 天赋） ================= */
  function talentUnlocked(save) { return !!save && (save.level || 1) >= D.TALENT_UNLOCK_LV; }
  function talentCount(save) {
    var t = (save && save.talents) || {}, n = 0;
    for (var i = 0; i < D.TALENTS.length; i++) if (t[D.TALENTS[i].id]) n++;
    return n;
  }
  /* 天赋状态：owned 已参悟 / level 未到 Lv.60 / prime 前置未参悟 / poor 精华不足 / ok 可参悟 */
  function talentState(save, t) {
    var def = typeof t === 'string' ? D.TALENT_BY_ID[t] : t;
    if (!def) return 'level';
    var own = (save && save.talents) || {};
    if (own[def.id]) return 'owned';
    if (!talentUnlocked(save)) return 'level';
    if (def.need && !own[def.need]) return 'prime';
    if (((save && save.essence) || 0) < def.cost) return 'poor';
    return 'ok';
  }
  function buyTalent(save, id) {
    var def = D.TALENT_BY_ID[id];
    if (!save || !def) return { ok: false, reason: 'key', cost: 0 };
    var st = talentState(save, def);
    if (st !== 'ok') return { ok: false, reason: st, cost: def.cost, need: def.need || '' };
    if (!save.talents) save.talents = {};
    save.essence = Math.max(0, Math.floor(Number(save.essence) || 0) - def.cost);
    save.talents[def.id] = 1;
    return { ok: true, id: def.id, cost: def.cost, essence: save.essence };
  }

  /* ================= v1.7：2 倍速 / 构筑预设 ================= */
  function canFast(save) { return !!save && (save.cleared || 0) >= D.SPEED2_UNLOCK_CLEARED; }
  function speedMul(save) { return canFast(save) && save.fast ? 2 : 1; }
  function toggleFast(save) {
    if (!save || !canFast(save)) { if (save) save.fast = false; return false; }
    save.fast = !save.fast;
    return !!save.fast;
  }
  function ensurePresets(save) {
    if (!save) return;
    if (!Array.isArray(save.presets)) save.presets = [];
    while (save.presets.length < D.PRESET_SLOTS) save.presets.push(null);
    if (save.presets.length > D.PRESET_SLOTS) save.presets.length = D.PRESET_SLOTS;
  }
  /* 把当前装备/技能/符文/同伴保存到第 idx 个预设槽（深拷贝，不影响当前装备） */
  function savePreset(save, idx) {
    if (!save || idx < 0 || idx >= D.PRESET_SLOTS) return { ok: false, reason: 'index', itemCount: 0 };
    ensureUids(save);
    ensurePresets(save);
    var items = {}, n = 0;
    for (var i = 0; i < D.SLOTS.length; i++) {
      var key = D.SLOTS[i].key, it = save.equipped ? save.equipped[key] : null;
      if (it) { items[key] = cloneItem(it); n++; }
    }
    var ps = {
      items: items,
      skills: Array.isArray(save.skills) ? save.skills.slice(0, D.SKILL_SLOT_MAX) : [],
      runes: Array.isArray(save.runes) ? save.runes.slice(0, D.RUNE_SLOTS_UNLOCK.length) : [],
      team: (save.companions && Array.isArray(save.companions.team)) ? save.companions.team.slice(0, D.TEAM_SIZE + 1) : [],
      at: Date.now()
    };
    while (ps.skills.length < D.SKILL_SLOT_MAX) ps.skills.push('');
    while (ps.runes.length < D.RUNE_SLOTS_UNLOCK.length) ps.runes.push('');
    save.presets[idx] = ps;
    return { ok: true, preset: ps, itemCount: n };
  }
  function clearPreset(save, idx) {
    if (!save || idx < 0 || idx >= D.PRESET_SLOTS) return false;
    ensurePresets(save);
    if (!save.presets[idx]) return false;
    save.presets[idx] = null;
    return true;
  }
  /* 预设展示摘要（装备缺失按当前装备/背包实时判定） */
  function presetInfo(save, idx) {
    var ps = (save && Array.isArray(save.presets)) ? save.presets[idx] : null;
    if (!ps) return { filled: false, itemCount: 0, missing: [], missingCount: 0, setText: '', skills: [], runes: [], team: [], at: 0 };
    var itemCount = 0, missing = [], counts = {}, i;
    var items = ps.items || {};
    for (i = 0; i < D.SLOTS.length; i++) {
      var key = D.SLOTS[i].key, want = items[key];
      if (!want) continue;
      itemCount++;
      if (want.set) counts[want.set] = (counts[want.set] || 0) + 1;
      if (!findItemByUid(save, want.uid)) missing.push(key);
    }
    var setText = D.SETS.filter(function (s) { return counts[s.id]; })
      .sort(function (a, b) { return (counts[b.id] || 0) - (counts[a.id] || 0); })
      .map(function (s) { return s.name + ' ' + counts[s.id]; }).join(' · ');
    return {
      filled: true, itemCount: itemCount, missing: missing, missingCount: missing.length, setText: setText,
      skills: (ps.skills || []).filter(function (k) { return !!D.SKILLS[k]; }),
      runes: (ps.runes || []).filter(function (k) { return !!D.RUNE_BY_KEY[k]; }),
      team: (ps.team || []).filter(function (k) { return !!D.COMPANION_BY_KEY[k]; }),
      at: ps.at || 0
    };
  }
  /* 应用第 idx 个预设：按 uid 交换装备（净背包件数不变，强化归部位、保留）；技能/符文/同伴按当前职业与解锁状态过滤 */
  function applyPreset(save, idx) {
    if (!save || idx < 0 || idx >= D.PRESET_SLOTS) return { ok: false, reason: 'index', swapped: [], missing: [], missingItems: [] };
    ensurePresets(save);
    var ps = save.presets[idx];
    if (!ps) return { ok: false, reason: 'empty', swapped: [], missing: [], missingItems: [] };
    ensureUids(save);
    if (!save.equipped) save.equipped = { weapon: null, helmet: null, armor: null, boots: null, necklace: null, ring: null };
    var swapped = [], missing = [], missingItems = [], i;
    var items = ps.items || {};
    for (i = 0; i < D.SLOTS.length; i++) {
      var slot = D.SLOTS[i].key, want = items[slot];
      if (!want || !(Number(want.uid) > 0)) continue;
      if (want.slot !== slot) continue;
      var cur = save.equipped[slot] || null;
      if (cur && Number(cur.uid) === Number(want.uid)) continue;
      var loc = findItemByUid(save, want.uid);
      if (!loc || loc.item.slot !== slot) { missing.push(slot); missingItems.push(cloneItem(want)); continue; }
      if (loc.where !== 'bag') continue;
      var bag = bagItems(save);
      bag.splice(loc.idx, 1);
      save.equipped[slot] = loc.item;
      if (cur) bag.push(cur);
      swapped.push(slot);
    }
    /* 技能：职业池内 + 槽位数内 + 不重复，再自动补满 */
    var skBefore = (save.skills || []).join('|');
    var pool = classSkillPool(save.cls), skSlots = skillSlotCount(save);
    var newSk = [], wantSk = Array.isArray(ps.skills) ? ps.skills : [];
    for (i = 0; i < D.SKILL_SLOT_MAX; i++) {
      var sk = (i < skSlots && wantSk[i] && D.SKILLS[wantSk[i]] && pool.indexOf(wantSk[i]) >= 0 && newSk.indexOf(wantSk[i]) < 0) ? wantSk[i] : '';
      newSk.push(sk);
    }
    save.skills = newSk; autoFillSkills(save);
    /* 符文：已解锁 + 槽位内 + 不重复，再自动补空 */
    var rnBefore = (save.runes || []).join('|');
    var rnSlots = runeSlotCount(save);
    var newRn = [], wantRn = Array.isArray(ps.runes) ? ps.runes : [];
    for (i = 0; i < D.RUNE_SLOTS_UNLOCK.length; i++) {
      var rkey = (i < rnSlots && wantRn[i] && D.RUNE_BY_KEY[wantRn[i]] && runeUnlocked(save, wantRn[i]) && newRn.indexOf(wantRn[i]) < 0) ? wantRn[i] : '';
      newRn.push(rkey);
    }
    save.runes = newRn; autoFillRunes(save);
    /* 同伴：已解锁 + 不重复 + 不超过当前上阵位 */
    var tmBefore = ((save.companions && save.companions.team) || []).join('|');
    if (save.companions) {
      var unlocked = save.companions.unlocked || [], cap = teamSize(save), team = [], wantTm = Array.isArray(ps.team) ? ps.team : [];
      for (i = 0; i < wantTm.length && team.length < cap; i++) {
        var tk = wantTm[i];
        if (D.COMPANION_BY_KEY[tk] && unlocked.indexOf(tk) >= 0 && team.indexOf(tk) < 0) team.push(tk);
      }
      save.companions.team = team;
    }
    return {
      ok: true, swapped: swapped, missing: missing, missingItems: missingItems,
      skillsChanged: skBefore !== (save.skills || []).join('|'),
      runesChanged: rnBefore !== (save.runes || []).join('|'),
      teamChanged: tmBefore !== ((save.companions && save.companions.team) || []).join('|')
    };
  }

  /* ================= M4.2：背包扩容 / 塔里程碑 ================= */
  function bagCapacity(save) {
    var cap = save && save.bag ? clamp(Math.floor(Number(save.bag.cap) || 0), 0, D.BAG_MAX_CAP) : 0;
    return D.BAG_SIZE + cap * D.BAG_CAP_STEP;
  }
  function bagUpgradeInfo(save) {
    var cap = (save && save.bag ? clamp(Math.floor(Number(save.bag.cap) || 0), 0, D.BAG_MAX_CAP) : 0);
    if (cap >= D.BAG_MAX_CAP) return { ok: false, reason: 'max', cap: cap };
    var up = D.BAG_UPGRADES[cap];
    if ((save.cleared || 0) < up.cleared) return { ok: false, reason: 'cleared', needCleared: up.cleared, up: up, cap: cap };
    if ((save.gold || 0) < up.gold) return { ok: false, reason: 'gold', gold: up.gold, ore: up.ore, up: up, cap: cap };
    if (up.ore && (((save.mine && save.mine.ore) || 0) < up.ore)) return { ok: false, reason: 'ore', gold: up.gold, ore: up.ore, up: up, cap: cap };
    return { ok: true, cap: cap, nextCap: cap + 1, nextCapacity: D.BAG_SIZE + (cap + 1) * D.BAG_CAP_STEP, gold: up.gold, ore: up.ore, up: up };
  }
  function upgradeBag(save) {
    var info = bagUpgradeInfo(save);
    if (!info.ok) return info;
    save.gold -= info.gold;
    if (info.ore) save.mine.ore -= info.ore;
    save.bag.cap = info.nextCap;
    return info;
  }
  /* 无尽塔每 10 层首通奖励；非里程碑层返回 null */
  function towerMilestoneReward(cleared) {
    cleared = Math.floor(Number(cleared) || 0);
    if (cleared <= D.TOTAL_STORY_STAGES) return null;
    var layer = cleared - D.TOTAL_STORY_STAGES;
    if (layer % D.TOWER_MILESTONE !== 0) return null;
    return {
      layer: layer,
      gold: Math.round(stageClearGold(cleared) * 12),
      ore: 20 + Math.floor(layer / 5),
      books: layer % 20 === 0 ? 2 : 1,
      essence: layer * (D.TOWER_MILESTONE_ESSENCE || 0)
    };
  }

  /* ================= 存档 ================= */
  function newSave(now) {
    now = now || Date.now();
    return {
      v: 6, name: '冒险者', createdAt: now, stage: 1, kills: 0, gold: 0, lampLv: 1, totalLamps: 0, pity: 0,
      oil: D.OIL_START, oilTs: now,
      level: 1, exp: 0, cls: 'novice',
      equipped: { weapon: null, helmet: null, armor: null, boots: null, necklace: null, ring: null },
      slotEnh: { weapon: 0, helmet: 0, armor: 0, boots: 0, necklace: 0, ring: 0 },
      skills: ['smash', '', ''],
      runes: ['', '', ''],
      bag: { autoSalvage: D.AUTO_SALVAGE_DEFAULT, cap: 0, items: [] },
      companions: { unlocked: [], team: [] },
      selected: 'weapon', cleared: 0, bestStage: 1,
      books: 0, skillLv: 1,
      challenges: { dps: { n: 2, ts: now }, survive: { n: 2, ts: now }, bossrush: { n: 2, ts: now }, restrict: { n: 2, ts: now } },
      chBest: { dps: '', survive: '', bossrush: '', restrict: '' }, chSlot: 'weapon',
      mine: { picks: D.MINE.picksMax, ts: now, ore: 0, depth: 1, digProgress: 0, tech: { atk: 0, hp: 0, def: 0, gold: 0 } },
      manor: { plots: [{ crop: null, at: 0 }, { crop: null, at: 0 }, { crop: null, at: 0 }, { crop: null, at: 0 }] },
      ach: {}, life: { harvest: 0, digs: 0, dungeon: 0 },
      flags: { myth: false, set6: false, enh20: false, setFire6: false, setThorn6: false },
      sound: true, music: true, guideStep: 0, lastTime: now,
      nextUid: 1, fast: false, setProtect: true, presets: [null, null, null],
      relics: ['', '', ''], essence: 0, talents: {} /* v2.1：遗物 / 菇灵精华 / 觉醒天赋 */
    };
  }

  function sanitizeItem(raw, slotKey) {
    if (!raw || typeof raw !== 'object') return null;
    var affs = [];
    if (Array.isArray(raw.affixes)) {
      for (var i = 0; i < raw.affixes.length && affs.length < 3; i++) {
        var a = raw.affixes[i];
        if (a && D.AFFIX_BY_KEY[a.k]) affs.push({ k: a.k, v: Math.max(0, Number(a.v) || 0) });
      }
    }
    return {
      uid: Math.max(0, Math.floor(Number(raw.uid) || 0)),
      slot: slotKey,
      rar: clamp(Math.floor(Number(raw.rar) || 0), 0, D.RARITIES.length - 1),
      ilvl: clamp(Math.floor(Number(raw.ilvl) || 1), 1, 999),
      set: clamp(Math.floor(Number(raw.set) || 0), 0, D.SETS.length),
      affixes: affs,
      lock: raw.lock ? 1 : 0
    };
  }
  function sanitizeBagItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var slotKey = raw.slot;
    if (!D.SLOT_BY_KEY[slotKey]) return null;
    return sanitizeItem(raw, slotKey);
  }

  /* 接受 v1（MVP 4 部位）或 v2 存档，补全缺省字段；v1 自动迁移 */
  function sanitizeSave(raw, now) {
    now = now || Date.now();
    var s = newSave(now);
    if (!raw || typeof raw !== 'object') return s;
    s.name = cleanName(raw.name, '冒险者');
    s.createdAt = Math.max(0, Math.floor(Number(raw.createdAt) || now));
    s.stage = clamp(Math.floor(Number(raw.stage) || 1), 1, 99999);
    s.kills = clamp(Math.floor(Number(raw.kills) || 0), 0, D.ENEMIES_PER_STAGE);
    s.gold = Math.max(0, Math.floor(Number(raw.gold) || 0));
    s.lampLv = clamp(Math.floor(Number(raw.lampLv) || 1), 1, 999);
    s.totalLamps = Math.max(0, Math.floor(Number(raw.totalLamps) || 0));
    s.pity = clamp(Math.floor(Number(raw.pity) || 0), 0, D.PITY_MAX - 1);
    s.oil = clamp(Number(raw.oil), 0, D.OIL_CAP_MAX);
    if (raw.oil === undefined || isNaN(s.oil)) s.oil = D.OIL_START;
    s.oilTs = Number(raw.oilTs) || now;
    s.level = clamp(Math.floor(Number(raw.level) || 1), 1, D.LEVEL_CAP);
    s.exp = Math.max(0, Math.floor(Number(raw.exp) || 0));
    s.cls = D.CLASSES[raw.cls] ? raw.cls : 'novice';
    s.selected = D.SLOT_BY_KEY[raw.selected] ? raw.selected : 'weapon';
    s.cleared = clamp(Math.floor(Number(raw.cleared) || 0), 0, 99999);
    s.bestStage = Math.max(s.stage, Math.floor(Number(raw.bestStage) || 1));
    s.sound = raw.sound !== false;
    s.guideStep = clamp(Math.floor(Number(raw.guideStep) || 0), 0, 9);
    s.lastTime = Number(raw.lastTime) || now;

    if (raw.equipped && typeof raw.equipped === 'object') {
      for (var i = 0; i < D.SLOTS.length; i++) {
        var key = D.SLOTS[i].key;
        var rawIt = raw.equipped[key];
        s.equipped[key] = sanitizeItem(rawIt, key);
        /* 强化等级归部位：优先读 slotEnh；旧档（v1/v2）从已装备物品的 enh 迁移 */
        var enhRaw;
        if (raw.slotEnh && typeof raw.slotEnh === 'object' && raw.slotEnh[key] !== undefined) enhRaw = raw.slotEnh[key];
        else enhRaw = rawIt && typeof rawIt === 'object' ? rawIt.enh : 0;
        s.slotEnh[key] = clamp(Math.floor(Number(enhRaw) || 0), 0, 999);
      }
    } else if (raw.slotEnh && typeof raw.slotEnh === 'object') {
      for (var ei = 0; ei < D.SLOTS.length; ei++) {
        var ekey = D.SLOTS[ei].key;
        s.slotEnh[ekey] = clamp(Math.floor(Number(raw.slotEnh[ekey]) || 0), 0, 999);
      }
    }
    /* 老存档（v1）没有这些字段，给出合理初始值 */
    if (raw.v === 1 || raw.level === undefined) {
      s.oil = Math.max(s.oil, D.OIL_START);
      s.guideStep = s.totalLamps > 0 ? 3 : 0;
      s.cleared = Math.max(0, s.bestStage - 1);
      s.pity = 0;
    }
    if (raw.companions && typeof raw.companions === 'object') {
      var unlocked = [];
      if (Array.isArray(raw.companions.unlocked)) {
        for (var k = 0; k < raw.companions.unlocked.length; k++) {
          var ck = raw.companions.unlocked[k];
          if (D.COMPANION_BY_KEY[ck] && unlocked.indexOf(ck) < 0) unlocked.push(ck);
        }
      }
      s.companions.unlocked = unlocked;
      var team = [];
      if (Array.isArray(raw.companions.team)) {
        for (var t = 0; t < raw.companions.team.length && team.length < D.TEAM_SIZE; t++) {
          var tk = raw.companions.team[t];
          if (unlocked.indexOf(tk) >= 0 && team.indexOf(tk) < 0) team.push(tk);
        }
      }
      s.companions.team = team;
      unlockCheck(s);
      while (s.companions.team.length > teamSize(s)) s.companions.team.pop();
    }
    /* ===== M3 字段（旧档缺省给初始值） ===== */
    s.books = Math.max(0, Math.floor(Number(raw.books) || 0));
    s.skillLv = clamp(Math.floor(Number(raw.skillLv) || 1), 1, D.SKILL_LV_MAX);
    /* v1.8：旧 dungeons 字段丢弃不折算；试炼次数/最佳/部位新字段清洗 */
    if (raw.challenges && typeof raw.challenges === 'object') {
      D.CHALLENGES.forEach(function (c) {
        var r = raw.challenges[c.key];
        if (!r || typeof r !== 'object') return;
        s.challenges[c.key].n = clamp(Math.floor(Number(r.n) || 0), 0, c.max);
        s.challenges[c.key].ts = Number(r.ts) || now;
      });
    }
    if (raw.chBest && typeof raw.chBest === 'object') {
      D.CHALLENGES.forEach(function (c) {
        var v = raw.chBest[c.key];
        s.chBest[c.key] = (typeof v === 'string' && D.CH_TIER_COLOR[v]) ? v : '';
      });
    }
    s.chSlot = D.SLOT_BY_KEY[raw.chSlot] ? raw.chSlot : 'weapon';
    if (raw.mine && typeof raw.mine === 'object') {
      var rm = raw.mine;
      if (rm.picks !== undefined) s.mine.picks = clamp(Math.floor(Number(rm.picks) || 0), 0, D.MINE.picksMax);
      s.mine.ts = Number(rm.ts) || now;
      s.mine.ore = Math.max(0, Math.floor(Number(rm.ore) || 0));
      s.mine.depth = clamp(Math.floor(Number(rm.depth) || 1), 1, 99999);
      s.mine.digProgress = clamp(Math.floor(Number(rm.digProgress) || 0), 0, D.MINE.digsPerLayer - 1);
      if (rm.tech && typeof rm.tech === 'object') {
        D.MINE_TECH.forEach(function (t) { s.mine.tech[t.key] = clamp(Math.floor(Number(rm.tech[t.key]) || 0), 0, D.TECH_MAX); });
      }
    }
    if (raw.manor && Array.isArray(raw.manor.plots)) {
      for (var pi = 0; pi < D.MANOR_PLOTS; pi++) {
        var rp = raw.manor.plots[pi];
        if (rp && rp.crop && D.CROP_BY_KEY[rp.crop]) s.manor.plots[pi] = { crop: rp.crop, at: Math.max(0, Number(rp.at) || 0) };
      }
    }
    if (raw.ach && typeof raw.ach === 'object') {
      D.ACHIEVEMENTS.forEach(function (a) { if (raw.ach[a.id]) s.ach[a.id] = true; });
    }
    if (raw.life && typeof raw.life === 'object') {
      s.life.harvest = Math.max(0, Math.floor(Number(raw.life.harvest) || 0));
      s.life.digs = Math.max(0, Math.floor(Number(raw.life.digs) || 0));
      s.life.dungeon = Math.max(0, Math.floor(Number(raw.life.dungeon) || 0));
    }
    if (raw.flags && typeof raw.flags === 'object') {
      s.flags.myth = !!raw.flags.myth; s.flags.set6 = !!raw.flags.set6; s.flags.enh20 = !!raw.flags.enh20;
      s.flags.setFire6 = !!raw.flags.setFire6; s.flags.setThorn6 = !!raw.flags.setThorn6;
    }
    /* ===== M4：技能槽 / 背包（旧档缺省自动补齐） ===== */
    if (Array.isArray(raw.skills)) {
      for (var si = 0; si < D.SKILL_SLOT_MAX; si++) s.skills[si] = typeof raw.skills[si] === 'string' ? raw.skills[si] : '';
    }
    autoFillSkills(s);
    if (raw.bag && typeof raw.bag === 'object') {
      if (raw.bag.autoSalvage !== undefined) {
        var av = Number(raw.bag.autoSalvage);
        if (!isNaN(av)) s.bag.autoSalvage = clamp(Math.floor(av), D.AUTO_SALVAGE_MIN, D.AUTO_SALVAGE_MAX);
      }
      if (raw.bag.cap !== undefined) s.bag.cap = clamp(Math.floor(Number(raw.bag.cap) || 0), 0, D.BAG_MAX_CAP);
      if (Array.isArray(raw.bag.items)) {
        var maxItems = D.BAG_SIZE + D.BAG_CAP_STEP * D.BAG_MAX_CAP;
        for (var bi = 0; bi < raw.bag.items.length && s.bag.items.length < maxItems; bi++) {
          var bit = sanitizeBagItem(raw.bag.items[bi]);
          if (bit) s.bag.items.push(bit);
        }
      }
      while (s.bag.items.length > bagCapacity(s)) s.bag.items.pop();
    }
    /* ===== M4.2：符文（旧档缺省；解锁后自动补满空槽） ===== */
    if (Array.isArray(raw.runes)) {
      for (var rni = 0; rni < D.RUNE_SLOTS_UNLOCK.length; rni++) s.runes[rni] = typeof raw.runes[rni] === 'string' ? raw.runes[rni] : '';
    }
    autoFillRunes(s);
    /* ===== v2.1：遗物 / 菇灵精华 / 觉醒天赋 ===== */
    s.essence = Math.max(0, Math.floor(Number(raw.essence) || 0));
    if (raw.talents && typeof raw.talents === 'object') {
      for (var tki = 0; tki < D.TALENTS.length; tki++) {
        if (raw.talents[D.TALENTS[tki].id]) s.talents[D.TALENTS[tki].id] = 1;
      }
    }
    if (Array.isArray(raw.relics)) {
      for (var rli = 0; rli < D.RELIC_SLOTS_UNLOCK.length; rli++) s.relics[rli] = typeof raw.relics[rli] === 'string' ? raw.relics[rli] : '';
    }
    sanitizeRelics(s);
    if (raw.music === false) s.music = false; else s.music = true;
    /* 老档（v<4）跳过新增的第 4 步引导（背包提示） */
    if ((raw.v || 0) < 4 && s.guideStep === 3) s.guideStep = 4;
    /* ===== v1.7：2 倍速 / 套装保护 / 构筑预设 / 装备 uid ===== */
    s.setProtect = raw.setProtect !== false;
    s.fast = raw.fast === true;
    if (Array.isArray(raw.presets)) {
      for (var psi = 0; psi < D.PRESET_SLOTS; psi++) {
        var rps = raw.presets[psi];
        if (!rps || typeof rps !== 'object') { s.presets[psi] = null; continue; }
        var pItems = {}, pj, ph;
        if (rps.items && typeof rps.items === 'object') {
          for (pj = 0; pj < D.SLOTS.length; pj++) {
            ph = D.SLOTS[pj].key;
            var pit = sanitizeItem(rps.items[ph], ph);
            if (pit && pit.uid > 0) pItems[ph] = pit;
          }
        }
        var pSkills = [];
        for (pj = 0; pj < D.SKILL_SLOT_MAX; pj++) pSkills.push(rps.skills && typeof rps.skills[pj] === 'string' ? rps.skills[pj] : '');
        var pRunes = [];
        for (pj = 0; pj < D.RUNE_SLOTS_UNLOCK.length; pj++) pRunes.push(rps.runes && typeof rps.runes[pj] === 'string' ? rps.runes[pj] : '');
        var pTeam = [];
        if (Array.isArray(rps.team)) {
          for (pj = 0; pj < rps.team.length && pTeam.length < D.TEAM_SIZE + 1; pj++) {
            if (D.COMPANION_BY_KEY[rps.team[pj]] && pTeam.indexOf(rps.team[pj]) < 0) pTeam.push(rps.team[pj]);
          }
        }
        s.presets[psi] = { items: pItems, skills: pSkills, runes: pRunes, team: pTeam, at: Math.max(0, Number(rps.at) || 0) };
      }
    }
    s.nextUid = clamp(Math.floor(Number(raw.nextUid) || 1), 1, 1e9);
    ensureUids(s);
    if (!canFast(s)) s.fast = false;
    /* 同伴自定义解锁条件依赖 mine/life 等字段，等全部字段清洗后再校验一次（并按当前可上阵位裁剪） */
    if (s.companions) {
      unlockCheck(s);
      while (s.companions.team.length > teamSize(s)) s.companions.team.pop();
    }
    return s;
  }

  /* 导出 / 导入存档码：GUGU5.<base64(json)>.<校验>；导入同时兼容旧的 GUGU2. / GUGU3. / GUGU4. */
  function b64encode(str) {
    if (typeof Buffer !== 'undefined') return Buffer.from(str, 'utf8').toString('base64');
    return btoa(unescape(encodeURIComponent(str)));
  }
  function b64decode(str) {
    if (typeof Buffer !== 'undefined') return Buffer.from(str, 'base64').toString('utf8');
    return decodeURIComponent(escape(atob(str)));
  }
  function checksum(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul ? Math.imul(h, 16777619) >>> 0 : (h * 16777619) >>> 0; }
    return h.toString(16);
  }
  function encodeSave(save) {
    var b = b64encode(JSON.stringify(save)).replace(/=+$/, '');
    return 'GUGU6.' + b + '.' + checksum(b);
  }
  function decodeSave(code) {
    try {
      var m = /^GUGU(?:2|3|4|5|6)\.([A-Za-z0-9+/]+)\.([0-9a-f]+)$/.exec(String(code || '').trim());
      if (!m || checksum(m[1]) !== m[2]) return null;
      return sanitizeSave(JSON.parse(b64decode(m[1])));
    } catch (e) { return null; }
  }

  /* ================= v2.0：多角色档案（profile v7 / GUGU7.） ================= */
  /* 角色名清洗：去控制字符与首尾空白，最长 D.ROSTER_NAME_MAX 字（按码点截断），空则用 fallback */
  function cleanName(raw, fallback) {
    var s = typeof raw === 'string' ? raw : '';
    s = s.replace(/[\u0000-\u001f\u007f]/g, '').replace(/^\s+|\s+$/g, '');
    if (!s) s = fallback || '冒险者';
    var arr = Array.from ? Array.from(s) : s.split('');
    if (arr.length > D.ROSTER_NAME_MAX) s = arr.slice(0, D.ROSTER_NAME_MAX).join('');
    return s;
  }
  function rosterName(raw, fallback) { return cleanName(raw, fallback); }

  /* 空档案：slot 0 放一名默认新手角色（冒险者1） */
  function newProfile(now) {
    now = now || Date.now();
    var slots = [];
    for (var i = 0; i < D.ROSTER_MAX; i++) slots.push(null);
    var ch = newSave(now);
    ch.name = '冒险者1'; ch.createdAt = now;
    slots[0] = ch;
    return { v: 7, active: 0, guideDone: false, settings: { sound: true, music: true }, slots: slots };
  }

  /* 接受 v7 档案 / v2–v6 单角色旧档（自动包成 slot 0）→ 清洗后的 profile */
  function sanitizeProfile(raw, now) {
    now = now || Date.now();
    if (!raw || typeof raw !== 'object') return newProfile(now);
    /* --- 旧版单角色存档迁移 --- */
    if (!Array.isArray(raw.slots)) {
      if (raw.v === undefined && raw.stage === undefined && raw.level === undefined) return newProfile(now);
      var p0 = newProfile(now);
      var ch0 = sanitizeSave(raw, now);
      if (!(typeof raw.name === 'string' && raw.name.trim())) ch0.name = '冒险者1';
      p0.slots[0] = ch0;
      p0.active = 0;
      p0.settings.sound = raw.sound !== false;
      p0.settings.music = raw.music !== false;
      p0.guideDone = (ch0.guideStep || 0) >= D.GUIDE_STEPS;
      return p0;
    }
    /* --- v7 档案 --- */
    var p = newProfile(now);
    p.slots = [];
    p.guideDone = !!raw.guideDone;
    p.settings.sound = !raw.settings || raw.settings.sound !== false;
    p.settings.music = !raw.settings || raw.settings.music !== false;
    for (var i = 0; i < D.ROSTER_MAX; i++) {
      var rs = raw.slots[i];
      if (rs && typeof rs === 'object') {
        var ch = sanitizeSave(rs, now);
        if (!(typeof rs.name === 'string' && rs.name.trim())) ch.name = '冒险者' + (i + 1);
        p.slots.push(ch);
        if ((ch.guideStep || 0) >= D.GUIDE_STEPS) p.guideDone = true;
      } else {
        p.slots.push(null);
      }
    }
    var any = false, a;
    for (i = 0; i < p.slots.length; i++) if (p.slots[i]) { any = true; break; }
    if (!any) {
      var d = newSave(now); d.name = '冒险者1';
      p.slots[0] = d; p.active = 0;
      return p;
    }
    a = Math.floor(Number(raw.active));
    if (!(a >= 0 && a < D.ROSTER_MAX) || !p.slots[a]) {
      a = 0;
      for (i = 0; i < p.slots.length; i++) if (p.slots[i]) { a = i; break; }
    }
    p.active = a;
    return p;
  }

  /* 账号级导出码 GUGU7.（含全部角色 / active / 设置） */
  function encodeProfile(profile) {
    var b = b64encode(JSON.stringify(profile)).replace(/=+$/, '');
    return 'GUGU7.' + b + '.' + checksum(b);
  }
  /* 解析导出码：GUGU7 → { kind:'profile', profile }；GUGU2–6 → { kind:'legacy', save }；无效 null */
  function decodeProfileCode(code) {
    code = String(code || '').trim();
    try {
      var m7 = /^GUGU7\.([A-Za-z0-9+/]+)\.([0-9a-f]+)$/.exec(code);
      if (m7) {
        if (checksum(m7[1]) !== m7[2]) return null;
        return { kind: 'profile', profile: sanitizeProfile(JSON.parse(b64decode(m7[1]))) };
      }
      var m6 = /^GUGU(?:2|3|4|5|6)\.([A-Za-z0-9+/]+)\.([0-9a-f]+)$/.exec(code);
      if (m6) {
        if (checksum(m6[1]) !== m6[2]) return null;
        return { kind: 'legacy', save: sanitizeSave(JSON.parse(b64decode(m6[1]))) };
      }
      return null;
    } catch (e) { return null; }
  }

  /* 角色卡片摘要（UI 角色列表用） */
  function rosterSummary(profile) {
    var out = [];
    for (var i = 0; i < D.ROSTER_MAX; i++) {
      var ch = profile && profile.slots && profile.slots[i];
      if (!ch) { out.push({ idx: i, empty: true }); continue; }
      var cls = classOf(ch);
      out.push({
        idx: i, empty: false, active: i === profile.active,
        name: ch.name || ('冒险者' + (i + 1)), cls: ch.cls, clsName: cls.name, tier: cls.tier || 0,
        level: ch.level || 1, stage: ch.stage || 1, stageText: stageLabel(ch.stage || 1),
        cleared: ch.cleared || 0, gold: ch.gold || 0,
        avatar: 'avatar_' + (D.CLASSES[ch.cls] ? ch.cls : 'novice')
      });
    }
    return out;
  }

  /* 创建角色：opts = { slot?, name?, start:'novice'|'quick', cls? }；返回 { ok, slot, save, quick } */
  function rosterCreate(profile, opts, now) {
    opts = opts || {}; now = now || Date.now();
    if (!profile || !Array.isArray(profile.slots)) return { ok: false, reason: 'bad' };
    var idx = -1, i;
    if (typeof opts.slot === 'number' && opts.slot >= 0 && opts.slot < D.ROSTER_MAX && !profile.slots[opts.slot]) idx = opts.slot;
    if (idx < 0) for (i = 0; i < D.ROSTER_MAX; i++) if (!profile.slots[i]) { idx = i; break; }
    if (idx < 0) return { ok: false, reason: 'full' };
    var ch = newSave(now);
    ch.createdAt = now;
    var q = D.ROSTER_QUICK;
    var quick = opts.start === 'quick' && q.classes.indexOf(opts.cls) >= 0;
    if (quick) {
      ch.cls = opts.cls;
      ch.level = q.level; ch.exp = 0;
      ch.gold = q.gold;
      ch.oil = Math.min(D.OIL_CAP_MAX, q.oil); ch.oilTs = now;
      ch.books = q.books;
      var rngF = function () { return 0.5; };
      ch.equipped[q.starterSlot] = {
        uid: ch.nextUid++, slot: q.starterSlot, rar: q.starterRar, ilvl: q.starterIlvl, set: q.starterSet,
        affixes: [{ k: 'atk', v: affixValue('atk', q.starterIlvl, rngF) }], lock: 0
      };
      ch.slotEnh[q.starterSlot] = 0;
      autoFillSkills(ch);
      autoFillRunes(ch);
      unlockCheck(ch);
    }
    ch.name = cleanName(opts.name, '冒险者' + (idx + 1));
    if (profile.guideDone) ch.guideStep = D.GUIDE_STEPS;
    profile.slots[idx] = ch;
    return { ok: true, slot: idx, save: ch, quick: quick };
  }

  /* 切换当前角色：只校验并设置 active；返回 { ok, from, slot, save } */
  function rosterSwitch(profile, idx) {
    if (!profile || !Array.isArray(profile.slots)) return { ok: false, reason: 'bad' };
    idx = Math.floor(Number(idx));
    if (!(idx >= 0 && idx < D.ROSTER_MAX) || !profile.slots[idx]) return { ok: false, reason: 'empty' };
    var from = profile.active;
    profile.active = idx;
    return { ok: true, from: from, slot: idx, save: profile.slots[idx] };
  }

  /* 删除角色：任意槽可删；删当前角色则自动切到剩余进度最高者，全都为空时自动建一名 Lv.1 新手 */
  function rosterDelete(profile, idx) {
    if (!profile || !Array.isArray(profile.slots)) return { ok: false, reason: 'bad' };
    idx = Math.floor(Number(idx));
    if (!(idx >= 0 && idx < D.ROSTER_MAX) || !profile.slots[idx]) return { ok: false, reason: 'empty' };
    var wasActive = profile.active === idx, i;
    profile.slots[idx] = null;
    var active = profile.active, switched = false, created = false;
    if (wasActive) {
      var best = -1, bestScore = -1;
      for (i = 0; i < D.ROSTER_MAX; i++) {
        var s = profile.slots[i]; if (!s) continue;
        var sc = (s.stage || 1) * 100000 + (s.level || 1) * 1000 + (s.cleared || 0);
        if (sc > bestScore) { bestScore = sc; best = i; }
      }
      if (best >= 0) { active = best; switched = true; }
      else {
        var r = rosterCreate(profile, { slot: idx, start: 'novice', name: '冒险者' + (idx + 1) }, Date.now());
        active = r.slot; created = true;
      }
    }
    profile.active = active;
    return { ok: true, active: active, switched: switched, created: created, save: profile.slots[active] };
  }

  /* 旧版单角色码（GUGU2–6）导入：覆盖当前槽位（其它角色保留），并沿用旧档的音效/音乐设置 */
  function rosterImportLegacy(profile, save, now) {
    now = now || Date.now();
    if (!profile || !Array.isArray(profile.slots) || !save) return { ok: false, reason: 'bad' };
    var idx = (profile.active >= 0 && profile.active < D.ROSTER_MAX) ? profile.active : 0;
    var ch = sanitizeSave(save, now);
    if (!(typeof save.name === 'string' && save.name.trim()) || ch.name === '冒险者') ch.name = '冒险者' + (idx + 1);
    profile.slots[idx] = ch;
    if (save.sound !== undefined) profile.settings.sound = save.sound !== false;
    if (save.music !== undefined) profile.settings.music = save.music !== false;
    if ((ch.guideStep || 0) >= D.GUIDE_STEPS) profile.guideDone = true;
    return { ok: true, slot: idx, save: ch };
  }

  /* ================= v1.8：试炼次数恢复（替代旧副本） ================= */
  function recoverChallenges(save, now) {
    now = now || Date.now();
    if (!save || !save.challenges) return;
    D.CHALLENGES.forEach(function (c) {
      var r = save.challenges[c.key]; if (!r) return;
      if (r.n >= c.max) { r.ts = now; return; }
      var period = c.recoverSec * 1000;
      var add = Math.floor((now - (r.ts || now)) / period);
      if (add > 0) {
        r.n = Math.min(c.max, r.n + add);
        r.ts = r.n >= c.max ? now : ((r.ts || now) + add * period);
      }
    });
  }
  function challengeNextIn(save, key, now) {
    now = now || Date.now();
    var r = save && save.challenges && save.challenges[key], c = D.CHALLENGE_BY_KEY[key];
    if (!r || !c || r.n >= c.max) return 0;
    return Math.max(0, Math.ceil(((r.ts || now) + c.recoverSec * 1000 - now) / 1000));
  }

  function recoverPicks(save, now) {
    now = now || Date.now();
    var m = save && save.mine; if (!m) return false;
    if (m.picks >= D.MINE.picksMax) { m.ts = now; return false; }
    var period = D.MINE.pickRecoverSec * 1000;
    var add = Math.floor((now - (m.ts || now)) / period);
    if (add > 0) {
      m.picks = Math.min(D.MINE.picksMax, m.picks + add);
      m.ts = m.picks >= D.MINE.picksMax ? now : ((m.ts || now) + add * period);
      return true;
    }
    m.ts = m.ts || now;
    return false;
  }
  function pickNextIn(save, now) {
    now = now || Date.now();
    var m = save.mine;
    if (m.picks >= D.MINE.picksMax) return 0;
    return Math.max(0, Math.ceil(((m.ts || now) + D.MINE.pickRecoverSec * 1000 - now) / 1000));
  }
  function digMine(save, times, rng, now) {
    rng = rng || Math.random; now = now || Date.now();
    var m = save.mine, n = Math.min(Math.floor(times || 0), Math.floor(m.picks));
    var oreMul = computeStats(save).oreMul || 1; /* 同伴矿灵：矿石获取 +20% */
    var res = { digs: 0, ore: 0, crits: 0, depthFrom: m.depth, depthTo: m.depth };
    for (var i = 0; i < n; i++) {
      m.picks -= 1;
      var base = 2 + m.depth * 1.6;
      var crit = rng() < D.MINE.critChance;
      var ore = Math.max(1, Math.round(base * (0.8 + rng() * 0.4) * (crit ? D.MINE.critMul : 1) * oreMul));
      m.ore += ore; res.ore += ore; res.digs++; if (crit) res.crits++;
      if (save.life) save.life.digs++;
      m.digProgress = (m.digProgress || 0) + 1;
      if (m.digProgress >= D.MINE.digsPerLayer) { m.digProgress = 0; m.depth = Math.min(99999, m.depth + 1); }
    }
    if (res.digs > 0) m.ts = now;
    res.depthTo = m.depth;
    return res;
  }
  function techCost(key, lv) {
    var t = D.MINE_TECH_BY_KEY[key]; if (!t) return Infinity;
    return Math.round(t.costBase * Math.pow(t.costGrow, Math.max(0, lv || 0)));
  }
  function buyTech(save, key) {
    var t = D.MINE_TECH_BY_KEY[key]; if (!t) return { ok: false, reason: 'key' };
    var m = save.mine, lv = m.tech[key] || 0;
    if (lv >= D.TECH_MAX) return { ok: false, reason: 'max' };
    var cost = techCost(key, lv);
    if (m.ore < cost) return { ok: false, reason: 'ore', cost: cost };
    m.ore -= cost; m.tech[key] = lv + 1;
    return { ok: true, cost: cost, lv: lv + 1 };
  }

  function plotUnlocked(save, idx) { return (save.cleared || 0) >= (D.MANOR_PLOT_UNLOCK[idx] || 0); }
  function cropEndAt(plot) { return plot && plot.crop ? plot.at + D.CROP_BY_KEY[plot.crop].mins * 60000 : 0; }
  function plotState(save, idx, now) {
    now = now || Date.now();
    if (!plotUnlocked(save, idx)) return 'locked';
    var p = save.manor.plots[idx];
    if (!p || !p.crop) return 'empty';
    return now >= cropEndAt(p) ? 'ripe' : 'growing';
  }
  function plantCrop(save, idx, cropKey, now) {
    now = now || Date.now();
    if (!plotUnlocked(save, idx) || !D.CROP_BY_KEY[cropKey]) return false;
    var p = save.manor.plots[idx];
    if (!p || p.crop) return false;
    p.crop = cropKey; p.at = now; return true;
  }
  function harvestCrop(save, idx, now) {
    now = now || Date.now();
    if (plotState(save, idx, now) !== 'ripe') return null;
    var p = save.manor.plots[idx], crop = D.CROP_BY_KEY[p.crop], stage = save.stage || 1;
    var stM = computeStats(save);
    var hm = stM.harvestMul || 1; /* 同伴园丁菇：收获产出 +25% */
    var out = { crop: crop.key, name: crop.name };
    if (crop.key === 'gold') out.gold = Math.max(1, Math.round(stageClearGold(stage) * 4 * hm));
    else if (crop.key === 'ore') out.ore = Math.max(1, Math.round((10 + stage * 1.2) * (stM.oreMul || 1) * hm));
    else out.books = Math.max(1, Math.round((stage >= 50 ? 2 : 1) * hm));
    p.crop = null; p.at = 0;
    if (save.life) save.life.harvest++;
    return out;
  }
  function skillUpCost(skillLv) {
    var lv = clamp(Math.floor(skillLv || 1), 1, D.SKILL_LV_MAX);
    return Math.round(2 * Math.pow(1.45, lv - 1));
  }
  function upgradeSkill(save) {
    var lv = save.skillLv || 1;
    if (lv >= D.SKILL_LV_MAX) return { ok: false, reason: 'max' };
    var cost = skillUpCost(lv);
    if ((save.books || 0) < cost) return { ok: false, reason: 'books', cost: cost };
    save.books -= cost; save.skillLv = lv + 1;
    return { ok: true, cost: cost, lv: save.skillLv };
  }
  function achStatus(save, a) {
    if (save.ach && save.ach[a.id]) return 'done';
    return a.check(save) ? 'claim' : 'locked';
  }
  function claimAch(save, id) {
    var a = null;
    for (var i = 0; i < D.ACHIEVEMENTS.length; i++) if (D.ACHIEVEMENTS[i].id === id) { a = D.ACHIEVEMENTS[i]; break; }
    if (!a || achStatus(save, a) !== 'claim') return null;
    if (!save.ach) save.ach = {};
    save.ach[id] = true;
    return a.reward;
  }
  function applyReward(save, r) {
    if (!r) return;
    if (r.gold) save.gold += r.gold;
    if (r.books) save.books = (save.books || 0) + r.books;
    if (r.ore) { if (!save.mine) save.mine = { ore: 0, tech: {} }; save.mine.ore = (save.mine.ore || 0) + r.ore; }
  }

  root.GG.L = {
    clamp: clamp, round1: round1, round2: round2, round3: round3,
    rarityWeights: rarityWeights, rollRarity: rollRarity, rarityChanceAtLeast: rarityChanceAtLeast,
    affixValue: affixValue, rollDrop: rollDrop, rollItem: rollItem,
    itemStats: itemStats, statText: statText, statShort: statShort, affixText: affixText,
    computeStats: computeStats, power: power,
    enhanceCost: enhanceCost, lampUpgradeCost: lampUpgradeCost, oilCap: oilCap, salvageValue: salvageValue,
    isBossStage: isBossStage, isChapterBossStage: isChapterBossStage, chapterOf: chapterOf, stageLabel: stageLabel,
    killGold: killGold, stageClearGold: stageClearGold, expKill: expKill, expNeed: expNeed, addExp: addExp,
    offlineRate: offlineRate, offlineGold: offlineGold, enemyFor: enemyFor,
    classOf: classOf, evolveInfo: evolveInfo, evolve: evolve, unlockCheck: unlockCheck, toggleTeam: toggleTeam,
    newSave: newSave, sanitizeSave: sanitizeSave, sanitizeItem: sanitizeItem, sanitizeBagItem: sanitizeBagItem,
    encodeSave: encodeSave, decodeSave: decodeSave,
    cleanName: cleanName, rosterName: rosterName, newProfile: newProfile, sanitizeProfile: sanitizeProfile,
    encodeProfile: encodeProfile, decodeProfileCode: decodeProfileCode, rosterSummary: rosterSummary,
    rosterCreate: rosterCreate, rosterSwitch: rosterSwitch, rosterDelete: rosterDelete, rosterImportLegacy: rosterImportLegacy,
    recoverChallenges: recoverChallenges, challengeNextIn: challengeNextIn,
    stageAffix: stageAffix, challengeDef: challengeDef, challengeRestriction: challengeRestriction,
    challengeEnemy: challengeEnemy, challengeTier: challengeTier, challengeReward: challengeReward, betterTier: betterTier,
    recoverPicks: recoverPicks, pickNextIn: pickNextIn, digMine: digMine, techCost: techCost, buyTech: buyTech,
    plotUnlocked: plotUnlocked, cropEndAt: cropEndAt, plotState: plotState, plantCrop: plantCrop, harvestCrop: harvestCrop,
    skillUpCost: skillUpCost, upgradeSkill: upgradeSkill, achStatus: achStatus, claimAch: claimAch, applyReward: applyReward,
    classSkillPool: classSkillPool, skillSlotCount: skillSlotCount, equippedSkills: equippedSkills, autoFillSkills: autoFillSkills, equipSkill: equipSkill,
    runeSlotCount: runeSlotCount, runeUnlocked: runeUnlocked, unlockedRunes: unlockedRunes, equippedRunes: equippedRunes, autoFillRunes: autoFillRunes, equipRune: equipRune,
    relicSlotCount: relicSlotCount, relicUnlocked: relicUnlocked, unlockedRelics: unlockedRelics, equippedRelics: equippedRelics, sanitizeRelics: sanitizeRelics, equipRelic: equipRelic,
    talentUnlocked: talentUnlocked, talentCount: talentCount, talentState: talentState, buyTalent: buyTalent,
    rollSetId: rollSetId, teamSize: teamSize, bagCapacity: bagCapacity, bagUpgradeInfo: bagUpgradeInfo, upgradeBag: upgradeBag, towerMilestoneReward: towerMilestoneReward,
    bagItems: bagItems, autoSalvageLine: autoSalvageLine, setAutoSalvage: setAutoSalvage, dropAutoSalvaged: dropAutoSalvaged,
    powerWithEquip: powerWithEquip, previewBagItem: previewBagItem, bagTryAdd: bagTryAdd, resolveDrop: resolveDrop,
    equipFromBag: equipFromBag, toggleBagLock: toggleBagLock, toggleEquipLock: toggleEquipLock,
    salvageBag: salvageBag, salvageJunk: salvageJunk, bagRecycleValue: bagRecycleValue,
    statsWithEquip: statsWithEquip, setTiers: setTiers, ensureUids: ensureUids, setSetProtect: setSetProtect,
    canFast: canFast, speedMul: speedMul, toggleFast: toggleFast,
    savePreset: savePreset, clearPreset: clearPreset, presetInfo: presetInfo, applyPreset: applyPreset
  };
})(typeof window !== 'undefined' ? window : globalThis);
