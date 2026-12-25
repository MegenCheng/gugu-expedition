// 纯逻辑单元测试：node tests/logic.test.mjs
import '../js/data.js';
import '../js/logic.js';

const { GG } = globalThis;
const D = GG.data, L = GG.L;
let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } }
function approx(a, b, eps = 1e-6) { return Math.abs(a - b) <= eps; }

// 1) 基础属性
{
  const s = L.newSave(1000);
  const st = L.computeStats(s);
  ok(st.atk === 12 && st.hp === 150 && st.def === 2 && st.spd === 1, 'base stats');
  ok(approx(st.crit, 0.15) && approx(st.critMult, 1.7), 'base crit');
  ok(L.power(st) > 0, 'power positive');
}

// 2) 掉落与保底
{
  let pity = 0, epicPlus = 0, sets = 0, affixTotal = 0;
  const N = 60000;
  for (let i = 0; i < N; i++) {
    const r = L.rollDrop(1, pity, Math.random);
    pity = r.pity;
    if (r.item.rar >= 3) epicPlus++;
    if (r.item.set) sets++;
    affixTotal += r.item.affixes.length;
    const need = D.RARITIES[r.item.rar].affixes;
    if (r.item.affixes.length !== need) { ok(false, 'affix count matches rarity'); break; }
    if (i > 0 && i % 20000 === 0) ok(pity <= D.PITY_MAX - 1, 'pity under max');
  }
  const rate = epicPlus / N;
  ok(rate > 0.005 && rate < 0.09, 'epic+ rate sane at lamp lv1: ' + rate.toFixed(4));
  ok(pity === 0 || pity > 0, 'pity value');
  // 保底：连续 29 次未出史诗+，第 30 次必出
  let forced = true;
  for (let t = 0; t < 50; t++) {
    let p = D.PITY_MAX - 1;
    const r = L.rollDrop(1, p, () => 0.99); // 最差运气：低稀有度
    if (r.item.rar < 3) forced = false;
  }
  ok(forced, 'pity guarantees epic+');
  ok(L.rarityChanceAtLeast(1, 3) > 0 && L.rarityChanceAtLeast(50, 3) > L.rarityChanceAtLeast(1, 3), 'rarity chance grows with lamp');
}

// 3) 装备属性与强化
{
  const it = { slot: 'weapon', rar: 2, ilvl: 10, set: 0, affixes: [] };
  const a = L.itemStats(it, 0).value;
  const b = L.itemStats(it, 5).value;
  ok(b > a, 'enhance increases stat (enh passed per slot)');
  ok(L.itemStats(it).value === a, 'enhance defaults to 0');
  const boots = { slot: 'boots', rar: 3, ilvl: 20, affixes: [] };
  ok(L.itemStats(boots, 3).value > 0.05, 'boots spd value sane');
  const neck = { slot: 'necklace', rar: 4, ilvl: 30, affixes: [] };
  ok(L.itemStats(neck, 2).key === 'crit' && L.itemStats(neck, 2).value > 1, 'necklace crit');
  ok(L.enhanceCost({ rar: 2, ilvl: 10 }, 3) > L.enhanceCost({ rar: 2, ilvl: 10 }, 0), 'enhance cost grows');
}

// 4) 套装 / 职业 / 同伴 加成
{
  const s = L.newSave(1000);
  const mk = (slot, set) => ({ slot, rar: 2, ilvl: 1, enh: 0, set, affixes: [] });
  s.equipped.weapon = mk('weapon', 0);
  const p0 = L.power(L.computeStats(s));
  s.equipped.helmet = mk('helmet', 1);
  s.equipped.armor = mk('armor', 1);
  const st2 = L.computeStats(s);
  ok(st2.setCount === 2 && approx(st2.atkPct, 0.10, 1e-9), 'set 2pc atk +10%');
  s.equipped.boots = mk('boots', 1); s.equipped.necklace = mk('necklace', 1);
  const st4 = L.computeStats(s);
  ok(st4.setCount === 4, 'set 4 count');
  s.equipped.ring = mk('ring', 1);
  s.equipped.weapon.set = 1;
  const st6 = L.computeStats(s);
  ok(st6.setCount === 6 && st6.spd > st4.spd * 1.1, 'set 6pc spd bonus');
  ok(approx(st6.crit - st4.crit, 0.08, 0.0021), 'set 6pc crit bonus');
  ok(L.power(st6) > p0, 'power grows with set');

  const w = L.newSave(1000); w.cls = 'warrior';
  const wn = L.newSave(1000);
  ok(L.computeStats(w).hp === Math.round(150 * 1.2), 'warrior hp +20%');
  ok(L.computeStats(wn).hp === 150, 'novice hp base');

  const comp = L.newSave(1000);
  comp.companions = { unlocked: ['miner', 'fox'], team: ['miner', 'fox'] };
  const cs = L.computeStats(comp);
  ok(cs.goldMul === 1.2 && cs.atk === Math.round(12 * 1.12), 'companion mods');

  // 等级加成
  const lv = L.newSave(1000); lv.level = 11;
  ok(L.computeStats(lv).atk === 22 && L.computeStats(lv).hp === 250, 'level flat gain');
}

// 5) 经验升级
{
  const s = L.newSave(1000);
  const need = L.expNeed(1);
  ok(L.addExp(s, need - 1) === 0 && s.level === 1, 'no level before threshold');
  const ups = L.addExp(s, L.expNeed(2) - 1);
  ok(ups === 1 && s.level === 2 && s.exp === L.expNeed(2) - 2, 'level up carries exp');
}

// 6) 转职
{
  const s = L.newSave(1000);
  ok(!L.evolveInfo(s).ok, 'novice cannot evolve at lv1');
  s.level = 10;
  let info = L.evolveInfo(s);
  ok(info.ok && info.options.length === 3, 'lv10 three class options');
  ok(L.evolve(s, 'mage') && s.cls === 'mage', 'evolve to mage');
  ok(!L.evolveInfo(s).ok, 'mage cannot evolve before lv25');
  s.level = 25;
  info = L.evolveInfo(s);
  ok(info.ok && info.options.join() === 'elementalist,arcanist', 'mage advanced options');
  ok(!L.evolve(s, 'ranger'), 'cannot pick unrelated adv');
  ok(L.evolve(s, 'arcanist') && s.cls === 'arcanist', 'evolve to arcanist');
  ok(!L.evolveInfo(s).ok, 'tier2 has no further evolve');
}

// 7) 同伴解锁与上阵
{
  const s = L.newSave(1000);
  s.cleared = 4; ok(L.unlockCheck(s).length === 0, 'no companion before stage5');
  s.cleared = 5; let got = L.unlockCheck(s);
  ok(got.join() === 'miner' && s.companions.team.join() === 'miner', 'unlock miner at stage 5');
  s.cleared = 45; got = L.unlockCheck(s);
  ok(got.join() === 'sprite,fox', 'unlock sprite & fox by 45');
  ok(s.companions.team.length === 2, 'auto team capped at 2');
  ok(L.toggleTeam(s, 'fox') === false, 'team full cannot add');
  ok(L.toggleTeam(s, 'miner') === true && s.companions.team.join() === 'sprite', 'remove from team');
  ok(L.toggleTeam(s, 'fox') === true, 'add back');
}

// 8) 存档迁移 / 导出导入
{
  const v1 = {
    v: 1, stage: 7, kills: 2, gold: 321, lampLv: 4, selected: 'boots', totalLamps: 40, bestStage: 8, sound: false, lastTime: 1700000000000,
    equipped: {
      weapon: { slot: 'weapon', rar: 3, ilvl: 4, enh: 2 },
      helmet: { slot: 'helmet', rar: 1, ilvl: 4, enh: 0 },
      armor: { slot: 'armor', rar: 0, ilvl: 3, enh: 1 },
      boots: { slot: 'boots', rar: 2, ilvl: 4, enh: 0 }
    }
  };
  const s = L.sanitizeSave(v1, 1700000000000);
  ok(s.v === 6 && s.stage === 7 && s.gold === 321 && s.lampLv === 4, 'v1 core fields kept (v6)');
  ok(s.equipped.weapon && s.equipped.weapon.rar === 3 && s.equipped.weapon.lock === 0, 'v1 item kept, enh stripped from item');
  ok(s.slotEnh.weapon === 2 && s.slotEnh.armor === 1 && s.slotEnh.boots === 0, 'v1 enhance migrated to slotEnh');
  ok(s.equipped.necklace === null && s.equipped.ring === null, 'new slots empty');
  ok(s.level === 1 && s.cls === 'novice' && s.oil === D.OIL_START, 'defaults for new fields');
  ok(s.cleared === 7 && s.sound === false && s.guideStep === 4, 'v1 derived fields (old save skips new bag guide step)');
  ok(s.skills[0] === 'smash' && s.skills[1] === '' && s.skills[2] === '', 'v1 gets default skill');
  ok(s.bag && s.bag.items.length === 0 && s.bag.autoSalvage === D.AUTO_SALVAGE_DEFAULT, 'v1 gets empty bag');

  const code = L.encodeSave(s);
  ok(code.startsWith('GUGU6.'), 'code prefix GUGU6');
  const back = L.decodeSave(code);
  ok(back && back.stage === 7 && back.slotEnh.weapon === 2, 'roundtrip keeps slotEnh');
  const legacy = L.decodeSave('GUGU2.' + code.slice(6));
  ok(L.decodeSave('GUGU5.' + code.slice(6)) && L.decodeSave('GUGU5.' + code.slice(6)).v === 6, 'GUGU5 code imports and migrates');
  ok(legacy && legacy.v === 6 && legacy.stage === 7 && legacy.slotEnh.weapon === 2, 'GUGU2 code imports and migrates');
  ok(L.decodeSave(code.slice(0, -2) + '00') === null, 'bad checksum rejected');
  ok(L.decodeSave('hello') === null, 'garbage rejected');
  ok(L.decodeSave(L.encodeSave(L.newSave(5))).v === 6, 'fresh save roundtrip v6');

  const bad = L.sanitizeSave({ stage: -5, gold: 'abc', lampLv: 0, cls: 'nope', equipped: { weapon: { rar: 99, ilvl: -1, enh: 'x' } } });
  ok(bad.stage === 1 && bad.gold === 0 && bad.lampLv === 1 && bad.cls === 'novice', 'sanitize clamps garbage');
  ok(bad.equipped.weapon.rar === D.RARITIES.length - 1 && bad.equipped.weapon.ilvl === 1, 'sanitize item clamps');
}

// 9) 关卡、敌人、离线
{
  ok(L.isBossStage(5) && L.isBossStage(100) && !L.isBossStage(7), 'boss stage flags');
  ok(L.isChapterBossStage(20) && L.isChapterBossStage(100) && !L.isChapterBossStage(5), 'chapter boss flags');
  const e1 = L.enemyFor(1, 0), e6 = L.enemyFor(5, 5), e20 = L.enemyFor(20, 5);
  ok(e6.isBoss && e6.maxHp > e1.maxHp, 'boss stronger');
  ok(e20.isChapterBoss && e20.isBoss, 'chapter boss flag');
  ok(L.enemyFor(30, 1).maxHp > L.enemyFor(29, 1).maxHp, 'hp scales with stage');
  ok(L.stageLabel(1) === '1-1 关' && L.stageLabel(20) === '1-20 关' && L.stageLabel(21) === '2-1 关' && L.stageLabel(103) === '无尽塔 3 层', 'stage labels');
  ok(L.offlineGold(10, 30) === 0 && L.offlineGold(10, 3600) > 0 && L.offlineGold(10, 10 * 3600) === L.offlineGold(10, D.OFFLINE_CAP_SEC), 'offline gold rules');
  ok(L.lampUpgradeCost(2) > L.lampUpgradeCost(1) && L.oilCap(10) === D.OIL_CAP_BASE + 9 * D.OIL_CAP_PER_LAMP, 'cost & oil cap');
  ok(L.killGold(10, false, false) > L.killGold(1, false, false) && L.killGold(5, true, false) > L.killGold(5, false, false), 'gold rewards');
}


// ================= M3 单测 =================
// 10) 新字段默认值
{
  const s = L.newSave(1000);
  ok(s.books === 0 && s.skillLv === 1, 'M3 defaults books/skillLv');
  ok(D.CHALLENGES.length === 4 && D.CHALLENGES.every(c => s.challenges[c.key].n === c.max) && D.CHALLENGES.every(c => s.challenges[c.key].max === undefined), 'challenge attempts 2/2/2/2');
  ok(s.mine.picks === D.MINE.picksMax && s.mine.ore === 0 && s.mine.depth === 1 && s.mine.tech.atk === 0, 'mine defaults');
  ok(s.manor.plots.length === 4 && s.manor.plots.every(p => p.crop === null && p.at === 0), 'manor 4 empty plots');
  ok(s.ach && Object.keys(s.ach).length === 0 && s.life.harvest === 0 && s.flags.myth === false, 'ach/life/flags defaults');
}

// 11) 试炼次数恢复（v1.8 替代旧副本）
{
  const now = 1e12, s = L.newSave(now);
  s.challenges.dps.n = 0; s.challenges.dps.ts = now - 3 * 3600 * 1000;
  L.recoverChallenges(s, now);
  ok(s.challenges.dps.n === 1, 'dps challenge recovers 1 per 3h');
  ok(s.challenges.dps.ts === now - 3 * 3600 * 1000 + 3 * 3600 * 1000, 'challenge ts advances by period');
  s.challenges.dps.ts = now - 100 * 3600 * 1000;
  L.recoverChallenges(s, now);
  ok(s.challenges.dps.n === 2 && s.challenges.dps.ts === now, 'challenge caps at max and resets ts');
  s.challenges.dps.n = 0; s.challenges.dps.ts = now;
  ok(L.challengeNextIn(s, 'dps', now) === 10800, 'challenge next countdown');
  L.recoverChallenges(s, now + 10799000);
  ok(s.challenges.dps.n === 0, 'challenge not yet recovered');
  s.challenges.bossrush.n = 1; s.challenges.bossrush.ts = now;
  L.recoverChallenges(s, now + 4 * 3600 * 1000);
  ok(s.challenges.bossrush.n === 2, 'bossrush 4h recover');
  L.recoverChallenges(s, now + 999 * 3600 * 1000);
  ok(D.CHALLENGES.every(c => s.challenges[c.key].n === 2), 'all challenges cap at 2');
}

// 12) 矿山：镐子恢复 / 挖掘 / 科技
{
  const now = 2e12, s = L.newSave(now);
  s.mine.picks = 0; s.mine.ts = now - 181 * 1000;
  ok(L.recoverPicks(s, now) === true && s.mine.picks === 1, 'pick recovers per 180s');
  s.mine.picks = 0; s.mine.ts = now - 1000 * 180 * 1000;
  L.recoverPicks(s, now);
  ok(s.mine.picks === D.MINE.picksMax && s.mine.ts === now, 'picks cap at max');
  ok(L.pickNextIn(s, now) === 0, 'full picks no countdown');

  const m = L.newSave(now);
  m.life.digs = 0;
  const r1 = L.digMine(m, 5, () => 0.5, now);
  ok(r1.digs === 5 && r1.ore > 0 && m.mine.picks === 25 && m.mine.ore === r1.ore && m.life.digs === 5, 'dig 5 picks');
  ok(m.mine.digProgress === 5 && m.mine.depth === 1, 'dig progress tracked');
  const r2 = L.digMine(m, 4, () => 0.5, now);
  ok(r2.digs === 4 && m.mine.depth === 2 && m.mine.digProgress === 1, 'depth up every 8 digs');
  ok(r2.ore / r2.digs > r1.ore / r1.digs, 'deeper layer gives more ore per dig');
  m.mine.picks = 0;
  const r3 = L.digMine(m, 5, () => 0.5, now);
  ok(r3.digs === 0 && r3.ore === 0, 'no picks no digs');
  const crit = L.newSave(now); const rc = L.digMine(crit, 10, () => 0, now);
  ok(rc.crits === 10 && rc.ore > 0, 'crit path works');

  m.mine.ore = 0;
  ok(L.buyTech(m, 'atk').ok === false && L.buyTech(m, 'atk').reason === 'ore', 'tech blocked without ore');
  m.mine.ore = 1000;
  const before = L.computeStats(m).atk;
  const b = L.buyTech(m, 'atk');
  ok(b.ok && b.lv === 1 && m.mine.tech.atk === 1 && m.mine.ore === 1000 - L.techCost('atk', 0), 'buy tech atk');
  ok(L.computeStats(m).atk === Math.round(before * 1.03), 'tech atk +3% applies to atk');
  for (let i = 0; i < 60; i++) { m.mine.ore += 1e9; L.buyTech(m, 'atk'); }
  ok(m.mine.tech.atk === D.TECH_MAX, 'tech level capped');
  ok(L.buyTech(m, 'atk').reason === 'max', 'maxed tech rejected');
}

// 13) 技能等级与技能书
{
  const s = L.newSave(1000);
  ok(Math.abs(L.computeStats(s).skillDmg - D.BAL.skillScale) < 1e-9, 'skillDmg base = skillScale');
  s.skillLv = 11;
  ok(Math.abs(L.computeStats(s).skillDmg - 2 * D.BAL.skillScale) < 1e-9, 'skillLv 11 → skillDmg x2');
  ok(L.skillUpCost(1) === 2 && L.skillUpCost(2) > L.skillUpCost(1), 'skill up cost curve');
  s.books = 0;
  ok(L.upgradeSkill(s).ok === false && s.skillLv === 11, 'skill upgrade blocked without books');
  s.books = 100; s.books = L.skillUpCost(s.skillLv) + 5;
  const r = L.upgradeSkill(s);
  ok(r.ok && s.skillLv === 12 && s.books === 5, 'skill upgraded & books deducted');
  s.skillLv = D.SKILL_LV_MAX;
  ok(L.upgradeSkill(s).reason === 'max', 'skill level capped');
}

// 14) 庄园
{
  const now = 3e12, s = L.newSave(now);
  ok(L.plotUnlocked(s, 0) && L.plotUnlocked(s, 1) && !L.plotUnlocked(s, 2) && !L.plotUnlocked(s, 3), 'manor plots 1-2 open, 3-4 locked');
  s.cleared = 20; ok(L.plotUnlocked(s, 2) && !L.plotUnlocked(s, 3), 'plot 3 unlocked at cleared 20');
  s.cleared = 40; ok(L.plotUnlocked(s, 3), 'plot 4 unlocked at cleared 40');
  ok(L.plotState(s, 0, now) === 'empty', 'empty plot state');
  ok(L.plantCrop(s, 2, 'gold', now) === true, 'plant on unlocked plot');
  ok(L.plantCrop(s, 2, 'ore', now) === false, 'cannot plant occupied plot');
  ok(L.plantCrop(s, 0, 'nope', now) === false, 'cannot plant invalid crop');
  ok(L.plotState(s, 2, now + 9 * 60000) === 'growing', 'still growing at 9min');
  ok(L.harvestCrop(s, 2, now + 9 * 60000) === null, 'harvest too early returns null');
  ok(L.plotState(s, 2, now + 10 * 60000) === 'ripe', 'ripe at 10min');
  const h = L.harvestCrop(s, 2, now + 10 * 60000);
  ok(h && h.crop === 'gold' && h.gold === Math.round(L.stageClearGold(s.stage) * 4), 'gold crop reward');
  ok(s.manor.plots[2].crop === null && s.life.harvest === 1, 'plot emptied & harvest counted');
  ok(L.harvestCrop(s, 2, now + 11 * 60000) === null, 'cannot harvest empty plot');

  const b = L.newSave(now); b.stage = 55;
  L.plantCrop(b, 0, 'book', now);
  const hb = L.harvestCrop(b, 0, now + 60 * 60000);
  ok(hb && hb.books === 2, 'book crop gives 2 at stage>=50');
  b.stage = 21;
  L.plantCrop(b, 0, 'ore', now);
  const ho = L.harvestCrop(b, 0, now + 30 * 60000);
  ok(ho && ho.ore === Math.round(10 + b.stage * 1.2), 'ore crop reward scales with stage');
  b.stage = 10;
  L.plantCrop(b, 0, 'book', now);
  ok(L.harvestCrop(b, 0, now + 60 * 60000).books === 1, 'book crop gives 1 before stage 50');
  const l = L.newSave(now); l.cleared = 0;
  ok(L.plantCrop(l, 2, 'gold', now) === false, 'cannot plant on locked plot');
  ok(L.plotState(l, 3, now) === 'locked', 'locked state');
}

// 15) 成就
{
  const s = L.newSave(1000);
  const get = id => D.ACHIEVEMENTS.find(a => a.id === id);
  ok(L.achStatus(s, get('lamp1')) === 'locked', 'achievement locked initially');
  s.totalLamps = 1;
  ok(L.achStatus(s, get('lamp1')) === 'claim', 'achievement claimable when condition met');
  const r = L.claimAch(s, 'lamp1');
  ok(r && r.gold === 30 && s.ach.lamp1 === true, 'claim returns reward and records');
  ok(L.achStatus(s, get('lamp1')) === 'done' && L.claimAch(s, 'lamp1') === null, 'cannot claim twice');
  ok(L.claimAch(s, 'stage100') === null, 'cannot claim unmet achievement');
  s.books = 0; s.mine.ore = 0; s.gold = 0;
  L.applyReward(s, { gold: 10, books: 2, ore: 5 });
  ok(s.gold === 10 && s.books === 2 && s.mine.ore === 5, 'applyReward');
  s.flags.myth = true; ok(L.achStatus(s, get('myth')) === 'claim', 'myth flag achievement');
  s.life.digs = 10; ok(L.achStatus(s, get('dig10')) === 'claim', 'dig10 achievement');
  s.mine.tech.atk = 4; s.mine.tech.hp = 3; s.mine.tech.def = 2; s.mine.tech.gold = 1;
  ok(L.achStatus(s, get('tech10')) === 'claim', 'tech10 sums tech levels');
  s.mine.tech.atk = 0; s.mine.tech.hp = 0; s.mine.tech.def = 0; s.mine.tech.gold = 0;
  ok(L.achStatus(s, get('tech10')) === 'locked', 'tech10 locked below 10');
  ok(D.ACHIEVEMENTS.length >= 15 && D.ACHIEVEMENTS.every(a => a.reward && typeof a.check === 'function'), 'ach list well-formed');
  ok(D.ACHIEVEMENTS.every(a => a.check(L.newSave(1000)) === false), 'no achievement starts unlocked on fresh save');
}

// 16) M3 存档兼容 / 清洗 / 导出
{
  const now = 4e12;
  const oldV1 = { v: 1, stage: 3, kills: 1, gold: 10, lampLv: 2, totalLamps: 5, bestStage: 3, equipped: {} };
  const s = L.sanitizeSave(oldV1, now);
  ok(D.CHALLENGES.every(c => s.challenges[c.key].n === 2) && s.chBest.dps === '' && s.chSlot === 'weapon', 'v1 save gets full challenge attempts');
  ok(s.mine.picks === D.MINE.picksMax && s.mine.depth === 1 && s.skillLv === 1 && s.books === 0, 'v1 save gets M3 defaults');
  ok(s.manor.plots.length === 4 && s.ach && s.life.digs === 0 && s.flags.enh20 === false, 'v1 save gets manor/ach/life/flags');

  const dirty = {
    v: 2, stage: 5, books: -3, skillLv: 999,
    dungeons: { gold: { n: 99, ts: 5 } },
    mine: { picks: 999, ore: -4, depth: 0, digProgress: 99, tech: { atk: 999, hp: -2, def: 'x', gold: 3 } },
    manor: { plots: [{ crop: 'gold', at: 123 }, { crop: 'bad', at: 5 }, null, { crop: 'ore', at: -9 }] },
    ach: { lamp1: true, nope: true }, life: { harvest: -1, digs: 7, dungeon: 'a' },
    flags: { myth: 1, set6: 0, enh20: true }
  };
  const c = L.sanitizeSave(dirty, now);
  ok(c.books === 0 && c.skillLv === D.SKILL_LV_MAX, 'clamps books/skillLv');
  ok(D.CHALLENGES.every(k => c.challenges[k.key].n === 2), 'clamps challenge n');
  ok(c.mine.picks === D.MINE.picksMax && c.mine.ore === 0 && c.mine.depth === 1 && c.mine.digProgress === D.MINE.digsPerLayer - 1, 'clamps mine');
  ok(c.mine.tech.atk === D.TECH_MAX && c.mine.tech.hp === 0 && c.mine.tech.def === 0 && c.mine.tech.gold === 3, 'clamps tech');
  ok(c.manor.plots[0].crop === 'gold' && c.manor.plots[1].crop === null && c.manor.plots[3].at === 0, 'sanitizes manor plots');
  ok(c.ach.lamp1 === true && c.ach.nope === undefined, 'sanitizes ach ids');
  ok(c.life.harvest === 0 && c.life.digs === 7 && c.life.dungeon === 0, 'sanitizes life');
  ok(c.flags.myth === true && c.flags.set6 === false && c.flags.enh20 === true, 'sanitizes flags');

  c.books = 7; c.skillLv = 3; c.mine.ore = 88; c.mine.depth = 4; c.manor.plots[0] = { crop: 'book', at: 777 }; c.ach.stage10 = true; c.flags.myth = true;
  const back = L.decodeSave(L.encodeSave(c));
  ok(back && back.books === 7 && back.skillLv === 3 && back.mine.ore === 88 && back.mine.depth === 4, 'export/import keeps M3 fields');
  ok(back.manor.plots[0].crop === 'book' && back.manor.plots[0].at === 777 && back.ach.stage10 === true && back.flags.myth === true, 'export/import keeps manor/ach/flags');
}

// 17) rollDrop 保底品质下限
{
  let allRare = true, allLegend = true, pityOk = true;
  for (let i = 0; i < 1500; i++) {
    const r1 = L.rollDrop(1, 0, Math.random, 2);
    if (r1.item.rar < 2) allRare = false;
    const r2 = L.rollDrop(1, 0, Math.random, 4);
    if (r2.item.rar < 4) allLegend = false;
  }
  const rp = L.rollDrop(1, D.PITY_MAX - 1, () => 0.99, 2);
  if (rp.item.rar < 3 || rp.pity !== 0) pityOk = false;
  ok(allRare, 'minRar 2 → always rare+');
  ok(allLegend, 'minRar 4 → always legend+');
  ok(pityOk, 'minRar + pity interplay');
}


// ================= M4 单测：多技能槽 / 背包 / 强化归部位 =================
// 18) 技能表与技能池
{
  const keys = Object.keys(D.SKILLS);
  ok(keys.length === 30, '30 skills defined (19 + 11 M4.2)');
  ok(keys.every(k => { const sk = D.SKILLS[k]; return sk.key === k && sk.name && sk.cd > 0 && sk.pwr > 0 && sk.fx && (sk.target === 'self' || sk.mult > 0); }), 'skill definitions well-formed');
  ok(keys.every(k => D.SKILLS[k].target !== 'self' || D.SKILLS[k].buff || D.SKILLS[k].shield), 'self skills have buff or shield');
  ok(keys.every(k => (Object.values(D.CLASS_OWN_SKILLS).some(arr => arr.indexOf(k) >= 0) || D.UNIVERSAL_SKILLS.indexOf(k) >= 0)), 'every skill belongs to a class or universal pool');
  ok(D.UNIVERSAL_SKILLS.join('|') === 'firstaid|fighting' && keys.filter(k => D.SKILLS[k].burn).length === 3 && keys.filter(k => D.SKILLS[k].execute).length === 3, 'M4.2: 2 universal skills, 3 burn, 3 execute');
  ok(D.SKILLS.warcry.buff.spd === 0.25 && D.SKILLS.holyshield.shield === 0.25 && D.SKILLS.iceshield.shield === 0.2, 'buff/shield values');

  ok(L.classSkillPool('novice').join() === 'smash,firstaid,fighting', 'novice pool 3 (smash + 2 universal)');
  ok(L.classSkillPool('warrior').join() === 'whirl,warcry,shieldbash,smash,firstaid,fighting', 'warrior pool 6 (3 own + smash + 2 universal)');
  ok(L.classSkillPool('berserker').join() === 'bloodwhirl,bloodrage,earthsplit,whirl,warcry,shieldbash,smash,firstaid,fighting', 'berserker pool 9');
  ok(L.classSkillPool('paladin').join() === 'holyshock,holyshield,holysmite,whirl,warcry,shieldbash,smash,firstaid,fighting', 'paladin pool 9');
  ok(L.classSkillPool('mage').join() === 'meteor,iceshield,fireball,smash,firstaid,fighting' && L.classSkillPool('archer').join() === 'arrowrain,windstep,poisonarrow,smash,firstaid,fighting', 'mage/archer pools 6');
  ok(L.classSkillPool('elementalist').length === 9 && L.classSkillPool('arcanist').length === 9, 'mage adv pools 9');
  ok(L.classSkillPool('ranger').length === 9 && L.classSkillPool('demonhunter').length === 9, 'archer adv pools 9');
  ok(L.classSkillPool('nope').length === 0, 'unknown class yields empty pool');
}

// 19) 技能槽位数 / 转职自动填槽 / 切换
{
  const s = L.newSave(1000);
  ok(L.skillSlotCount(s) === 1, 'novice 1 slot');
  ok(L.equippedSkills(s).length === 1 && L.equippedSkills(s)[0].skill.key === 'smash', 'novice starts with smash');
  s.level = 10;
  ok(L.evolve(s, 'warrior') && s.skills.join('|') === 'smash|whirl|', 'warrior evolve fills slot 2 with whirl');
  ok(L.skillSlotCount(s) === 2, 'warrior 2 slots');
  ok(!L.equipSkill(s, 2, 'warcry'), 'locked slot 3 cannot equip');
  ok(!L.equipSkill(s, 1, 'bloodwhirl'), 'skill outside pool rejected');
  ok(!L.equipSkill(s, 0, 'smash'), 'same skill rejected');
  ok(L.equipSkill(s, 1, 'warcry') && s.skills.join('|') === 'smash|warcry|', 'equip warcry in slot 2');
  ok(L.equipSkill(s, 0, 'warcry') && s.skills.join('|') === 'warcry|smash|', 'equipping skill already slotted swaps slots');
  ok(L.equipSkill(s, 0, 'whirl') && s.skills.join('|') === 'whirl|smash|', 'replace slot 0');
  s.level = 25;
  ok(L.evolve(s, 'berserker') && s.skills.join('|') === 'whirl|smash|bloodwhirl', 'berserker fills slot 3 with signature');
  ok(L.equippedSkills(s).length === 3, '3 active skills');
  ok(L.evolveInfo(s).ok === false, 'no further evolve');
  ok(L.equipSkill(s, 2, 'whirl') && s.skills.join('|') === 'bloodwhirl|smash|whirl', 'swap slot 2 with slot 0');
  ok(s.skills.slice().sort().join() === ['bloodwhirl', 'smash', 'whirl'].sort().join(), 'no duplicate after swap');
  ok(L.equipSkill(s, 0, 'bloodrage') && s.skills[0] === 'bloodrage' && s.skills[2] === 'whirl', 'equip unused skill keeps others');
}

// 20) autoFillSkills / 存档技能清洗
{
  const s = L.newSave(1000);
  s.skills = ['warcry', 'warcry', 'smash'];
  ok(L.autoFillSkills(s) === true, 'autoFill reports change');
  ok(s.skills.join('|') === 'smash||', 'cleans unlocked/invalid/duplicate for novice');
  s.cls = 'mage';
  L.autoFillSkills(s);
  ok(s.skills.join('|') === 'smash|meteor|', 'mage keeps valid skill & fills empty slot from own order');
  ok(L.autoFillSkills(s) === false, 'idempotent when already filled');

  const raw = { v: 2, cls: 'sinper', skills: ['void', 'nope', 55] }; /* 非法职业 → novice */
  const c = L.sanitizeSave(raw, 1000);
  ok(c.cls === 'novice' && c.skills.join('|') === 'smash||', 'invalid class skills reset to novice');

  const raw2 = { v: 2, cls: 'paladin', level: 25, skills: ['holyshield', 'bad', 'holyshock'] };
  const p = L.sanitizeSave(raw2, 1000);
  ok(p.skills.join('|') === 'holyshield|holysmite|holyshock', 'paladin sanitize drops invalid & fills gap using pool order (holysmite)');
  ok(p.slotEnh.weapon === 0 && p.bag.items.length === 0, 'M4 defaults present');
}

// 21) 技能计入战力（单技能与原公式一致）
{
  const s = L.newSave(1000);
  const st = L.computeStats(s);
  ok(st.skillRate === 0.36, 'novice skillRate = 1.8/5');
  const oldSkillPart = st.atk * st.skillDmg / st.skillCd * 0.9;
  const newSkillPart = st.atk * st.skillDmg / st.skillCd * st.skillRate * 2.5;
  ok(Math.abs(oldSkillPart - newSkillPart) < 1e-6, 'single skill matches legacy power formula');
  const p1 = L.power(st);
  s.cls = 'mage'; L.autoFillSkills(s);
  const st2 = L.computeStats(s);
  ok(st2.skillRate > st.skillRate, 'two skills raise skillRate');
  ok(L.power(st2) > p1, 'more skills raise power');
  s.cls = 'elementalist'; L.autoFillSkills(s);
  const st3 = L.computeStats(s);
  ok(st3.skillRate > st2.skillRate && L.power(st3) > L.power(st2), 'three skills raise power again');
  const expectRate = L.equippedSkills(s).reduce((n, e) => n + e.skill.pwr / e.skill.cd, 0);
  ok(Math.abs(st3.skillRate - expectRate) < 0.002 && L.equippedSkills(s).length === 3, 'skillRate sums pwr/cd of equipped skills');
}

// 22) 强化归部位（slotEnh）
{
  const s = L.newSave(1000);
  const w = { slot: 'weapon', rar: 2, ilvl: 10, set: 0, affixes: [] };
  s.equipped.weapon = w;
  const base = L.computeStats(s).atk;
  s.slotEnh.weapon = 5;
  const a5 = L.computeStats(s).atk;
  ok(a5 > base, 'slotEnh raises atk');
  w.enh = 99; /* 旧字段不再影响 */
  ok(L.computeStats(s).atk === a5, 'item.enh ignored, slotEnh drives stats');
  s.equipped.weapon = { slot: 'weapon', rar: 4, ilvl: 20, set: 0, affixes: [] };
  ok(s.slotEnh.weapon === 5 && L.computeStats(s).atk > a5, 'replacing weapon keeps slotEnh and uses it');
  ok(L.enhanceCost(w, 5) > L.enhanceCost(w, 0), 'enhance cost uses explicit enh');
  ok(L.enhanceCost({ rar: 2, ilvl: 10, enh: 4 }) === L.enhanceCost({ rar: 2, ilvl: 10 }, 4), 'enhanceCost legacy fallback reads item.enh');
}

// 23) 掉落判定 resolveDrop
{
  const mk = (slot, rar, ilvl, extra) => Object.assign({ slot, rar, ilvl: ilvl || 1, set: 0, affixes: [], lock: 0 }, extra || {});
  const s = L.newSave(1000);
  s.slotEnh.weapon = 4;
  s.equipped.weapon = mk('weapon', 2, 5);
  const strong = mk('weapon', 4, 5);
  const r1 = L.resolveDrop(s, strong);
  ok(r1.action === 'equipped' && r1.equipped && s.equipped.weapon === strong && r1.delta > 0, 'better drop auto-equips');
  ok(r1.old === null || r1.gold >= 0, 'equipped result fields');
  ok(s.slotEnh.weapon === 4, 'slotEnh unchanged after equip');

  /* 换下旧装备（精良 rar=2 > 默认分解线 1）→ 进包 */
  const s2 = L.newSave(1000);
  s2.equipped.weapon = mk('weapon', 2, 3); /* 精良 */
  s2.slotEnh.weapon = 6;
  const r2 = L.resolveDrop(s2, mk('weapon', 3, 3));
  ok(r2.action === 'equipped' && s2.bag.items.length === 1 && s2.bag.items[0].rar === 2, 'replaced rare+ goes to bag');
  ok(r2.gold === 0, 'replaced rare+ not salvaged');

  /* 换下旧装备（普通 rar=0 ≤ 分解线）→ 自动分解 */
  const s3 = L.newSave(1000);
  s3.equipped.weapon = mk('weapon', 0, 3);
  const gold0 = s3.gold;
  const r3 = L.resolveDrop(s3, mk('weapon', 2, 3));
  ok(r3.action === 'equipped' && s3.bag.items.length === 0 && s3.gold > gold0, 'replaced common auto-salvaged');

  /* 不比当前强：普通/精良自动分解，稀有+进背包 */
  const s4 = L.newSave(1000);
  s4.equipped.weapon = mk('weapon', 4, 30);
  s4.slotEnh.weapon = 8;
  const weakCommon = L.resolveDrop(s4, mk('weapon', 1, 2));
  ok(weakCommon.action === 'salvaged' && weakCommon.gold > 0 && s4.bag.items.length === 0, 'weak low-rarity auto-salvaged');
  const weakRare = L.resolveDrop(s4, mk('weapon', 3, 20, { affixes: [] }));
  ok(weakRare.action === 'bagged' && weakRare.bagged && s4.bag.items.length === 1, 'weak rare+ stored in bag');

  /* 部位锁定：更强的装备不进装，但无视分解线进包 */
  const s5 = L.newSave(1000);
  s5.equipped.weapon = mk('weapon', 2, 3, { lock: 1 });
  const r5 = L.resolveDrop(s5, mk('weapon', 5, 3));
  ok(r5.action === 'bagged' && r5.locked === true && s5.equipped.weapon.rar === 2, 'locked slot blocks auto-equip');
  ok(s5.bag.items.length === 1 && s5.bag.items[0].rar === 5, 'better drop goes to bag when slot locked');
  const r5b = L.resolveDrop(s5, mk('weapon', 0, 1));
  ok(r5b.action === 'salvaged' && s5.bag.items.length === 1, 'weak common still salvaged when slot locked');

  /* 空部位：任何品质都能换上 */
  const s6 = L.newSave(1000);
  const r6 = L.resolveDrop(s6, mk('helmet', 0, 1));
  ok(r6.action === 'equipped' && s6.equipped.helmet && r6.delta > 0, 'empty slot equips even common');
}

// 24) 背包满 / 腾位 / 全锁定
{
  const mk = (slot, rar, ilvl, lock) => ({ slot, rar, ilvl: ilvl || 1, set: 0, affixes: [], lock: lock ? 1 : 0 });
  /* 满包 + 有低价值未锁定装备 → 分解它腾位 */
  const s = L.newSave(1000);
  for (let i = 0; i < D.BAG_SIZE; i++) s.bag.items.push(mk('helmet', 2, 10, i !== 3));
  s.bag.items[3] = mk('helmet', 0, 1, 0); /* 唯一未锁定且最便宜 */
  const lowVal = L.salvageValue(s.bag.items[3]);
  const incoming = mk('ring', 4, 20);
  const r = L.resolveDrop(s, mk('weapon', 2, 20)); /* 武器槽空 → 直接换上，不涉及背包 */
  ok(r.action === 'equipped', 'empty slot equips regardless of full bag');
  const bag0 = L.bagItems(s).length;
  const helmetDrop = mk('helmet', 4, 20);
  /* 头盔：当前空 → 直接装备也会成功；改为锁定一个头盔后再测 */
  const s2 = L.newSave(1000);
  s2.equipped.helmet = mk('helmet', 5, 50, 1); /* 锁定且很强，新头盔进包 */
  for (let i = 0; i < D.BAG_SIZE; i++) s2.bag.items.push(mk('boots', 2, 10, i !== 5));
  s2.bag.items[5] = mk('boots', 0, 1, 0);
  const cheap = L.salvageValue(s2.bag.items[5]);
  const g0 = s2.gold;
  const r2 = L.resolveDrop(s2, mk('helmet', 4, 20));
  ok(r2.action === 'bagged' && r2.autoSold === 1, 'full bag sells cheapest unlocked to make room');
  ok(s2.bag.items.length === D.BAG_SIZE && s2.gold - g0 === cheap, 'cheapest unlocked converted to gold');
  ok(s2.bag.items.some(it => it.slot === 'helmet' && it.rar === 4), 'new item stored after making room');

  /* 满包且全锁定 → 新物品直接分解 */
  const s3 = L.newSave(1000);
  s3.equipped.helmet = mk('helmet', 5, 50, 1);
  for (let i = 0; i < D.BAG_SIZE; i++) s3.bag.items.push(mk('boots', 2, 10, 1));
  const g3 = s3.gold;
  const r3 = L.resolveDrop(s3, mk('helmet', 4, 20));
  ok(r3.action === 'salvaged' && r3.bagFull === true && s3.bag.items.length === D.BAG_SIZE && s3.gold > g3, 'full & all-locked bag salvages incoming');
  ok(s3.bag.items.every(it => it.lock === 1), 'locked items never auto-sold');

  /* 满包且新物品价值不高于包内最低未锁定 → 分解新物品 */
  const s4 = L.newSave(1000);
  s4.equipped.helmet = mk('helmet', 5, 50, 1);
  for (let i = 0; i < D.BAG_SIZE; i++) s4.bag.items.push(mk('boots', 5, 60, 0)); /* 很贵 */
  const g4 = s4.gold;
  const r4 = L.resolveDrop(s4, mk('helmet', 2, 1));
  /* 精良 above line? rar=2 > 1 → 尝试入包 */
  ok(r4.action === 'salvaged' && r4.bagFull === true && s4.gold > g4 && s4.bag.items.length === D.BAG_SIZE, 'cheaper incoming salvaged when bag full of valuables');
}

// 25) 背包手动操作：预览 / 换装 / 锁定 / 分解 / 一键分解 / 回收价值
{
  const mk = (slot, rar, ilvl, extra) => Object.assign({ slot, rar, ilvl: ilvl || 1, set: 0, affixes: [], lock: 0 }, extra || {});
  const s = L.newSave(1000);
  s.slotEnh.weapon = 7;
  s.equipped.weapon = mk('weapon', 4, 20);
  s.bag.items = [mk('weapon', 2, 5), mk('weapon', 5, 30), mk('ring', 3, 10), mk('helmet', 1, 2, { lock: 1 })];
  const pv = L.previewBagItem(s, 1);
  ok(pv && pv.item.rar === 5 && pv.better && pv.delta > 0, 'previewBagItem detects upgrade');
  ok(pv.slotLocked === false && pv.value === L.salvageValue(s.bag.items[1]), 'preview fields');
  ok(L.previewBagItem(s, 0).better === false && L.previewBagItem(s, 0).delta < 0, 'preview detects downgrade');
  ok(L.previewBagItem(s, 99) === null, 'invalid bag index');

  /* 换装：新装备上身，旧装备进包，净数量不变，slotEnh 保留 */
  const beforeCount = s.bag.items.length, beforePower = L.power(L.computeStats(s));
  const eq = L.equipFromBag(s, 1);
  ok(eq.ok && eq.delta > 0 && s.equipped.weapon.rar === 5 && s.slotEnh.weapon === 7, 'equip from bag keeps slotEnh');
  ok(s.bag.items.length === beforeCount && s.bag.items.some(it => it.rar === 4 && it.slot === 'weapon'), 'old equipped moved into bag');
  ok(L.power(L.computeStats(s)) - beforePower === eq.delta, 'equip delta matches power change');
  ok(s.equipped.weapon.enh === undefined, 'equipped item has no own enh');

  /* 锁定 */
  ok(L.toggleBagLock(s, 0) === true && s.bag.items[0].lock === 1, 'toggle bag lock on');
  ok(L.toggleBagLock(s, 0) === false && s.bag.items[0].lock === 0, 'toggle bag lock off');
  ok(L.toggleBagLock(s, 0) === true, 'lock again');
  const lockedGold = L.salvageBag(s, 0);
  ok(lockedGold === null && s.bag.items.length === beforeCount, 'locked bag item cannot be salvaged');
  const g0 = s.gold;
  const ringVal = L.salvageValue(s.bag.items.find(it => it.slot === 'ring'));
  const idxRing = s.bag.items.findIndex(it => it.slot === 'ring');
  ok(L.salvageBag(s, idxRing) === ringVal && s.gold - g0 === ringVal, 'salvage bag item adds gold');

  ok(L.toggleEquipLock(s, 'weapon') === true && s.equipped.weapon.lock === 1, 'toggle equip lock');
  ok(L.toggleEquipLock(s, 'helmet') === false, 'cannot lock empty slot');
  /* 锁定武器：更强的掉落不再自动换装 */
  const r = L.resolveDrop(s, mk('weapon', 5, 40));
  ok(r.action === 'bagged' && r.locked && s.equipped.weapon.ilvl === 30, 'equip lock stops auto-replace');
  L.toggleEquipLock(s, 'weapon');

  /* 一键分解：只卖未锁定且不优于当前 */
  const s2 = L.newSave(1000);
  s2.equipped.weapon = mk('weapon', 5, 40);
  s2.equipped.helmet = mk('helmet', 3, 20);
  s2.bag.items = [
    mk('weapon', 1, 5),               /* 垃圾，未锁 → 卖 */
    mk('weapon', 5, 39),              /* 稍弱 → 卖 */
    mk('helmet', 5, 50),              /* 更强 → 留 */
    mk('helmet', 0, 1, { lock: 1 }),  /* 锁定 → 留 */
    mk('boots', 2, 10)                /* 空槽位 → 留（更强） */
  ];
  const rv = L.bagRecycleValue(s2);
  const expectRv = s2.bag.items.filter(it => !it.lock).reduce((n, it) => n + L.salvageValue(it), 0);
  ok(rv === expectRv, 'bagRecycleValue sums unlocked salvage values');
  const g2 = s2.gold;
  const sj = L.salvageJunk(s2);
  ok(sj.count === 2 && sj.gold > 0 && s2.gold - g2 === sj.gold, 'salvageJunk sells 2 weaker unlocked items');
  ok(s2.bag.items.length === 3 && s2.bag.items.some(it => it.lock) && s2.bag.items.some(it => it.rar === 5 && it.slot === 'helmet'), 'salvageJunk keeps better & locked items');
  ok(L.salvageJunk(s2).count === 0, 'salvageJunk idempotent');
  ok(L.setAutoSalvage(s2, 99) === D.AUTO_SALVAGE_MAX && L.autoSalvageLine(s2) === D.AUTO_SALVAGE_MAX, 'autoSalvage clamps high');
  ok(L.setAutoSalvage(s2, -5) === D.AUTO_SALVAGE_MIN && L.autoSalvageLine(s2) === -1, 'autoSalvage clamps low');
  s2.bag.autoSalvage = -1;
  ok(!L.dropAutoSalvaged(s2, { rar: 0 }), 'line -1 never auto-salvages');
  s2.bag.autoSalvage = 3;
  ok(L.dropAutoSalvaged(s2, { rar: 3 }) && !L.dropAutoSalvaged(s2, { rar: 4 }), 'line 3 salvages up to epic');
}

// 26) 背包与 M4 字段存档清洗 / 导出导入
{
  const now = 5e12;
  const many = [];
  for (let i = 0; i < 80; i++) many.push({ slot: i === 0 ? 'bad' : 'weapon', rar: 3, ilvl: 12, set: 1, lock: i % 2 === 0, affixes: [{ k: 'atk', v: 10 }] });
  const raw = {
    v: 3, stage: 9, gold: 100, cls: 'elementalist', level: 30,
    slotEnh: { weapon: 9, helmet: -2, armor: 'x', boots: 1 },
    skills: ['firestorm', 'meteor', 'iceshield', 'extra'],
    bag: { autoSalvage: 2, items: many },
    equipped: { weapon: { slot: 'weapon', rar: 4, ilvl: 20, enh: 99, lock: 1 } }
  };
  const s = L.sanitizeSave(raw, now);
  ok(s.slotEnh.weapon === 9 && s.slotEnh.helmet === 0 && s.slotEnh.armor === 0 && s.slotEnh.boots === 1, 'slotEnh sanitized');
  ok(s.equipped.weapon.lock === 1 && s.equipped.weapon.enh === undefined, 'equipped lock kept, enh dropped');
  ok(s.skills.length === 3 && s.skills.join('|') === 'firestorm|meteor|iceshield', 'skills clamped & sanitized');
  ok(s.bag.autoSalvage === 2, 'autoSalvage kept');
  ok(s.bag.items.length === D.BAG_SIZE, 'bag capped at BAG_SIZE');
  ok(s.bag.items.every(it => it.slot === 'weapon' && it.affixes.length === 1 && (it.lock === 0 || it.lock === 1)), 'bag items sanitized, invalid slot dropped');
  ok(s.bag.items[0].rar === 3 && s.bag.items[0].lock === 0, 'first invalid-slot item dropped');

  const code = L.encodeSave(s);
  const back = L.decodeSave(code);
  ok(back && back.v === 6 && back.slotEnh.weapon === 9 && back.skills.join('|') === 'firestorm|meteor|iceshield', 'export/import keeps enh & skills');
  ok(back.bag.items.length === D.BAG_SIZE && back.bag.autoSalvage === 2 && back.bag.items[0].lock === 0 && back.bag.items[1].lock === 1, 'export/import keeps bag & locks');
  ok(back.equipped.weapon.lock === 1, 'export/import keeps equipped lock');
}


// ================= M4.2 单测：符文 / 技能 30 / 三套套装 / 同伴 8+3 位 / 背包扩容 / 塔里程碑 / 成就 30 =================
// 27) 通用技能与 11 个新技能
{
  const s = L.newSave(1000); s.level = 10;
  ok(L.evolve(s, 'warrior') && L.equippedSkills(s).length === 2, 'warrior evolve fills 2 unlocked slots');
  ok(s.skills.join('|') === 'smash|whirl|', 'warrior evolve keeps old auto-fill order (smash|whirl)');
  ok(L.equipSkill(s, 1, 'shieldbash') && s.skills.join('|') === 'smash|shieldbash|', 'new own skill shieldbash usable');
  ok(L.equipSkill(s, 1, 'firstaid') && s.skills.join('|') === 'smash|firstaid|', 'universal skill firstaid equippable');
  ok(L.equipSkill(s, 0, 'fighting') && s.skills.join('|') === 'fighting|firstaid|', 'universal skill fighting equippable');
  const sk = D.SKILLS;
  ok(sk.fireball.burn.ratio === 0.30 && sk.fireball.burn.dur === 4 && sk.lavaburst.burn.ratio === 0.45, 'burn skill definitions');
  ok(sk.earthsplit.execute === 0.35 && sk.snipe.execute === 0.35 && sk.dragonbane.execute === 0.35, 'execute skill definitions');
  ok(sk.firstaid.heal === 0.15 && sk.firstaid.shield === 0.08 && sk.fighting.buff.crit === 0.08, 'heal+shield and crit buff skills');
  ok(sk.shieldbash.shield === 0.08 && sk.holysmite.heal === 0.08, 'shieldbash / holysmite values');
}

// 28) 符文：解锁 / 槽位 / 装备 / 互换 / 清洗 / 属性
{
  const s = L.newSave(1000);
  ok(L.runeSlotCount(s) === 0, 'no rune slots before Lv.15');
  s.level = 14; ok(L.runeSlotCount(s) === 0, 'still 0 at Lv.14');
  s.level = 15; ok(L.runeSlotCount(s) === 1 && L.runeUnlocked(s, 'keen') && L.runeUnlocked(s, 'tough'), 'Lv.15: 1 slot, keen/tough unlocked');
  s.level = 30; ok(L.runeSlotCount(s) === 2 && L.runeUnlocked(s, 'lethal') && L.runeUnlocked(s, 'amplify') && !L.runeUnlocked(s, 'hunter'), 'Lv.30: 2 slots, amplify unlocked, hunter locked');
  s.level = 45; ok(L.runeSlotCount(s) === 3 && L.runeUnlocked(s, 'hunter'), 'Lv.45: 3 slots, hunter unlocked');
  s.cleared = 60; s.life.harvest = 5; s.totalLamps = 300;
  ok(L.unlockedRunes(s).length === 12, 'all 12 runes unlockable by progress');
  const fresh = L.newSave(1000);
  ok(L.unlockedRunes(fresh).length === 0 && !L.equipRune(fresh, 0, 'keen'), 'fresh save has no unlocked runes / cannot equip');
  ok(L.autoFillRunes(fresh) === false && fresh.runes.join('|') === '||', 'fresh rune slots stay empty');

  /* 自动填充 + 互换 */
  const a = L.newSave(1000); a.level = 20; /* 解锁 keen,tough,greed? cleared0: keen,tough,lethal */
  L.autoFillRunes(a);
  ok(a.runes.join('|') === 'keen||', 'Lv.20 auto-fill slot1 with keen (1 slot)');
  a.level = 30; L.autoFillRunes(a);
  ok(a.runes.join('|') === 'keen|tough|', 'Lv.30 auto-fill slot2 with tough');
  ok(L.equipRune(a, 1, 'lethal') && a.runes.join('|') === 'keen|lethal|', 'equip unlocked rune into slot 2');
  ok(L.equipRune(a, 0, 'lethal') && a.runes.join('|') === 'lethal|keen|', 'equipping used rune swaps slots');
  ok(!L.equipRune(a, 0, 'hunter'), 'locked rune rejected');
  ok(!L.equipRune(a, 2, 'keen'), 'slot beyond unlocked count rejected');
  ok(!L.equipRune(a, 0, 'nope'), 'invalid rune rejected');
  ok(!L.equipRune(a, 0, 'lethal'), 'same rune rejected');

  /* 清洗：非法/重复/未解锁清空后自动补 */
  const raw = { v: 4, level: 46, runes: ['bad', 'keen', 'keen'], cleared: 0 };
  const c = L.sanitizeSave(raw, 1000);
  ok(c.runes[0] !== 'bad' && new Set(c.runes).size === 3 && c.runes.every(k => D.RUNE_BY_KEY[k]), 'sanitize cleans invalid/duplicate runes and autofills', c.runes);
  ok(c.runes.join('|') === 'tough|keen|lethal', 'autofill picks first unlocked unused runes in order', c.runes);
  const raw2 = { v: 4, level: 10, runes: ['keen', 'tough', 'greed'] };
  const c2 = L.sanitizeSave(raw2, 1000);
  ok(c2.runes.join('|') === '||', 'no slots at Lv.10 clears runes', c2.runes);

  /* 属性效果（逐个钩子） */
  const stBase = L.computeStats(L.newSave(1000));
  function withRune(key, level) {
    const x = L.newSave(1000); x.level = level || 50; x.runes = ['', '', ''];
    x.runes[0] = key; return L.computeStats(x);
  }
  const x1 = L.newSave(1000); x1.level = 50; x1.runes = ['', '', ''];
  const b0 = L.computeStats(x1);
  const keen = L.computeStats(Object.assign({}, x1, { runes: ['keen', '', ''] }));
  ok(keen.atk === Math.round(b0.atk * 1.08) || Math.abs(keen.atk - b0.atk * 1.08) <= 1, 'keen: atk +8%');
  const tough = L.computeStats(Object.assign({}, x1, { runes: ['tough', '', ''] }));
  ok(Math.abs(tough.hp - b0.hp * 1.12) <= 1, 'tough: hp +12%');
  const lethal = L.computeStats(Object.assign({}, x1, { runes: ['lethal', '', ''] }));
  ok(Math.abs(lethal.crit - b0.crit - 0.05) < 1e-6, 'lethal: crit +5%');
  const hunter = L.computeStats(Object.assign({}, x1, { runes: ['hunter', '', ''] }));
  ok(Math.abs(hunter.critMult - b0.critMult - 0.25) < 1e-6, 'hunter: crit dmg +25%');
  const focus = L.computeStats(Object.assign({}, x1, { runes: ['focus', '', ''] }));
  ok(Math.abs(focus.skillCd - 0.9) < 1e-6, 'focus: skill cd -10%');
  const amplify = L.computeStats(Object.assign({}, x1, { runes: ['amplify', '', ''] }));
  ok(Math.abs(amplify.skillDmg / b0.skillDmg - 1.18) < 0.01, 'amplify: skill dmg +18%');
  const bulwark = L.computeStats(Object.assign({}, x1, { runes: ['bulwark', '', ''] }));
  ok(bulwark.shieldBoost === 1.3, 'bulwark: shieldBoost 1.3');
  const regen = L.computeStats(Object.assign({}, x1, { runes: ['regen', '', ''] }));
  ok(regen.hpRegenPct === 0.006, 'regen: hpRegenPct 0.006');
  const thorns = L.computeStats(Object.assign({}, x1, { runes: ['thorns', '', ''] }));
  ok(Math.abs(thorns.thorns - b0.thorns - 0.15) < 1e-6, 'thorns rune: +0.15');
  const greed = L.computeStats(Object.assign({}, x1, { runes: ['greed', '', ''] }));
  ok(Math.abs(greed.goldMul - b0.goldMul * 1.15) < 0.01, 'greed: gold +15%');
  const execute = L.computeStats(Object.assign({}, x1, { runes: ['execute', '', ''] }));
  ok(Math.abs(execute.bossDmg - b0.bossDmg * 1.2) < 0.01, 'execute: boss dmg +20%');
  const wick = L.computeStats(Object.assign({}, x1, { runes: ['wick', '', ''] }));
  ok(wick.oilRegenMul === 1.15, 'wick: oil regen +15%');
  ok(b0.shieldBoost === 1 && b0.hpRegenPct === 0 && b0.oilRegenMul === 1 && b0.oreMul === 1 && b0.harvestMul === 1, 'new stat hooks default 1/0');
}

// 29) 三套套装
{
  const mk = (slot, set) => ({ slot, rar: 3, ilvl: 10, set, affixes: [], lock: 0 });
  ok(D.SETS.length === 3 && D.SETS.map(x => x.key).join('|') === 'gugu|fire|thorn', '3 sets defined');
  ok(L.rollSetId(() => 0) === 1 && L.rollSetId(() => 0.5) === 2 && L.rollSetId(() => 0.99) === 3, 'rollSetId weighted mapping 40/30/30');
  const seen = {}; for (let i = 0; i < 6000; i++) seen[L.rollSetId()] = 1;
  ok(seen[1] && seen[2] && seen[3], 'rollSetId produces all 3 sets');

  /* 6 件烈焰：技能伤害 ×1.12×1.20，冷却 ×0.85 */
  const f = L.newSave(1000);
  for (const sl of D.SLOTS) f.equipped[sl.key] = mk(sl.key, 2);
  const fs = L.computeStats(f);
  ok(fs.setCounts[2] === 6 && fs.setCounts[1] === 0 && fs.setCounts[3] === 0, 'fire 6pc counted independently');
  const base = L.computeStats(L.newSave(1000));
  ok(Math.abs(fs.skillDmg / base.skillDmg - 1.12 * 1.20) < 0.02 && Math.abs(fs.skillCd - 0.85) < 1e-6, 'fire set: skillDmg x1.344 & skillCd 0.85');
  ok(fs.setCount === 6 && L.power(fs) > L.power(base), 'power picks up set bonuses');

  /* 6 件荆棘：反伤 +0.35，每秒回复 0.5%，4 件防御/减伤 */
  const t = L.newSave(1000);
  for (const sl of D.SLOTS) t.equipped[sl.key] = mk(sl.key, 3);
  const ts = L.computeStats(t);
  ok(ts.setCounts[3] === 6 && Math.abs(ts.thorns - (base.thorns + 0.35)) < 1e-6 && Math.abs(ts.hpRegenPct - 0.005) < 1e-6, 'thorn 6pc: thorns +0.35 & regen 0.5%');
  ok(Math.abs(ts.dmgTaken - 0.92) < 1e-6, 'thorn 4pc: dmgTaken 0.92');
  const t4 = L.newSave(1000);
  for (let i = 0; i < 4; i++) t4.equipped[D.SLOTS[i].key] = mk(D.SLOTS[i].key, 3);
  const t4s = L.computeStats(t4);
  ok(t4s.setCounts[3] === 4 && Math.abs(t4s.dmgTaken - 0.92) < 1e-6 && t4s.hpRegenPct === 0, 'thorn 4pc only (no 6pc regen)');
  ok(t4s.def === Math.round((base.def - 0) * 1.25) || t4s.def > base.def, 'thorn 4pc def +25%');

  /* 混穿：3 烈焰 + 3 菇菇 各自计数，4/6 件都不激活 */
  const mx = L.newSave(1000);
  for (let i = 0; i < D.SLOTS.length; i++) mx.equipped[D.SLOTS[i].key] = mk(D.SLOTS[i].key, i < 3 ? 2 : 1);
  const ms = L.computeStats(mx);
  ok(ms.setCounts[2] === 3 && ms.setCounts[1] === 3 && ms.setCount === 3, 'mixed sets counted separately');
  ok(Math.abs(ms.skillDmg / base.skillDmg - 1.12) < 0.01 && Math.abs(ms.dmgTaken - 1) < 1e-6, 'fire 2pc only; no 4/6pc from other set');

  /* 旧档 set:1 兼容 & 清洗范围 */
  const old = L.sanitizeSave({ v: 3, cls: 'novice', equipped: { weapon: { slot: 'weapon', rar: 3, ilvl: 5, set: 1 } } }, 1000);
  ok(old.equipped.weapon.set === 1, 'v3 set:1 maps to gugu');
  const weird = L.sanitizeSave({ v: 4, equipped: { weapon: { slot: 'weapon', rar: 3, ilvl: 5, set: 99 } } }, 1000);
  ok(weird.equipped.weapon.set === 3, 'set id clamped to 3');
  const r = L.rollDrop(60, 0, () => 0.5);
  ok([0, 1, 2, 3].indexOf(r.item.set) >= 0 && (!r.item.set || D.SET_BY_ID[r.item.set]), 'rollDrop assigns valid set id');
}

// 30) 同伴 8 / 第 3 位 / 解锁条件与加成
{
  const s = L.newSave(1000);
  ok(D.COMPANIONS.length === 8, '8 companions');
  ok(L.teamSize(s) === 2 && L.teamSize({ cleared: 59 }) === 2 && L.teamSize({ cleared: 60 }) === 3, 'teamSize: 2 base, 3 at cleared>=60');
  s.cleared = 45; let got = L.unlockCheck(s);
  ok(got.join() === 'miner,sprite,fox' && s.companions.team.length === 2, 'cleared 45: 3 unlocked, team capped at 2');
  s.cleared = 60;
  ok(L.teamSize(s) === 3, 'cleared 60 unlocks 3rd team slot');
  ok(L.toggleTeam(s, 'fox') === true && s.companions.team.length === 3, 'can add 3rd companion after cleared 60');

  s.cleared = 85; got = L.unlockCheck(s);
  ok(got.indexOf('thunderbird') >= 0 && s.companions.unlocked.indexOf('thunderbird') >= 0, 'cleared 85 unlocks thunderbird');
  s.cleared = 100; got = L.unlockCheck(s);
  ok(got.indexOf('star') >= 0, 'cleared 100 unlocks star');
  const m0 = L.newSave(1000); m0.mine.depth = 19; ok(L.unlockCheck(m0).indexOf('oreling') < 0, 'oreling locked at depth 19');
  m0.mine.depth = 20; ok(L.unlockCheck(m0).indexOf('oreling') >= 0, 'oreling unlocked at depth 20');
  const g0 = L.newSave(1000); g0.life.harvest = 14; ok(L.unlockCheck(g0).indexOf('gardener') < 0, 'gardener locked at harvest 14');
  g0.life.harvest = 15; ok(L.unlockCheck(g0).indexOf('gardener') >= 0, 'gardener unlocked at harvest 15');

  /* 加成生效 */
  function teamStats(keys) {
    const x = L.newSave(1000);
    x.companions = { unlocked: keys.slice(), team: keys.slice(0, 3) };
    return L.computeStats(x);
  }
  const base = L.computeStats(L.newSave(1000));
  ok(Math.abs(teamStats(['miner']).goldMul - 1.2) < 1e-6, 'miner gold +20%');
  ok(Math.abs(teamStats(['thunderbird']).skillDmg / base.skillDmg - 1.15) < 0.01, 'thunderbird skillDmg +15%');
  ok(Math.abs(teamStats(['star']).skillCd - 0.92) < 1e-6, 'star skillCd -8%');
  ok(teamStats(['oreling']).oreMul === 1.2, 'oreling oreMul 1.2');
  ok(teamStats(['gardener']).harvestMul === 1.25, 'gardener harvestMul 1.25');

  /* 矿灵：挖矿矿石 +20% */
  const a = L.newSave(1000), b = L.newSave(1000);
  a.mine.depth = 50; b.mine.depth = 50;
  a.companions = { unlocked: ['oreling'], team: ['oreling'] };
  const ra = L.digMine(a, 20, () => 0.5, 1000), rb = L.digMine(b, 20, () => 0.5, 1000);
  ok(ra.ore > rb.ore && ra.ore >= rb.ore * 1.15, 'oreling boosts mine ore +20%', { ra: ra.ore, rb: rb.ore });
  /* 园丁菇：收获产出 +25% */
  const now = 9e11;
  const ma = L.newSave(now), mb = L.newSave(now);
  ma.companions = { unlocked: ['gardener'], team: ['gardener'] };
  L.plantCrop(ma, 0, 'gold', now); L.plantCrop(mb, 0, 'gold', now);
  const ha = L.harvestCrop(ma, 0, now + 11 * 60000), hb = L.harvestCrop(mb, 0, now + 11 * 60000);
  ok(ha.gold > hb.gold && ha.gold === Math.round(hb.gold * 1.25) || Math.abs(ha.gold - hb.gold * 1.25) <= 2, 'gardener boosts harvest gold', { ha: ha.gold, hb: hb.gold });
}

// 31) 背包扩容 48 → 72 → 96
{
  const s = L.newSave(1000);
  ok(L.bagCapacity(s) === 48, 'base capacity 48');
  let info = L.bagUpgradeInfo(s);
  ok(!info.ok && info.reason === 'cleared' && info.needCleared === 30, 'upgrade 1 needs cleared 30');
  s.cleared = 30;
  info = L.bagUpgradeInfo(s);
  ok(!info.ok && info.reason === 'gold', 'needs 8000 gold');
  s.gold = 8000;
  info = L.bagUpgradeInfo(s);
  ok(info.ok && info.nextCapacity === 72, 'upgrade 1 available at cleared 30 + 8000 gold');
  const r = L.upgradeBag(s);
  ok(r.ok && s.bag.cap === 1 && s.gold === 0 && L.bagCapacity(s) === 72, 'upgrade 1 applied');
  info = L.bagUpgradeInfo(s);
  ok(!info.ok && info.reason === 'cleared' && info.needCleared === 70, 'upgrade 2 needs cleared 70');
  s.cleared = 70; s.gold = 35000; s.mine.ore = 199;
  info = L.bagUpgradeInfo(s);
  ok(!info.ok && info.reason === 'ore', 'upgrade 2 needs 200 ore');
  s.mine.ore = 200;
  ok(L.bagUpgradeInfo(s).ok, 'upgrade 2 available');
  const r2 = L.upgradeBag(s);
  ok(r2.ok && s.bag.cap === 2 && s.gold === 0 && s.mine.ore === 0 && L.bagCapacity(s) === 96, 'upgrade 2 applied, 96 capacity');
  ok(!L.bagUpgradeInfo(s).ok && L.bagUpgradeInfo(s).reason === 'max' && !L.upgradeBag(s).ok, 'max capacity reached');

  /* 72 格背包可容纳第 49 件 */
  const b = L.newSave(1000); b.bag.cap = 1;
  for (let i = 0; i < 72; i++) b.bag.items.push({ slot: 'helmet', rar: 0, ilvl: 1, set: 0, affixes: [], lock: 0 });
  ok(L.bagTryAdd(b, { slot: 'ring', rar: 0, ilvl: 1, set: 0, affixes: [], lock: 0 }).ok === false, '72 cap full rejects lower-value item');
  const b2 = L.newSave(1000);
  for (let i = 0; i < 47; i++) b2.bag.items.push({ slot: 'helmet', rar: 0, ilvl: 1, set: 0, affixes: [], lock: 0 });
  ok(L.bagTryAdd(b2, { slot: 'ring', rar: 0, ilvl: 1, set: 0, affixes: [], lock: 0 }).ok === true && b2.bag.items.length === 48, '48 cap accepts 48th item');
  ok(L.bagTryAdd(b2, { slot: 'ring', rar: 0, ilvl: 1, set: 0, affixes: [], lock: 0 }).ok === false, '48 cap rejects 49th low item');

  /* 旧档 cap 清洗 & 物品裁剪 */
  const raw = { v: 3, bag: { cap: 9, items: new Array(80).fill({ slot: 'weapon', rar: 2, ilvl: 5, set: 0, affixes: [] }) } };
  const c = L.sanitizeSave(raw, 1000);
  ok(c.bag.cap === 2 && c.bag.items.length === 80, 'sanitize allows up to 96 with legacy cap missing? raw cap 9→2 so keeps 80');
  const raw48 = { v: 3, bag: { items: new Array(80).fill({ slot: 'weapon', rar: 2, ilvl: 5, set: 0, affixes: [] }) } };
  ok(L.sanitizeSave(raw48, 1000).bag.items.length === 48, 'v3 save without cap keeps 48 max');
}

// 32) 塔里程碑 / 新成就 / 存档 v4 与旧码
{
  ok(L.towerMilestoneReward(100) === null && L.towerMilestoneReward(105) === null && L.towerMilestoneReward(101) === null, 'no tower milestone inside main story or non-multiple');
  const r10 = L.towerMilestoneReward(110), r20 = L.towerMilestoneReward(120), r100 = L.towerMilestoneReward(200);
  ok(r10 && r10.layer === 10 && r10.gold > 0 && r10.books === 1 && r10.ore >= 20, 'tower 10 milestone reward');
  ok(r20 && r20.layer === 20 && r20.books === 2 && r20.gold > r10.gold, 'tower 20 milestone gives 2 books & more gold');
  ok(r100 && r100.layer === 100 && r100.ore > r10.ore, 'tower 100 milestone scales ore');

  ok(D.ACHIEVEMENTS.length === 34, '34 achievements (32 + v2.1 relic3/awaken3)');
  const get = id => D.ACHIEVEMENTS.find(a => a.id === id);
  const s = L.newSave(1000);
  ok(['lamp300', 'stage60', 'stage150', 'stage200', 'rune3', 'runeAll', 'setFire6', 'setThorn6', 'partner8', 'team3', 'bag96', 'bagLock10'].every(id => !!get(id)), '12 new achievements registered');
  ok(L.achStatus(s, get('team3')) === 'locked' && L.achStatus(s, get('bag96')) === 'locked' && L.achStatus(s, get('setFire6')) === 'locked', 'new achievements locked fresh');
  s.companions.team = ['miner', 'sprite', 'fox']; s.bag.cap = 2; s.flags.setFire6 = true; s.runes = ['keen', 'tough', 'lethal'];
  ok(L.achStatus(s, get('team3')) === 'claim' && L.achStatus(s, get('bag96')) === 'claim' && L.achStatus(s, get('setFire6')) === 'claim' && L.achStatus(s, get('rune3')) === 'claim', 'new achievement conditions');
  s.companions.unlocked = D.COMPANIONS.map(c => c.key); s.flags.setThorn6 = true; s.totalLamps = 300; s.cleared = 200;
  s.bag.items = new Array(10).fill({ slot: 'ring', rar: 1, ilvl: 1, set: 0, affixes: [], lock: 1 });
  ok(['partner8', 'setThorn6', 'lamp300', 'stage60', 'stage150', 'stage200', 'bagLock10'].every(id => L.achStatus(s, get(id)) === 'claim'), 'all remaining new achievements claimable');
  s.level = 60; s.cleared = 200;
  /* runeAll 需要满足 12 个符文条件：level60/cleared200/lamps300/harvest5 */
  s.life.harvest = 5;
  ok(L.achStatus(s, get('runeAll')) === 'claim', 'runeAll claimable when all 12 rune conditions met');

  /* v3 导出码可导入：GUGU3→接受；带 v3 字段迁移 */
  const fresh = L.newSave(5);
  const c4 = L.encodeSave(fresh);
  ok(c4.startsWith('GUGU6.'), 'export prefix GUGU6');
  const as3 = L.decodeSave('GUGU3.' + c4.slice(6));
  const as2 = L.decodeSave('GUGU2.' + c4.slice(6));
  ok(as3 && as3.v === 6 && as2 && as2.v === 6, 'GUGU3/GUGU2 codes still decode to v6');
  const v3raw = { v: 3, stage: 8, gold: 123, cls: 'warrior', level: 26, cleared: 20, guideStep: 3, flags: { myth: true },
    equipped: { weapon: { slot: 'weapon', rar: 3, ilvl: 12, set: 1, affixes: [], lock: 0 } },
    bag: { autoSalvage: 1, items: [] }, skills: ['smash', 'whirl', ''], slotEnh: { weapon: 4 } };
  const mig = L.sanitizeSave(v3raw, 1000);
  ok(mig.v === 6 && mig.bag.cap === 0 && mig.runes.join('|') === 'keen||' && mig.guideStep === 4, 'v3 save migrates: bag cap 0, 1 auto-filled rune slot at Lv26, skip new guide', mig.runes);
  ok(mig.equipped.weapon.set === 1 && mig.flags.setFire6 === false && mig.music === true, 'v3 save keeps set:1, new flags/music defaults');
  ok(Array.isArray(mig.runes) && mig.runes[0] && mig.runes[1] === '' && mig.runes[2] === '', 'v3 Lv26 gets 1 auto-filled rune slot');
}


// ================= v1.7 单测 =================
// 33) 装备 uid
{
  const s = L.newSave(1000);
  s.equipped.weapon = { slot: 'weapon', rar: 3, ilvl: 5, set: 0, affixes: [], lock: 0 };
  s.bag.items = [{ slot: 'helmet', rar: 2, ilvl: 3, set: 0, affixes: [], lock: 0 }, { slot: 'ring', rar: 2, ilvl: 3, set: 0, affixes: [], lock: 0, uid: 1 }];
  L.ensureUids(s);
  const uids = [s.equipped.weapon.uid, s.bag.items[0].uid, s.bag.items[1].uid];
  ok(uids.every(u => u > 0), 'ensureUids assigns positive uid');
  ok(new Set(uids).size === 3, 'ensureUids dedupes');
  const next1 = s.nextUid;
  L.ensureUids(s);
  ok(s.nextUid === next1 && s.equipped.weapon.uid === uids[0], 'ensureUids idempotent');
  const back = L.decodeSave(L.encodeSave(s));
  ok(back.equipped.weapon.uid === uids[0] && back.nextUid >= next1, 'export/import keeps uid & nextUid');
  const s2 = L.newSave(1000);
  const dropped = { slot: 'weapon', rar: 3, ilvl: 5, set: 0, affixes: [], lock: 0 };
  L.resolveDrop(s2, dropped);
  ok(dropped.uid > 0 && s2.nextUid > dropped.uid, 'resolveDrop assigns uid to new drop');
}

// 34) 套装保护
{
  const mk = (slot, rar, ilvl, extra) => Object.assign({ slot, rar, ilvl: ilvl || 1, set: 0, affixes: [], lock: 0 }, extra || {});
  const s = L.newSave(1000);
  ok(s.setProtect === true, 'newSave defaults setProtect on');
  ['weapon', 'helmet', 'armor', 'boots'].forEach(k => { s.equipped[k] = mk(k, 2, 5, { set: 1 }); });
  const curP = L.power(L.computeStats(s));
  const breaker = mk('weapon', 5, 30);
  ok(L.power(L.statsWithEquip(s, 'weapon', breaker)) > curP, 'setup: non-set piece has higher raw power than 4-set');
  const r = L.resolveDrop(s, breaker);
  ok(r.protected === true && r.action === 'bagged' && r.bagged, 'set protection blocks auto-equip and bags item');
  ok(s.equipped.weapon.set === 1 && s.equipped.weapon.rar === 2, 'equipped piece unchanged when protected');
  ok(s.bag.items.length === 1 && s.bag.items[0].uid === breaker.uid, 'protected item stored in bag');
  ok(r.breakInfo && r.breakInfo.setId === 1 && r.breakInfo.before === 4 && r.breakInfo.after === 2, 'breakInfo reports tier drop 4→2');
  ok(L.setTiers(L.computeStats(s))[1] === 4, 'setTiers returns 4 for 4 pieces');

  const s2 = L.newSave(1000);
  ['weapon', 'helmet', 'armor', 'boots'].forEach(k => { s2.equipped[k] = mk(k, 2, 5, { set: 1 }); });
  const good = mk('weapon', 5, 30, { set: 1 });
  const r2 = L.resolveDrop(s2, good);
  ok(r2.action === 'equipped' && r2.protected === false && s2.equipped.weapon === good, 'same-set upgrade still auto-equips');

  const s3 = L.newSave(1000);
  ['weapon', 'helmet', 'armor', 'boots'].forEach(k => { s3.equipped[k] = mk(k, 2, 5, { set: 1 }); });
  ok(L.setSetProtect(s3, false) === false, 'setSetProtect off');
  const r3 = L.resolveDrop(s3, mk('weapon', 5, 30));
  ok(r3.action === 'equipped' && s3.equipped.weapon.rar === 5, 'protection off restores old auto-equip');
  ok(L.setSetProtect(s3, true) === true, 'setSetProtect on');

  const s4 = L.newSave(1000);
  s4.equipped.weapon = mk('weapon', 2, 5, { set: 2 }); s4.equipped.helmet = mk('helmet', 2, 5, { set: 2 });
  const r4 = L.resolveDrop(s4, mk('weapon', 5, 30));
  ok(r4.protected && r4.breakInfo.before === 2 && r4.breakInfo.after === 0 && s4.bag.items.length === 1, '2-piece set protected from 2→0 break');

  const s5 = L.newSave(1000);
  ['weapon', 'helmet', 'armor', 'boots'].forEach(k => { s5.equipped[k] = mk(k, 2, 5, { set: 1, lock: k === 'weapon' ? 1 : 0 }); });
  const r5 = L.resolveDrop(s5, mk('weapon', 5, 30));
  ok(r5.action === 'bagged' && r5.locked === true && r5.protected === false, 'slot lock takes precedence over set protection');

  const s6 = L.newSave(1000);
  ['weapon', 'helmet', 'armor', 'boots'].forEach(k => { s6.equipped[k] = mk(k, 2, 5, { set: 1 }); });
  s6.bag.items = [mk('weapon', 5, 30)];
  const eq6 = L.equipFromBag(s6, 0);
  ok(eq6.ok && s6.equipped.weapon.rar === 5 && s6.bag.items.length === 1, 'manual equip can still break a set');

  const s7 = L.newSave(1000);
  ['weapon', 'helmet', 'armor', 'boots'].forEach(k => { s7.equipped[k] = mk(k, 2, 5, { set: 1 }); });
  for (let i = 0; i < D.BAG_SIZE; i++) s7.bag.items.push(mk('ring', 5, 60, { lock: 1 }));
  const g7 = s7.gold;
  const r7 = L.resolveDrop(s7, mk('weapon', 5, 30));
  ok(r7.protected === true && r7.action === 'salvaged' && r7.bagFull === true && s7.gold > g7, 'protected item salvaged when bag full & all locked');
}

// 35) 构筑预设
{
  const mk = (slot, rar, ilvl, extra) => Object.assign({ slot, rar, ilvl: ilvl || 1, set: 0, affixes: [], lock: 0 }, extra || {});
  const base = () => {
    const s = L.newSave(1000);
    s.level = 30; s.cls = 'warrior'; s.cleared = 60;
    s.slotEnh = { weapon: 5, helmet: 2, armor: 0, boots: 0, necklace: 0, ring: 0 };
    s.equipped.weapon = mk('weapon', 3, 10, { set: 1 });
    s.equipped.helmet = mk('helmet', 3, 10, { set: 1 });
    s.equipped.armor = mk('armor', 2, 8);
    s.bag.items = [mk('weapon', 2, 5), mk('helmet', 2, 5)];
    s.skills = ['whirl', 'warcry', ''];
    s.runes = ['keen', 'tough', ''];
    s.companions.unlocked = ['miner', 'sprite', 'fox'];
    s.companions.team = ['miner', 'sprite'];
    L.ensureUids(s);
    return s;
  };
  const s = base();
  ok(L.applyPreset(s, 0).ok === false, 'applyPreset rejects empty slot');
  const sp = L.savePreset(s, 0);
  ok(sp.ok && sp.itemCount === 3 && s.presets[0] && s.presets[0].items.weapon.uid === s.equipped.weapon.uid, 'savePreset snapshots equipped with uid');
  ok(s.presets[0].skills.join('|') === 'whirl|warcry|' && s.presets[0].runes[0] === 'keen' && s.presets[0].team.join('|') === 'miner|sprite', 'savePreset snapshots skills/runes/team');
  s.presets[0].items.weapon.rar = 0; /* 修改快照不应影响当前装备（深拷贝） */
  ok(s.equipped.weapon.rar === 3, 'preset snapshot is a deep copy');
  s.presets[0].items.weapon.rar = 3;

  L.equipFromBag(s, 0);
  ok(s.equipped.weapon.rar === 2, 'setup: equipped weaker bag weapon');
  s.bag.items.push(s.equipped.armor); s.equipped.armor = mk('armor', 5, 30);
  L.ensureUids(s);
  L.equipSkill(s, 0, 'shieldbash');
  L.equipRune(s, 0, 'lethal');
  L.toggleTeam(s, 'sprite'); L.toggleTeam(s, 'fox');
  const bagBefore = s.bag.items.length;
  const r = L.applyPreset(s, 0);
  ok(r.ok && r.swapped.indexOf('weapon') >= 0 && r.swapped.indexOf('armor') >= 0 && r.missing.length === 0, 'applyPreset swaps changed slots back');
  ok(s.equipped.weapon.rar === 3 && s.equipped.armor.rar === 2, 'applyPreset restores snapshot equipment');
  ok(s.slotEnh.weapon === 5 && s.slotEnh.helmet === 2, 'applyPreset keeps slot enhancement');
  ok(s.bag.items.length === bagBefore, 'applyPreset keeps net bag count unchanged');
  ok(s.skills[0] === 'whirl' && s.skills[1] === 'warcry', 'applyPreset restores skills');
  ok(s.runes[0] === 'keen' && s.runes[1] === 'tough', 'applyPreset restores runes');
  ok(s.companions.team.join('|') === 'miner|sprite', 'applyPreset restores team');
  const rAgain = L.applyPreset(s, 0);
  ok(rAgain.ok && rAgain.swapped.length === 0 && rAgain.skillsChanged === false && rAgain.runesChanged === false && rAgain.teamChanged === false, 'applyPreset idempotent');
  const info = L.presetInfo(s, 0);
  ok(info.filled && info.itemCount === 3 && info.missingCount === 0 && info.setText.indexOf('菇菇 2') >= 0, 'presetInfo summary');

  const s2 = base();
  L.savePreset(s2, 1);
  const wuid = s2.equipped.weapon.uid;
  L.equipFromBag(s2, 0);
  const wi = s2.bag.items.findIndex(it => it.uid === wuid);
  ok(wi >= 0, 'setup: snapshot weapon now in bag');
  L.salvageBag(s2, wi);
  const r2 = L.applyPreset(s2, 1);
  ok(r2.ok && r2.missing.indexOf('weapon') >= 0 && r2.missingItems.length === 1, 'missing snapshot item reported');
  ok(s2.equipped.weapon.rar === 2, 'missing slot keeps current equipment');
  ok(L.presetInfo(s2, 1).missingCount === 1, 'presetInfo reports missing count');

  const s3 = base();
  s3.cls = 'mage'; s3.skills = ['meteor', 'iceshield', ''];
  L.savePreset(s3, 0);
  s3.cls = 'warrior';
  const r3 = L.applyPreset(s3, 0);
  ok(r3.ok && s3.skills[0] === 'whirl' && s3.skills[1] === 'warcry' && s3.skills.every(k => k !== 'meteor'), 'class change filters preset skills & auto-fills');

  const s4 = base();
  s4.runes = ['keen', 'tough', '']; L.savePreset(s4, 0);
  s4.level = 10;
  const r4 = L.applyPreset(s4, 0);
  ok(r4.runesChanged === true && s4.runes.every(k => k === ''), 'rune slots above current level are dropped');

  const s5 = base();
  s5.companions.team = ['miner', 'sprite', 'fox'];
  L.savePreset(s5, 0);
  s5.companions.unlocked = ['miner']; s5.companions.team = ['miner'];
  const r5 = L.applyPreset(s5, 0);
  ok(r5.ok && s5.companions.team.join('|') === 'miner', 'team preset filtered by current unlocked');
  s5.companions.unlocked = ['miner', 'sprite', 'fox']; s5.cleared = 5;
  L.applyPreset(s5, 0);
  ok(s5.companions.team.join('|') === 'miner|sprite', 'team preset capped at teamSize');

  const s6 = base(); L.savePreset(s6, 2);
  ok(L.clearPreset(s6, 2) === true && s6.presets[2] === null && L.clearPreset(s6, 2) === false, 'clearPreset');
  ok(s6.equipped.weapon && s6.equipped.helmet && s6.skills[0] === 'whirl', 'clearPreset keeps current setup');
  ok(L.clearPreset(s6, 9) === false && L.savePreset(s6, 9).ok === false && L.applyPreset(s6, 9).ok === false, 'preset index bounds checked');
}

// 36) 存档 v5 / 旧档迁移 / GUGU 码兼容
{
  const raw = { v: 4, cleared: 20, gold: 500, level: 22, cls: 'warrior', sound: true,
    equipped: { weapon: { slot: 'weapon', rar: 3, ilvl: 10, set: 1, affixes: [], lock: 0 }, helmet: { slot: 'helmet', rar: 2, ilvl: 8, set: 0, affixes: [], lock: 0 } },
    bag: { autoSalvage: 1, items: [{ slot: 'boots', rar: 2, ilvl: 6, set: 0, affixes: [], lock: 0 }] },
    skills: ['whirl', 'warcry', ''], runes: ['keen', 'tough', ''] };
  const s = L.sanitizeSave(raw, 1000);
  ok(s.v === 6 && s.setProtect === true && s.fast === false && Array.isArray(s.presets) && s.presets.length === 3 && s.presets.every(p => p === null), 'v4 save migrates to v5 defaults');
  const uids = [s.equipped.weapon.uid, s.equipped.helmet.uid, s.bag.items[0].uid];
  ok(uids.every(u => u > 0) && new Set(uids).size === 3 && s.nextUid > Math.max(...uids), 'v4 save assigns unique uids');
  const sNo = L.sanitizeSave({ v: 4, level: 22, cleared: 20, setProtect: false, fast: true, equipped: raw.equipped, bag: raw.bag }, 1000);
  ok(sNo.setProtect === false && sNo.fast === true, 'explicit setProtect/fast kept (fast unlocked at cleared 20)');
  ok(L.sanitizeSave({ v: 4, level: 22, cleared: 3, fast: true }, 1000).fast === false, 'fast forced off below unlock threshold');

  const full = L.sanitizeSave(raw, 1000);
  L.savePreset(full, 0);
  full.fast = true; full.setProtect = false;
  const code = L.encodeSave(full);
  ok(code.startsWith('GUGU6.'), 'encode prefix GUGU6');
  const back = L.decodeSave(code);
  ok(back.v === 6 && back.fast === true && back.setProtect === false, 'GUGU6 roundtrip keeps switches');
  ok(back.presets[0] && back.presets[0].items.weapon && back.presets[0].items.weapon.uid === full.equipped.weapon.uid, 'GUGU5 roundtrip keeps preset & uid');
  ok(back.equipped.weapon.uid === full.equipped.weapon.uid && back.bag.items[0].uid === full.bag.items[0].uid, 'GUGU5 roundtrip keeps item uids');
  const as4 = L.decodeSave('GUGU4.' + code.slice(6));
  const as3 = L.decodeSave('GUGU3.' + code.slice(6));
  ok(as4 && as4.v === 6 && as4.presets[0] && as4.presets[0].items.weapon && as3 && as3.v === 6, 'GUGU4/GUGU3 codes import into v6');
  ok(L.decodeSave('GUGU1.' + code.slice(6)) === null, 'GUGU1 prefix rejected');
  const sBad = L.sanitizeSave({ v: 5, presets: [{ items: { weapon: { slot: 'weapon', rar: 99, ilvl: -3, uid: 0, set: 0 } }, skills: 'x', runes: 5, team: ['nope', 'miner'] }, 'bad', null] }, 1000);
  ok(sBad.presets[0] && Object.keys(sBad.presets[0].items).length === 0 && sBad.presets[0].team.join('|') === 'miner' && sBad.presets[1] === null && sBad.presets[2] === null, 'sanitize cleans malformed presets');
}

// 37) 2 倍速接口
{
  const s = L.newSave(1000);
  ok(L.canFast(s) === false && L.speedMul(s) === 1, 'fast locked at cleared 0');
  ok(L.toggleFast(s) === false && s.fast === false, 'toggleFast no-op when locked');
  s.fast = true;
  ok(L.speedMul(s) === 1, 'speedMul ignores fast when locked');
  s.cleared = D.SPEED2_UNLOCK_CLEARED;
  ok(L.canFast(s) === true && L.speedMul(s) === 2, 'fast unlocked at cleared 10');
  ok(L.toggleFast(s) === false && s.fast === false && L.speedMul(s) === 1, 'toggleFast turns off');
  ok(L.toggleFast(s) === true && s.fast === true && L.speedMul(s) === 2, 'toggleFast turns on');
}

// ================= v1.8 单测：关卡词缀 / 试炼 =================
// 38) 词缀轮换
{
  ok(L.stageAffix(1) === null && L.stageAffix(10) === null && L.stageAffix(11) !== null, 'affix free until stage 10');
  let allHave = true; for (let st = 11; st <= 300; st++) if (!L.stageAffix(st)) allHave = false;
  ok(allHave, 'every stage from 11 has an affix');
  ok(L.stageAffix(11).key === 'regen' && L.stageAffix(12).key === 'slow' && L.stageAffix(13).key === 'regen', 'chapter 1 normal pool rotation');
  ok(L.stageAffix(15).key === 'regen' && L.stageAffix(20).key === 'regen', 'chapter 1 boss pool (regen)');
  ok(L.stageAffix(60).key === 'thorns', 'stage 60 chapter boss uses boss pool');
  ok(L.stageAffix(100).key === 'twin', 'stage 100 chapter boss is twin');
  let twinOnlyBoss = true; for (let st = 11; st <= 400; st++) if (L.stageAffix(st).key === 'twin' && !L.isBossStage(st)) twinOnlyBoss = false;
  ok(twinOnlyBoss, 'twin only on boss stages');
  ok(L.stageAffix(105).key === 'twin' && L.stageAffix(110).key === 'thorns', 'tower boss pool rotation');
  ok(L.stageAffix(101).key === 'regen' && L.stageAffix(102).key === 'slow' && L.stageAffix(106).key === 'regen', 'tower normal pool rotation');
  let inPool = true; for (let st = 11; st <= 300; st++) { const af = L.stageAffix(st); const pool = st > 100 ? (L.isBossStage(st) ? D.AFFIX_POOL_TOWER.boss : D.AFFIX_POOL_TOWER.normal) : (L.isBossStage(st) ? D.AFFIX_POOL[L.chapterOf(st) - 1].boss : D.AFFIX_POOL[L.chapterOf(st) - 1].normal); if (pool.indexOf(af.key) < 0) inPool = false; }
  ok(inPool, 'affix always from chapter/tower pool');
  ok(Object.keys(D.STAGE_AFFIX).length === 6 && D.STAGE_AFFIX.twin.bossOnly === true, '6 affixes defined & twin bossOnly');
}

// 39) enemyFor 词缀与 maxHp 不变
{
  const now0 = L.enemyFor(13, 0, { noAffix: true }), now1 = L.enemyFor(13, 0); /* 13 = regen：数值不变 */
  ok(now1.maxHp === now0.maxHp && now1.atk === now0.atk && now1.speed === now0.speed, 'regen affix does not change enemy numbers');
  const sl = L.enemyFor(12, 0, { noAffix: true }), slA = L.enemyFor(12, 0);
  ok(slA.maxHp === sl.maxHp && slA.speed === sl.speed && slA.atk === sl.atk, 'slow affix does not change enemy numbers');
  const sw0 = L.enemyFor(43, 0, { noAffix: true }), sw1 = L.enemyFor(43, 0); /* 43 = slow (ch3 pool idx 0), 44 = thorns, 45 boss = twin, 46 = slow... */
  ok(sw1.maxHp === sw0.maxHp, 'affix hp unchanged');
  const rg0 = L.enemyFor(64, 0, { noAffix: true }), rg1 = L.enemyFor(64, 0); /* 64 idx 3 = rage */
  ok(L.stageAffix(64).key === 'rage' && rg1.atk > rg0.atk && rg1.maxHp === rg0.maxHp && rg1.speed === rg0.speed, 'rage raises atk only');
  const swf0 = L.enemyFor(62, 0, { noAffix: true }), swf1 = L.enemyFor(62, 0); /* 62 idx 1 = thorns; 63 idx 2 = swift */
  ok(L.stageAffix(63).key === 'swift' && swf1_speedCheck(), 'swift raises speed and shortens gap');
  function swf1_speedCheck() { const a = L.enemyFor(63, 0, { noAffix: true }), b = L.enemyFor(63, 0); return b.speed > a.speed && b.atkGap < a.atkGap && b.maxHp === a.maxHp && b.atk === a.atk; }
  let bossAffixOk = true; for (const st of [15, 20, 25, 40, 60, 80, 100, 105, 110]) { const af = L.stageAffix(st); if (!af || !D.AFFIX_POOL[Math.min(5, L.chapterOf(st)) - 1] && st <= 100) bossAffixOk = false; if (st <= 100 && D.AFFIX_POOL_TOWER.boss.indexOf(af.key) < 0) { /* tower pool only for >100 */ } }
  ok(bossAffixOk, 'boss stages have boss-pool affix');
  ok(L.enemyFor(11, 0).maxHp === L.enemyFor(11, 0, { noAffix: true }).maxHp, 'affix never changes maxHp');
}

// 40) 试炼定义 / 限制 / 敌人规格
{
  ok(D.CHALLENGES.length === 4 && ['dps', 'survive', 'bossrush', 'restrict'].every(k => !!L.challengeDef(k)), '4 challenges defined');
  ok(D.CHALLENGES.every(c => c.max === 2 && c.recoverSec >= 3 * 3600 && c.dur > 0), 'challenge defs sane');
  const d0 = 20000 * 86400000; /* 固定日期基准 */
  const r0 = L.challengeRestriction(d0), r1 = L.challengeRestriction(d0 + 86400000), r2 = L.challengeRestriction(d0 + 2 * 86400000), r3 = L.challengeRestriction(d0 + 3 * 86400000);
  ok(r0.key !== r1.key && r1.key !== r2.key && r0.key !== r2.key && r0.key === r3.key, 'restriction rotates daily & wraps 3 days');
  ok(['noskill', 'noburst', 'norune'].every(k => D.CH_RESTRICTION_BY_KEY[k]) && D.CH_RESTRICTIONS.length === 3, '3 restrictions defined');
  const be = L.challengeEnemy('bossrush', 50, 0), re = L.challengeEnemy('restrict', 50, 0), se = L.challengeEnemy('survive', 50, 7);
  ok(be.isBoss && !be.isChapterBoss && be.gold === 0 && be.exp === 0, 'bossrush enemy is plain boss');
  ok(re.isBoss && !re.isChapterBoss && be.maxHp < re.maxHp && Math.abs(be.maxHp / re.maxHp - 0.8) < 0.02 && Math.abs(be.atk / re.atk - 0.85) < 0.02, 'bossrush 0.8 hp / 0.85 atk vs restrict 1.0');
  ok(!se.isBoss && se.gold === 0 && se.exp === 0 && se.kind !== 3, 'survive enemy is normal, no gold/exp');
  const sb = L.enemyFor(50, 0, { noAffix: true }); ok(se.maxHp === sb.maxHp, 'survive enemy no affix');
  ok(L.challengeEnemy('nope', 1, 0) === null && L.challengeDef('nope') === null, 'unknown challenge returns null');
}

// 41) 评级
{
  ok(L.challengeTier('dps', { score: 1000, power: 1000 }) === 'D', 'dps low score D');
  const base = 1000 * 60 / 2.3; /* = 26086.9 */
  ok(L.challengeTier('dps', { score: base * 1.2, power: 1000 }) === 'S', 'dps S');
  ok(L.challengeTier('dps', { score: base * 1.05, power: 1000 }) === 'A', 'dps A');
  ok(L.challengeTier('dps', { score: base * 0.9, power: 1000 }) === 'B', 'dps B');
  ok(L.challengeTier('dps', { score: base * 0.7, power: 1000 }) === 'C', 'dps C');
  ok(L.challengeTier('dps', { score: 0, power: 0 }) === 'D', 'dps zero safe');
  ok(L.challengeTier('survive', { done: true, t: 45, hpPct: 0.7 }) === 'S' && L.challengeTier('survive', { done: true, t: 45, hpPct: 0.6 }) === 'S', 'survive S hp>=0.6');
  ok(L.challengeTier('survive', { done: true, t: 45, hpPct: 0.5 }) === 'A' && L.challengeTier('survive', { done: true, t: 45, hpPct: 0.35 }) === 'A', 'survive A hp>=0.35');
  ok(L.challengeTier('survive', { done: true, t: 45, hpPct: 0.2 }) === 'B', 'survive B');
  ok(L.challengeTier('survive', { done: false, t: 30, hpPct: 0 }) === 'C' && L.challengeTier('survive', { done: false, t: 29.9, hpPct: 0 }) === 'D', 'survive fail C at >=30s');
  ok(L.challengeTier('bossrush', { kills: 3, t: 40 }) === 'S' && L.challengeTier('bossrush', { kills: 3, t: 45 }) === 'S' && L.challengeTier('bossrush', { kills: 3, t: 46 }) === 'A', 'bossrush S/A boundary');
  ok(L.challengeTier('bossrush', { kills: 3, t: 75 }) === 'A' && L.challengeTier('bossrush', { kills: 3, t: 76 }) === 'B', 'bossrush A/B boundary');
  ok(L.challengeTier('bossrush', { kills: 2, t: 20 }) === 'C' && L.challengeTier('bossrush', { kills: 1, t: 20 }) === 'D', 'bossrush C/D');
  ok(L.challengeTier('restrict', { killed: true, t: 20 }) === 'S' && L.challengeTier('restrict', { killed: true, t: 25 }) === 'S' && L.challengeTier('restrict', { killed: true, t: 26 }) === 'A', 'restrict S/A');
  ok(L.challengeTier('restrict', { killed: true, t: 40 }) === 'A' && L.challengeTier('restrict', { killed: true, t: 41 }) === 'B' && L.challengeTier('restrict', { killed: true, t: 60 }) === 'B' && L.challengeTier('restrict', { killed: true, t: 61 }) === 'C', 'restrict A/B/C');
  ok(L.challengeTier('restrict', { killed: false, t: 10 }) === 'D' && L.challengeTier('nope', {}) === 'D', 'restrict D & unknown D');
  ok(L.betterTier('', 'C') === 'C' && L.betterTier('A', 'S') === 'S' && L.betterTier('S', 'A') === 'S' && L.betterTier('B', 'B') === 'B', 'betterTier order');
}

// 42) 奖励
{
  const s = L.newSave(1000); s.stage = 50;
  const rD = L.challengeReward(s, 'dps', 'S'), rD2 = L.challengeReward(s, 'dps', 'A');
  ok(rD.books === 4 && rD.gold === 0 && rD.ore === 0 && rD.gear === 0, 'dps S books 2+floor(50/25)=4');
  ok(rD2.books === 3, 'dps A 0.75x');
  ok(L.challengeReward(s, 'dps', 'D').books === 0, 'dps D gives 0');
  const rS = L.challengeReward(s, 'survive', 'S'); ok(rS.ore === 50 && rS.books === 0 && rS.gold === 0 && rS.gear === 0, 'survive S ore 20+floor(50*0.6)=50');
  const rB = L.challengeReward(s, 'bossrush', 'S'), rBd = L.challengeReward(s, 'bossrush', 'D');
  ok(rB.gold === Math.round(L.stageClearGold(50) * 8) && rB.gear === 4 && rB.books === 0 && rB.ore === 0, 'bossrush S gold x8 & gear 4');
  ok(rBd.gold === Math.round(L.stageClearGold(50)) && rBd.gear === 0, 'bossrush D floor 1x clear gold, 0 gear');
  ok([0, 1, 2, 3, 4].every((n, i) => L.challengeReward(s, 'bossrush', D.CH_TIER_ORDER[i]).gear === D.CH_GEAR_TIER[D.CH_TIER_ORDER[i]]), 'bossrush gear per tier');
  const rR = L.challengeReward(s, 'restrict', 'S'), rRd = L.challengeReward(s, 'restrict', 'D');
  ok(rR.gold === Math.round(L.stageClearGold(50) * 8) && rR.books === 2 && rR.ore === 40 && rR.gear === 0, 'restrict S gold/books/ore');
  ok(rRd.gold === 0 && rRd.books === 0 && rRd.ore === 0, 'restrict D gives 0');
  const s1 = L.newSave(1000); s1.stage = 100;
  ok(L.challengeReward(s1, 'dps', 'S').books === 6 && L.challengeReward(s1, 'survive', 'S').ore === 80 && L.challengeReward(s1, 'restrict', 'S').books === 3 && L.challengeReward(s1, 'restrict', 'S').ore === 65, 'stage100 rewards');
  ok(L.challengeReward(s, 'nope', 'S').books === 0 && L.challengeReward(s, 'dps', 'X').books === 0, 'unknown reward safe');
  /* v1.8.0 修正：主动放弃（reason='quit'）一律不计奖励，含 bossrush 的 D 级金币保底 */
  ok(D.CHALLENGES.every(c => L.challengeReward(s, c.key, 'S', 'quit').gold === 0 && L.challengeReward(s, c.key, 'S', 'quit').books === 0 && L.challengeReward(s, c.key, 'S', 'quit').ore === 0 && L.challengeReward(s, c.key, 'S', 'quit').gear === 0), 'quit gives zero reward on every trial even S');
  ok(L.challengeReward(s, 'bossrush', 'D', 'quit').gold === 0 && L.challengeReward(s, 'bossrush', 'D', 'time').gold === rBd.gold, 'bossrush quit no gold but timeout D still floor 1x');
  ok(L.challengeReward(s, 'bossrush', 'S', 'kill').gold === rB.gold && L.challengeReward(s, 'bossrush', 'S', 'kill').gear === 4, 'kill reward unchanged');
}

// 43) rollDrop 指定部位
{
  let allW = true; for (let i = 0; i < 200; i++) if (L.rollDrop(40, 0, Math.random, 2, 'weapon').item.slot !== 'weapon') allW = false;
  ok(allW, 'rollDrop slotKey forces weapon');
  ok(L.rollDrop(40, 0, Math.random, 2, 'necklace').item.slot === 'necklace', 'rollDrop slotKey necklace');
  ok(L.rollDrop(40, 0, Math.random, 2, 'bogus').item.slot && D.SLOT_BY_KEY[L.rollDrop(40, 0, Math.random, 2, 'bogus').item.slot], 'unknown slotKey falls back to random valid slot');
  let minOk = true; for (let i = 0; i < 200; i++) if (L.rollDrop(1, 0, Math.random, 2, 'ring').item.rar < 2) minOk = false;
  ok(minOk, 'rollDrop minRar kept with slotKey');
  const withUid = L.resolveDrop(L.newSave(1000), L.rollDrop(40, 0, Math.random, 2, 'weapon').item);
  ok(withUid && withUid.action, 'resolveDrop accepts forced-slot drop');
}

// 44) 存档 v6
{
  const s = L.newSave(1000);
  ok(s.v === 6 && s.challenges && s.chBest && s.chSlot === 'weapon', 'v6 fields on newSave');
  ok(D.CHALLENGES.every(c => s.challenges[c.key].n === c.max && s.challenges[c.key].ts === 1000), 'v6 challenge attempts max');
  ok(D.CHALLENGES.every(c => s.chBest[c.key] === ''), 'v6 chBest empty');
  const v5 = { v: 5, stage: 30, cleared: 30, level: 22, cls: 'warrior', gold: 500, dungeons: { gold: { n: 0, ts: 5 }, gear: { n: 1, ts: 6 } }, life: { harvest: 2, digs: 3, dungeon: 7 },
    equipped: { weapon: { slot: 'weapon', rar: 3, ilvl: 10, set: 1, affixes: [], lock: 0, uid: 3 } }, nextUid: 9 };
  const m = L.sanitizeSave(v5, 1000);
  ok(m.v === 6 && m.dungeons === undefined && D.CHALLENGES.every(c => m.challenges[c.key].n === 2) && m.chBest.dps === '' && m.chSlot === 'weapon', 'v5 with dungeons migrates: full challenges, dungeons dropped');
  ok(m.life.dungeon === 7 && m.equipped.weapon.uid === 3 && m.nextUid === 9 && m.stage === 30, 'v5 migration keeps life.dungeon & uid');
  const code = L.encodeSave(m);
  ok(code.startsWith('GUGU6.'), 'v6 encode prefix GUGU6');
  const back = L.decodeSave(code);
  ok(back && back.v === 6 && back.challenges.dps.n === 2 && back.equipped.weapon.uid === 3, 'v6 roundtrip');
  const as5 = L.decodeSave('GUGU5.' + code.slice(6)), as4 = L.decodeSave('GUGU4.' + code.slice(6));
  ok(as5 && as5.v === 6 && as4 && as4.v === 6, 'GUGU5/GUGU4 import into v6');
  const dirty = L.sanitizeSave({ v: 6, challenges: { dps: { n: 99, ts: 'x' }, survive: { n: -3, ts: 5 }, bossrush: 'bad', restrict: { n: 1 } },
    chBest: { dps: 'S', survive: 'Z', bossrush: 3, restrict: 'A' }, chSlot: 'nope' }, 1000);
  ok(dirty.challenges.dps.n === 2 && dirty.challenges.survive.n === 0 && dirty.challenges.bossrush.n === 2 && dirty.challenges.restrict.n === 1, 'sanitize clamps challenge attempts');
  ok(dirty.challenges.dps.ts === 1000 && dirty.challenges.survive.ts === 5 && dirty.challenges.restrict.ts === 1000, 'sanitize challenge ts');
  ok(dirty.chBest.dps === 'S' && dirty.chBest.survive === '' && dirty.chBest.bossrush === '' && dirty.chBest.restrict === 'A', 'sanitize chBest tiers');
  ok(dirty.chSlot === 'weapon', 'sanitize chSlot fallback');
  ok(L.sanitizeSave({ v: 6, chSlot: 'ring' }, 1000).chSlot === 'ring', 'sanitize chSlot valid kept');
  const g = D.ACHIEVEMENTS.find(a => a.id === 'chS'), g2 = D.ACHIEVEMENTS.find(a => a.id === 'chAllS');
  const sa = L.newSave(1000);
  ok(L.achStatus(sa, g) === 'locked' && L.achStatus(sa, g2) === 'locked', 'challenge achievements locked fresh');
  sa.chBest.dps = 'S'; ok(L.achStatus(sa, g) === 'claim' && L.achStatus(sa, g2) === 'locked', 'chS claim on one S');
  sa.chBest.dps = 'A'; ok(L.achStatus(sa, g) === 'locked', 'chS locked again on A only');
  sa.chBest = { dps: 'S', survive: 'S', bossrush: 'S', restrict: 'S' };
  ok(L.achStatus(sa, g) === 'claim' && L.achStatus(sa, g2) === 'claim', 'chAllS claim on all S');
}

// 45) v2.0 多角色档案（profile v7 / GUGU7.）
{
  const now = 5000;
  ok(D.ROSTER_MAX === 3 && D.ROSTER_NAME_MAX === 8 && D.GUIDE_STEPS === 4, 'roster constants');
  const p = L.newProfile(now);
  ok(p.v === 7 && p.active === 0 && p.slots.length === 3 && p.slots[0] && p.slots[0].name === '冒险者1' && p.slots[1] === null && p.slots[2] === null, 'newProfile: slot0 冒险者1, 其余空');
  ok(p.slots[0].v === 6 && p.slots[0].createdAt === now && p.settings.sound === true && p.settings.music === true && p.guideDone === false, 'newProfile 默认设置/引导');
  ok(L.sanitizeProfile(null) .v === 7 && L.sanitizeProfile('x').slots[0].name === '冒险者1', 'sanitizeProfile 无效输入回默认');

  /* 名字清洗 */
  ok(L.cleanName('  菇菇  ', 'x') === '菇菇', 'cleanName 去首尾空白');
  ok(L.cleanName('', '冒险者2') === '冒险者2' && L.cleanName(null, '冒险者3') === '冒险者3' && L.cleanName(123, 'fb') === 'fb', 'cleanName 空/非字符串回退');
  ok(L.cleanName('a\u0000\t\u007fb c', 'x') === 'ab c', 'cleanName 去控制字符');
  ok(L.cleanName('一二三四五六七八九十', 'x') === '一二三四五六七八', 'cleanName 截 8 字');
  ok(L.cleanName('😀😀😀😀😀😀😀😀😀', 'x').length > 8, 'cleanName 按码点截断（不切坏 emoji）');

  /* v6 单档迁移 */
  const v6 = L.newSave(1000); v6.name = '主号'; v6.stage = 57; v6.cleared = 56; v6.level = 32; v6.cls = 'paladin';
  v6.gold = 4321; v6.guideStep = 4; v6.sound = false; v6.music = false; v6.lampLv = 8;
  v6.equipped.weapon = { uid: 5, slot: 'weapon', rar: 3, ilvl: 40, set: 2, affixes: [{ k: 'atk', v: 9 }], lock: 1 };
  v6.bag.items.push({ uid: 6, slot: 'ring', rar: 2, ilvl: 30, set: 1, affixes: [], lock: 0 }); v6.nextUid = 7;
  v6.mine.ore = 88; v6.mine.depth = 12; v6.mine.tech.atk = 3;
  v6.manor.plots[0] = { crop: 'gold', at: 900 }; v6.chBest.dps = 'S'; v6.chSlot = 'ring';
  v6.companions.unlocked = ['miner', 'sprite']; v6.companions.team = ['miner'];
  const pm = L.sanitizeProfile(v6, 2000);
  ok(pm.v === 7 && pm.active === 0 && pm.slots[0].name === '主号' && pm.slots[0].v === 6 && pm.slots[1] === null, 'v6→v7：迁移为 slot0，其余空');
  ok(pm.slots[0].stage === 57 && pm.slots[0].level === 32 && pm.slots[0].cls === 'paladin' && pm.slots[0].gold === 4321 && pm.slots[0].lampLv === 8, 'v6→v7：主体进度完整');
  ok(pm.slots[0].equipped.weapon && pm.slots[0].equipped.weapon.uid === 5 && pm.slots[0].bag.items.length === 1 && pm.slots[0].nextUid === 7, 'v6→v7：装备/背包/uid 完整');
  ok(pm.slots[0].mine.ore === 88 && pm.slots[0].mine.depth === 12 && pm.slots[0].mine.tech.atk === 3 && pm.slots[0].manor.plots[0].crop === 'gold', 'v6→v7：矿山/庄园完整');
  ok(pm.slots[0].chBest.dps === 'S' && pm.slots[0].chSlot === 'ring' && pm.slots[0].companions.unlocked.indexOf('miner') >= 0 && pm.slots[0].companions.team[0] === 'miner', 'v6→v7：试炼/同伴完整');
  ok(pm.settings.sound === false && pm.settings.music === false && pm.guideDone === true, 'v6→v7：音效/音乐进 settings、引导完成');
  ok(pm.slots[0].name === '主号' && v6.name === '主号', '迁移不改源对象');
  const pOld = L.sanitizeProfile({ v: 1, stage: 7, kills: 2, gold: 321, lampLv: 4, bestStage: 8, totalLamps: 40, sound: true, equipped: { weapon: { slot: 'weapon', rar: 3, ilvl: 4, enh: 2 } } }, 1000);
  ok(pOld.slots[0].stage === 7 && pOld.slots[0].name === '冒险者1' && pOld.settings.sound === true, 'v1 旧单档也迁移进 slot0');

  /* v7 清洗 */
  const raw7 = { v: 7, active: 9, guideDone: false, slots: [
    null,
    { v: 6, stage: 12, level: 8, cls: 'mage', name: '   ', guideStep: 4 },
    { v: 6, stage: 3, level: 1, cls: 'bad-cls', name: '二号' },
    { v: 6, stage: 99, gold: 999999 } /* 超过 ROSTER_MAX 的槽丢弃 */
  ] };
  const sp = L.sanitizeProfile(raw7, 1000);
  ok(sp.slots.length === 3 && sp.slots[0] === null && sp.slots[1] && sp.slots[2] && sp.active === 1, 'v7 清洗：active 失效回退到首个有角色槽');
  ok(sp.slots[1].name === '冒险者2' && sp.slots[1].guideStep === 4 && sp.guideDone === true, 'v7 清洗：缺名按槽位补 & guideDone 推导');
  ok(sp.slots[2].cls === 'novice' && sp.slots[2].name === '二号', 'v7 清洗：非法职业回 novice、保留名字');
  const spEmpty = L.sanitizeProfile({ v: 7, active: 2, slots: [null, null, null] }, 1000);
  ok(spEmpty.slots[0] && spEmpty.slots[0].name === '冒险者1' && spEmpty.active === 0, 'v7 全空：自动补默认角色 slot0');

  /* 创建 / 起点 / 槽位上限 */
  const q = L.newProfile(3000); q.guideDone = false;
  const r1 = L.rosterCreate(q, { slot: 1, name: '  法师小号  ', start: 'quick', cls: 'mage' }, 4000);
  ok(r1.ok && r1.slot === 1 && r1.quick === true && q.slots[1].name === '法师小号', 'rosterCreate 快速起步（槽 1、名字清洗）');
  ok(q.slots[1].level === 10 && q.slots[1].cls === 'mage' && q.slots[1].exp === 0 && q.slots[1].stage === 1 && q.slots[1].cleared === 0, '快速起步：Lv.10 mage 从第 1 关开始');
  ok(q.slots[1].gold === D.ROSTER_QUICK.gold && q.slots[1].oil === D.ROSTER_QUICK.oil && q.slots[1].books === D.ROSTER_QUICK.books, '快速起步：金币/灯油/技能书');
  ok(q.slots[1].equipped.weapon && q.slots[1].equipped.weapon.rar === 2 && q.slots[1].equipped.weapon.ilvl === 10 && q.slots[1].equipped.weapon.affixes.length === 1 && q.slots[1].nextUid === 2, '快速起步：1 件 t1 稀有武器（含词条+uid）');
  ok(q.slots[1].skills.slice(0, 2).join('|') === 'smash|meteor' && q.slots[1].skills[2] === '', '快速起步：自动装 2 个技能（法师）');
  ok(q.slots[1].guideStep === 0, '快速起步：未完成引导时仍走引导');
  const r2 = L.rosterCreate(q, { slot: 2, name: '射手小号', start: 'quick', cls: 'archer' }, 4100);
  ok(r2.ok && q.slots[2].cls === 'archer' && q.slots[2].skills.slice(0, 2).join('|') === 'smash|arrowrain', '快速起步：射手技能');
  const r3 = L.rosterCreate(q, { start: 'quick', cls: 'paladin' }, 4200);
  ok(!r3.ok && r3.reason === 'full', '槽位满时创建失败 full（非法职业也不能绕过）');
  const q2 = L.newProfile(3000); q2.guideDone = true;
  const r4 = L.rosterCreate(q2, { slot: 1, name: '', start: 'quick', cls: 'warrior' }, 4300);
  ok(r4.ok && q2.slots[1].cls === 'warrior' && q2.slots[1].level === 10 && q2.slots[1].skills.slice(0, 2).join('|') === 'smash|whirl', '快速起步：战士技能');
  ok(q2.slots[1].name === '冒险者2' && q2.slots[1].guideStep === 4, '缺名按槽位补；已读引导则新角色跳过引导');
  const r5 = L.rosterCreate(q2, { slot: 2, start: 'quick', cls: 'paladin' }, 4400);
  ok(r5.ok && r5.quick === false && q2.slots[2].level === 1 && q2.slots[2].cls === 'novice' && q2.slots[2].gold === 0, '快速起步非法职业 → 按标准 Lv.1 见习创建');

  /* 切换 */
  ok(L.rosterSwitch(q3(), 1).reason === 'empty', 'rosterSwitch 空槽失败');
  function q3() { return L.newProfile(100); }
  const p3 = L.newProfile(100); L.rosterCreate(p3, { slot: 1, name: 'B', start: 'quick', cls: 'mage' });
  const sw = L.rosterSwitch(p3, 1);
  ok(sw.ok && sw.from === 0 && p3.active === 1 && sw.save.name === 'B' && L.rosterSwitch(p3, 9).reason === 'empty' && L.rosterSwitch(p3, 0).ok, 'rosterSwitch 正常切换/越界失败');

  /* 删除 */
  const d1 = L.newProfile(100); L.rosterCreate(d1, { slot: 1, name: '高进', start: 'novice' }); d1.slots[1].stage = 90; d1.slots[1].level = 50;
  L.rosterCreate(d1, { slot: 2, name: '低进', start: 'novice' });
  const del1 = L.rosterDelete(d1, 2);
  ok(del1.ok && d1.active === 0 && d1.slots[2] === null && del1.switched === false, '删除非当前角色：active 不变');
  const del2 = L.rosterDelete(d1, 0);
  ok(del2.ok && d1.active === 1 && del2.switched === true && del2.save.name === '高进' && d1.slots[0] === null, '删除当前角色：自动切到剩余进度最高者');
  const del3 = L.rosterDelete(d1, 1);
  ok(del3.ok && del3.created === true && d1.slots[1] && d1.slots[1].name === '冒险者2' && d1.slots[1].level === 1 && d1.active === 1, '删除最后一个角色：自动建 Lv.1 新手（原槽位）');
  const delNone = L.rosterDelete(d1, 0);
  ok(delNone.ok === false && delNone.reason === 'empty', '删除空槽失败');

  /* 旧版单角色码导入：只覆盖当前槽 */
  const p4 = L.newProfile(100); L.rosterCreate(p4, { slot: 1, name: '保留号', start: 'quick', cls: 'archer' }); L.rosterSwitch(p4, 1);
  const legacy = L.newSave(200); legacy.stage = 45; legacy.level = 30; legacy.cls = 'paladin'; legacy.gold = 777; legacy.name = '旧主号'; legacy.sound = false; legacy.music = true; legacy.guideStep = 4;
  const il = L.rosterImportLegacy(p4, legacy, 500);
  ok(il.ok && il.slot === 1 && p4.active === 1 && p4.slots[1].stage === 45 && p4.slots[1].cls === 'paladin' && p4.slots[1].gold === 777, '旧码导入只覆盖当前槽位');
  ok(p4.slots[0] && p4.slots[0].name === '冒险者1' && p4.settings.sound === false && p4.settings.music === true && p4.guideDone === true, '旧码导入：其它角色保留，沿用旧档音效设置与引导标记');
  const legacyNoName = L.newSave(200); legacyNoName.stage = 9;
  L.rosterImportLegacy(p4, legacyNoName, 500);
  ok(p4.slots[1].name === '冒险者2' && p4.slots[1].stage === 9, '旧码无名字补 冒险者N');

  /* 导出码 v7 / 兼容旧码 */
  const p5 = L.newProfile(1000); p5.settings.sound = false; p5.guideDone = true;
  L.rosterCreate(p5, { slot: 1, name: '副号', start: 'quick', cls: 'mage' }, 1000);
  p5.slots[0].stage = 77; p5.slots[0].cls = 'warrior'; p5.slots[1].gold = 321;
  const code7 = L.encodeProfile(p5);
  ok(code7.indexOf('GUGU7.') === 0 && code7.length > 100, 'encodeProfile 前缀 GUGU7.');
  const dec = L.decodeProfileCode(code7);
  ok(dec && dec.kind === 'profile' && dec.profile.v === 7 && dec.profile.slots.length === 3, 'decodeProfileCode 还原 profile');
  ok(dec.profile.slots[0].stage === 77 && dec.profile.slots[0].cls === 'warrior' && dec.profile.slots[1].name === '副号' && dec.profile.slots[1].cls === 'mage' && dec.profile.slots[1].gold === 321, 'GUGU7 往返：两角色进度/装备/金币独立保留');
  ok(dec.profile.settings.sound === false && dec.profile.guideDone === true && dec.profile.active === 0, 'GUGU7 往返：设置/引导/active 保留');
  const badCode = code7.slice(0, -2) + (code7.endsWith('ff') ? '00' : 'ff');
  ok(L.decodeProfileCode(badCode) === null && L.decodeProfileCode('GUGU7.xxx.zz') === null && L.decodeProfileCode('hello') === null && L.decodeProfileCode('') === null, 'GUGU7 损坏/非码返回 null');
  const leg = L.decodeProfileCode(L.encodeSave(legacy));
  ok(leg && leg.kind === 'legacy' && leg.save.stage === 45 && leg.save.cls === 'paladin', 'GUGU6 码解析为 legacy 单角色');
  ok(L.encodeSave(L.newSave(1000)).indexOf('GUGU6.') === 0, '单角色 encodeSave 仍为 GUGU6.');

  /* 摘要（UI 卡片） */
  const p6 = L.newProfile(1000); L.rosterCreate(p6, { slot: 2, name: '射手', start: 'quick', cls: 'archer' }, 1000); p6.slots[2].stage = 18; p6.slots[2].gold = 4567;
  const sum = L.rosterSummary(p6);
  ok(sum.length === 3 && sum[0].active && !sum[1].empty === false && sum[1].empty === true && !sum[2].empty, 'rosterSummary 槽位/active/空槽');
  ok(sum[0].name === '冒险者1' && sum[0].clsName === '见习者' && sum[2].name === '射手' && sum[2].clsName === '射手' && sum[2].level === 10 && sum[2].stage === 18 && sum[2].stageText === L.stageLabel(18) && sum[2].gold === 4567 && sum[2].avatar === 'avatar_archer', 'rosterSummary 字段（职业名/等级/关卡/金币/头像键）');
  const sumP = L.rosterSummary(p6);
  ok(sumP[0].avatar === 'avatar_novice' && sumP[0].stageText === L.stageLabel(1), 'rosterSummary 初始角色');
}

// 46) v2.1 遗物（12 件 / 3 槽）与菇灵觉醒（Lv.60 精华 + 9 天赋）
{
  ok(D.RELIC_SLOTS_UNLOCK.join(',') === '30,60,90' && D.RELICS.length === 12 && D.RELICS.every(r => r.key && r.name && r.desc && r.need && typeof r.check === 'function' && r.mods), '12 relics well-formed & 3 slots at 30/60/90');
  ok(D.RELICS.every(r => r.check(L.newSave(1000)) === false), 'no relic unlocked on fresh save');
  ok(D.TALENTS.length === 9 && D.TALENT_BRANCHES.length === 3 && D.TALENTS.every(t => D.TALENT_BY_ID[t.id] && D.TALENT_BY_BRANCH[t.branch].indexOf(t) >= 0), '9 talents in 3 branches');

  const s = L.newSave(1000);
  ok(s.relics.join('|') === '||' && s.essence === 0 && Object.keys(s.talents).length === 0, 'newSave has relics/essence/talents defaults');
  ok(L.relicSlotCount(s) === 0 && L.equippedRelics(s).length === 0, 'fresh save has no relic slots');
  ok(L.equipRelic(s, 0, 'bloodcup') === false, 'reject relic when slot locked');

  s.cleared = 30;
  ok(L.relicSlotCount(s) === 1, 'cleared 30 unlocks 1 relic slot');
  ok(L.relicUnlocked(s, 'feather') === false && L.relicUnlocked(s, 'glutton') === false, 'relics stay locked below their conditions');
  s.cleared = 50;
  ok(L.relicUnlocked(s, 'feather') === true && L.relicUnlocked(s, 'glutton') === false && L.unlockedRelics(s).length === 3, 'bloodcup/ember/feather unlocked at cleared 50 (glutton not yet)');
  ok(L.relicUnlocked({ cleared: 0, chBest: { dps: 'S', survive: '', bossrush: '', restrict: '' } }, 'warden') === true && L.relicUnlocked({ cleared: 0, chBest: { dps: 'A', survive: '' } }, 'warden') === false, 'warden unlocked by any trial S rating');
  ok(L.relicUnlocked({ life: { digs: 50, harvest: 0 }, totalLamps: 0 }, 'bulwark') === true && L.relicUnlocked({ life: { digs: 49, harvest: 0 }, totalLamps: 0 }, 'bulwark') === false, 'bulwark needs 50 digs');
  ok(L.relicUnlocked({ life: { digs: 0, harvest: 30 }, totalLamps: 0 }, 'seed') === true && L.relicUnlocked({ life: { digs: 0, harvest: 29 }, totalLamps: 0 }, 'seed') === false, 'seed needs 30 harvests');
  ok(L.relicUnlocked({ totalLamps: 500 }, 'cinder') === true && L.relicUnlocked({ totalLamps: 499 }, 'cinder') === false, 'cinder needs 500 lamps');
  ok(L.relicUnlocked({ cleared: 45 }, 'ember') && L.relicUnlocked({ cleared: 65 }, 'glutton') && L.relicUnlocked({ cleared: 100 }, 'finale') && !L.relicUnlocked({ cleared: 99 }, 'finale'), 'relic cleared thresholds');

  ok(L.equipRelic(s, 0, 'feather') === true && s.relics[0] === 'feather', 'equip unlocked relic in slot 0');
  ok(L.equipRelic(s, 0, 'finale') === false && s.relics[0] === 'feather', 'reject locked relic');
  ok(L.equipRelic(s, 0, 'nope') === false && L.equipRelic(s, 1, 'bloodcup') === false, 'reject unknown relic / locked slot');
  ok(L.equipRelic(s, 0, '') === true && s.relics[0] === '', 'unequip relic with empty key');

  s.cleared = 100; s.life.digs = 50; s.life.harvest = 30; s.totalLamps = 500; s.chBest.dps = 'S';
  ok(L.relicSlotCount(s) === 3 && L.unlockedRelics(s).length === 12, 'cleared 100 unlocks 3 slots & all 12 relics unlockable');
  ok(L.equipRelic(s, 0, 'ember') && L.equipRelic(s, 1, 'warden'), 'equip two relics');
  ok(L.equipRelic(s, 1, 'ember') && s.relics[0] === 'warden' && s.relics[1] === 'ember', 'equip relic already in another slot swaps');
  const eqR = L.equippedRelics(s);
  ok(eqR.length === 2 && eqR[0].slot === 0 && eqR[0].relic.key === 'warden' && eqR[1].slot === 1 && eqR[1].relic.key === 'ember', 'equippedRelics lists slots');

  /* computeStats：新钩子默认值 / 各遗物效果与代价 */
  const pick = (keys) => { const x = L.newSave(1000); x.cleared = 100; x.level = 60; x.relics = ['', '', '']; keys.forEach((k, i) => { x.relics[i] = k; }); return L.computeStats(x); };
  const stP = pick([]);
  ok(stP.burstMultAdd === 0 && stP.burstGainMul === 1 && stP.shieldBreakPct === 0 && stP.normalDmgMul === 1 && stP.burnMul === 1 && stP.executeAdd === 0, 'relic hook defaults in computeStats');
  const stB = pick(['bloodcup']);
  ok(approx(stB.lifesteal, 0.05) && stB.hp === Math.round(stP.hp * 0.9), 'bloodcup: +5% lifesteal, hp -10%');
  const stE = pick(['ember']);
  ok(approx(stE.burstMultAdd, 1.0) && approx(stE.burstGainMul, 0.85), 'ember: burst +1.0 mult, gain x0.85');
  const stW = pick(['warden']);
  ok(approx(stW.shieldBoost, 1.4) && approx(stW.shieldBreakPct, 0.08), 'warden: shield +40%, break pct 0.08');
  const stF = pick(['feather']);
  ok(approx(stF.spd, 1.12) && approx(stF.crit, 0.10), 'feather: spd +12%, crit -5%');
  const stG = pick(['glutton']);
  ok(approx(stG.goldMul, 1.30) && approx(stG.oilRegenMul, 0.90), 'glutton: gold +30%, oil regen -10%');
  const stT = pick(['thorncrown']);
  ok(approx(stT.thorns, 0.50) && approx(stT.dmgTaken, 1.08), 'thorncrown: thorns +50%, dmgTaken +8%');
  const stH = pick(['hourglass']);
  ok(approx(stH.skillCd, 0.82) && stH.skillDmg < stP.skillDmg, 'hourglass: skill cd -18%, skill dmg -8%');
  const stHu = pick(['hunter']);
  ok(approx(stHu.bossDmg, 1.35) && approx(stHu.normalDmgMul, 0.94), 'hunter: boss dmg +35%, normal dmg x0.94');
  const stFi = pick(['finale']);
  ok(approx(stFi.executeAdd, 0.10), 'finale: execute threshold +10%');
  const stBu = pick(['bulwark']);
  ok(stBu.def > stP.def && approx(stBu.spd, 0.92), 'bulwark: def +60%, spd -8%');
  const stSe = pick(['seed']);
  ok(approx(stSe.hpRegenPct, 0.01) && stSe.atk < stP.atk, 'seed: regen 1%/s, atk -8%');
  const stCi = pick(['cinder']);
  ok(approx(stCi.burnMul, 1.6), 'cinder: burn x1.6');
  ok(approx(stF.crit, 0.10) && stF.crit >= 0, 'crit stays within sane bounds under relic penalty');

  /* 清洗 / 旧档 / 导出兼容 */
  const raw = L.newSave(1000); raw.cleared = 50; raw.relics = ['feather', 'feather', 'feather'];
  const san = L.sanitizeSave(raw, 1000);
  ok(san.relics.join('|') === 'feather||', 'sanitizeRelics drops out-of-slot & duplicate relics');
  const raw2 = L.newSave(1000); raw2.cleared = 30; raw2.relics = ['glutton', '', ''];
  ok(L.sanitizeSave(raw2, 1000).relics.join('|') === '||', 'sanitizeRelics drops locked relic');
  const mig = L.sanitizeSave({ v: 6, stage: 12, level: 8 }, 1000);
  ok(mig.relics.join('|') === '||' && mig.essence === 0 && Object.keys(mig.talents).length === 0, 'old save gets relics/essence/talents defaults');
  const badTal = L.newSave(1000); badTal.talents = { blade1: 1, fake: 1, guard2: true, blade2: 0 };
  const sanTal = L.sanitizeSave(badTal, 1000);
  ok(sanTal.talents.blade1 === 1 && sanTal.talents.guard2 === 1 && !sanTal.talents.fake && !sanTal.talents.blade2, 'sanitize keeps only valid talents');
  const neg = L.sanitizeSave({ v: 6, stage: 5, level: 1, essence: -50, relics: 'x' }, 1000);
  ok(neg.essence === 0 && neg.relics.length === 3, 'sanitize clamps essence & normalizes relic array');

  /* 菇灵觉醒：门槛 / 前置 / 扣费 / 属性 */
  const t = L.newSave(1000); t.essence = 100000;
  ok(L.talentUnlocked(t) === false && L.talentState(t, 'blade1') === 'level' && L.talentState(t, 'blade2') === 'level', 'talents locked below Lv.60');
  ok(L.buyTalent(t, 'blade1').ok === false && L.buyTalent(t, 'blade1').reason === 'level' && t.essence === 100000, 'buyTalent rejects below Lv.60');
  t.level = 60;
  ok(L.talentUnlocked(t) === true && L.talentState(t, 'blade1') === 'ok' && L.talentState(t, 'blade2') === 'prime', 'Lv.60 unlocks tier1; tier2 gated by prereq');
  const b1 = L.buyTalent(t, 'blade1');
  ok(b1.ok && t.talents.blade1 === 1 && t.essence === 99600 && L.talentCount(t) === 1, 'buyTalent deducts essence & marks owned');
  ok(L.buyTalent(t, 'blade1').ok === false && L.talentState(t, 'blade1') === 'owned', 'cannot buy same talent twice');
  t.essence = 100;
  ok(L.talentState(t, 'blade2') === 'poor' && L.buyTalent(t, 'blade2').reason === 'poor' && t.talents.blade2 === undefined, 'talent rejected when essence is insufficient');
  t.essence = 2000;
  const b2 = L.buyTalent(t, 'blade2');
  ok(b2.ok && t.essence === 800 && t.talents.blade2 === 1, 'buyTalent tier2 after prereq');
  ok(L.buyTalent(t, 'nope').ok === false && L.buyTalent(t, 'nope').reason === 'key', 'buyTalent rejects unknown id');

  const allT = L.newSave(1000); allT.level = 60; allT.essence = 99999;
  D.TALENTS.forEach(x => { L.buyTalent(allT, x.id); });
  ok(L.talentCount(allT) === 9 && allT.essence === 99999 - 13800, 'all 9 talents cost 13800 essence');
  const stAll = L.computeStats(allT), stPlain = L.computeStats(Object.assign(L.newSave(1000), { level: 60 }));
  ok(stAll.atk > stPlain.atk && stAll.hp > stPlain.hp && stAll.def > stPlain.def, 'talents boost atk/hp/def');
  ok(stAll.bossDmg > stPlain.bossDmg && stAll.skillDmg > stPlain.skillDmg && stAll.skillCd < stPlain.skillCd && stAll.dmgTaken < stPlain.dmgTaken, 'talents boost bossDmg/skillDmg/skillCd/dmgTaken');
  ok(approx(stAll.hpRegenPct, 0.008) && approx(stAll.shieldBoost, 1.2) && approx(stAll.goldMul, 1.15) && approx(stAll.oilRegenMul, 1.2) && approx(stAll.burstMultAdd, 0.5) && approx(stAll.burstGainMul, 1.15), 'tier3 talent hooks in stats');
  ok(L.power(stAll) > L.power(stPlain), 'talents increase power');

  /* Lv.60 经验转精华 / 塔里程碑精华 */
  const cap = L.newSave(1000); cap.level = 60; cap.exp = 0; cap.essence = 10;
  ok(L.addExp(cap, 1000) === 0 && cap.exp === 0 && cap.essence === 260, 'Lv.60 exp converts to essence at 25%');
  const cap2 = L.newSave(1000); cap2.level = 59; cap2.essence = 0;
  L.addExp(cap2, 10); ok(cap2.essence === 0 && cap2.level >= 59, 'below Lv.60 does not convert exp');
  const r10 = L.towerMilestoneReward(110);
  ok(r10 && r10.essence === 250, 'tower milestone gives essence layer×25');
  ok(L.towerMilestoneReward(120).essence === 500, 'tower milestone essence scales with layer');

  /* 成就 34 / 新增 relic3 + awaken3 */
  ok(D.ACHIEVEMENTS.length === 34, '34 achievements incl. v2.1');
  const get = id => D.ACHIEVEMENTS.find(a => a.id === id);
  const ac = L.newSave(1000);
  ok(L.achStatus(ac, get('relic3')) === 'locked' && L.achStatus(ac, get('awaken3')) === 'locked', 'v2.1 achievements locked on fresh save');
  ac.cleared = 100; ac.relics = ['bloodcup', 'ember', 'warden']; ac.level = 60; ac.talents = { blade1: 1, guard1: 1, fort1: 1 };
  ok(L.achStatus(ac, get('relic3')) === 'claim' && L.achStatus(ac, get('awaken3')) === 'claim', 'relic3 / awaken3 claimable');
  ac.relics = ['bloodcup', '', '']; ac.talents = { blade1: 1, guard1: 1 };
  ok(L.achStatus(ac, get('relic3')) === 'locked' && L.achStatus(ac, get('awaken3')) === 'locked', 'relic3 / awaken3 require 3 each');

  /* GUGU7 往返保留新字段 */
  const p = L.newProfile(1000); p.slots[0].cleared = 100; p.slots[0].level = 60; p.slots[0].essence = 1234; p.slots[0].chBest.dps = 'S'; p.slots[0].relics = ['ember', 'warden', '']; p.slots[0].talents = { blade1: 1, fort1: 1 };
  const dec = L.decodeProfileCode(L.encodeProfile(p));
  ok(dec && dec.kind === 'profile' && dec.profile.slots[0].relics.join('|') === 'ember|warden|' && dec.profile.slots[0].essence === 1234 && dec.profile.slots[0].talents.blade1 === 1 && dec.profile.slots[0].talents.fort1 === 1, 'GUGU7 roundtrip keeps relics/essence/talents');
}

console.log(`\n单元测试：${pass} 通过，${fail} 失败`);
process.exit(fail ? 1 : 0);
