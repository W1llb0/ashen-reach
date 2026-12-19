// «Восхождение» — инкрементальный режим с вечной прогрессией.
// Принципы из idle-игр и роглайтов:
//  • цены растут экспоненциально (база × рост^уровень), эффект — линейно: каждое улучшение
//    постепенно дорожает быстрее, чем даёт силы, и прокачку приходится распределять;
//  • каждые 10 уровней улучшения — веха (+25% к его эффекту), как в Adventure Capitalist;
//  • ни одна вылазка не проходит зря: пепел дают даже за неудачу (Rogue Legacy, Hades);
//  • рекорды волн открывают механики (лавка, кузня, таинства) — игра «раскрывается» постепенно;
//  • перерождение сбрасывает пепельные улучшения за искры, а искры считаются по корню
//    от заработанного: первые перерождения щедрые, дальше отдача убывает;
//  • костёр копит пепел, пока игрока нет (до 8 часов);
//  • достижения навсегда усиливают героя.
import { store } from './util.js';

const KEY = 'kurgan_ascent';

// ---- Пепельные улучшения (сбрасываются при перерождении) ----
export const ASH_UPGRADES = [
  { id: 'might', name: 'Сила', icon: 'sword', base: 15, g: 1.15, max: 100, per: 0.1, fmt: 'pct', desc: 'урона' },
  { id: 'vigor', name: 'Стойкость', icon: 'heart', base: 12, g: 1.14, max: 100, per: 0.1, fmt: 'pct', desc: 'здоровья' },
  { id: 'haste', name: 'Проворство', icon: 'zap', base: 30, g: 1.17, max: 60, per: 0.04, fmt: 'pct', desc: 'скорости атаки' },
  { id: 'regen', name: 'Живучесть', icon: 'regen', base: 35, g: 1.18, max: 50, per: 0.12, fmt: 'hp', desc: 'HP в сек.' },
  { id: 'guard', name: 'Закалка', icon: 'shield', base: 40, g: 1.2, max: 30, per: 0.01, fmt: 'pct', desc: 'брони' },
  { id: 'greed', name: 'Жадность', icon: 'coin', base: 50, g: 1.22, max: 80, per: 0.08, fmt: 'pct', desc: 'пепла за вылазку' },
  { id: 'magnet', name: 'Притяжение', icon: 'magnet', base: 20, g: 1.2, max: 25, per: 0.08, fmt: 'pct', desc: 'радиуса сбора' },
  { id: 'wisdom', name: 'Учёность', icon: 'star', base: 45, g: 1.2, max: 60, per: 0.05, fmt: 'pct', desc: 'опыта' },
  { id: 'stride', name: 'Поступь', icon: 'wind', base: 60, g: 1.22, max: 25, per: 0.02, fmt: 'pct', desc: 'скорости бега' },
  { id: 'aim', name: 'Меткость', icon: 'target', base: 70, g: 1.22, max: 30, per: 0.01, fmt: 'pct', desc: 'шанса крита' },
  { id: 'purse', name: 'Казна', icon: 'coin', base: 80, g: 1.25, max: 40, per: 10, fmt: 'int', desc: 'золота на старте', needs: 'shop' },
  { id: 'fortune', name: 'Удача', icon: 'clover', base: 120, g: 1.28, max: 30, per: 0.04, fmt: 'pct', desc: 'к редким дарам' },
];

// ---- Открытия: рекорд волны + пепел ----
export const UNLOCKS = [
  { id: 'shop', name: 'Привал у костра', icon: 'flame', wave: 3, cost: 150, desc: 'После волны — лавка Мортимера с диковинами и отваром' },
  { id: 'reroll', name: 'Перебор даров', icon: 'dice', wave: 4, cost: 300, desc: 'Дары за уровень можно перебрасывать за золото' },
  { id: 'forge', name: 'Кузня', icon: 'anvil', wave: 5, cost: 700, desc: 'В лавке появляется кузня оружия, брони и способности', needs: 'shop' },
  { id: 'mythic', name: 'Таинства', icon: 'eye', wave: 8, cost: 2500, desc: 'Среди даров начинают попадаться таинства' },
];

// ---- Герои: открываются за души ----
export const HERO_COST = { spark: 0, vega: 3, chronos: 6, bastion: 10, morra: 15, morten: 25, irven: 40 };

// ---- Искровые улучшения (вечные) ----
export const EMBER_UPGRADES = [
  { id: 'e_power', name: 'Пламя предков', icon: 'flame', base: 1, g: 1.5, max: 50, per: 0.15, fmt: 'xpct', desc: 'к урону' },
  { id: 'e_life', name: 'Сердце очага', icon: 'heart', base: 1, g: 1.5, max: 50, per: 0.15, fmt: 'xpct', desc: 'к здоровью' },
  { id: 'e_ash', name: 'Пепельное наследие', icon: 'coin', base: 1, g: 1.6, max: 50, per: 0.25, fmt: 'xpct', desc: 'к пеплу' },
  { id: 'e_soul', name: 'Ловец душ', icon: 'ghost', base: 2, g: 1.8, max: 20, per: 0.25, fmt: 'xpct', desc: 'к душам' },
  { id: 'e_harvest', name: 'Вечный костёр', icon: 'clock', base: 2, g: 1.7, max: 10, per: 0.5, fmt: 'xpct', desc: 'к пассивному пеплу' },
  { id: 'e_head', name: 'Фора', icon: 'star', base: 3, g: 2, max: 5, per: 1, fmt: 'int', desc: 'дар сразу после 1-й волны' },
  { id: 'e_collect', name: 'Тяга', icon: 'magnet', base: 5, g: 1, max: 1, per: 1, fmt: 'flag', desc: 'кристаллы сами летят к герою в конце волны' },
  { id: 'e_skip', name: 'Тропа ветеранов', icon: 'wind', base: 6, g: 2.5, max: 3, per: 3, fmt: 'int', desc: 'волн пропускается на старте' },
  { id: 'e_cards', name: 'Четвёртый дар', icon: 'split', base: 12, g: 1, max: 1, per: 1, fmt: 'flag', desc: 'выбор из 4 даров вместо 3' },
];

// ---- Достижения: вечные бонусы ----
export const ACHIEVEMENTS = [
  ...[100, 1000, 10000, 100000].map((n, i) => ({ id: 'k' + n, name: `Жнец ${['I', 'II', 'III', 'IV'][i]}`, icon: 'skull', desc: `Убить ${n.toLocaleString('ru')} врагов`, test: (s) => s.kills >= n, bonus: { ash: 0.05 } })),
  ...[5, 10, 15, 20, 25, 30].map((w) => ({ id: 'w' + w, name: `Волна ${w}`, icon: 'tower', desc: `Дожить до ${w}-й волны`, test: (s) => s.bestWave >= w, bonus: { dmg: 0.05 } })),
  ...[1, 5, 20].map((n) => ({ id: 'b' + n, name: `Победитель ${n}`, icon: 'crown', desc: `Сразить боссов: ${n}`, test: (s) => s.bosses >= n, bonus: { hp: 0.05 } })),
  ...[1, 5].map((n) => ({ id: 'r' + n, name: `Феникс ${n}`, icon: 'flame', desc: `Переродиться ${n} раз`, test: (s) => s.rebirths >= n, bonus: { ash: 0.1 } })),
];

const fresh = () => ({
  ash: 0, souls: 0, embers: 0, upg: {}, ember: {}, unlocks: {}, heroes: ['spark'], ach: {},
  bestWave: 0, cycleBest: 0, cycleAsh: 0, totalAsh: 0, rebirths: 0, kills: 0, bosses: 0, runs: 0, lastSeen: Date.now(),
});

export const ascent = {
  s: null,
  load() {
    this.s = Object.assign(fresh(), store.get(KEY, {}) || {});
    return this.s;
  },
  save() {
    store.set(KEY, this.s);
  },
  lvl(id) {
    return (this.s.upg[id] || 0);
  },
  elvl(id) {
    return (this.s.ember[id] || 0);
  },
  unlocked(id) {
    return !!this.s.unlocks[id];
  },
  // веха: каждые 10 уровней +25% к эффекту улучшения
  effect(u, lvl) {
    return u.per * lvl * (1 + 0.25 * Math.floor(lvl / 10));
  },
  cost(u, lvl) {
    return Math.ceil(u.base * Math.pow(u.g, lvl));
  },
  // сколько уровней и за сколько можно купить разом (×1, ×10, максимум)
  bulk(u, lvl, cash, mode) {
    let n = 0, total = 0;
    const want = mode === 'max' ? Infinity : mode;
    while (n < want && lvl + n < u.max) {
      const c = this.cost(u, lvl + n);
      if (total + c > cash) break;
      total += c;
      n++;
    }
    if (n === 0 && lvl < u.max) return { n: 0, total: this.cost(u, lvl) };
    return { n, total };
  },
  achBonus(key) {
    let b = 0;
    for (const a of ACHIEVEMENTS) if (this.s.ach[a.id] && a.bonus[key]) b += a.bonus[key];
    return b;
  },
  ashMult() {
    return (1 + this.effect(ASH_UPGRADES.find((u) => u.id === 'greed'), this.lvl('greed')) + this.achBonus('ash')) * (1 + 0.25 * this.elvl('e_ash'));
  },
  soulMult() {
    return 1 + 0.25 * this.elvl('e_soul');
  },
  // Пассивный пепел костра: растёт с рекордом волны
  harvestRate() {
    const w = Math.max(1, this.s.bestWave);
    return 12 * Math.pow(w, 1.6) * this.ashMult() * (1 + 0.5 * this.elvl('e_harvest'));
  },
  pendingHarvest() {
    const hours = Math.min(8, Math.max(0, (Date.now() - this.s.lastSeen) / 3.6e6));
    return { hours, ash: Math.floor(this.harvestRate() * hours) };
  },
  collectHarvest() {
    const h = this.pendingHarvest();
    this.gain(h.ash);
    this.s.lastSeen = Date.now();
    this.save();
    return h.ash;
  },
  gain(ash) {
    this.s.ash += ash;
    this.s.cycleAsh += ash;
    this.s.totalAsh += ash;
  },
  buy(u, mode) {
    const lvl = this.lvl(u.id);
    const b = this.bulk(u, lvl, this.s.ash, mode);
    if (!b.n) return false;
    this.s.ash -= b.total;
    this.s.upg[u.id] = lvl + b.n;
    this.save();
    return true;
  },
  buyEmber(u) {
    const lvl = this.elvl(u.id);
    if (lvl >= u.max) return false;
    const c = this.cost(u, lvl);
    if (this.s.embers < c) return false;
    this.s.embers -= c;
    this.s.ember[u.id] = lvl + 1;
    this.save();
    return true;
  },
  buyUnlock(u) {
    if (this.unlocked(u.id) || this.s.bestWave < u.wave || this.s.ash < u.cost) return false;
    if (u.needs && !this.unlocked(u.needs)) return false;
    this.s.ash -= u.cost;
    this.s.unlocks[u.id] = true;
    this.save();
    return true;
  },
  buyHero(id) {
    const c = HERO_COST[id];
    if (this.s.heroes.includes(id) || this.s.souls < c) return false;
    this.s.souls -= c;
    this.s.heroes.push(id);
    this.save();
    return true;
  },
  // Искры за перерождение: корень из пепла этого цикла
  rebirthGain() {
    if (this.s.cycleBest < 8) return 0;
    return Math.floor(Math.sqrt(this.s.cycleAsh / 300));
  },
  rebirth() {
    const e = this.rebirthGain();
    if (!e) return 0;
    this.s.embers += e;
    this.s.rebirths++;
    this.s.ash = 0;
    this.s.upg = {};
    this.s.cycleAsh = 0;
    this.s.cycleBest = 0;
    this.checkAch();
    this.save();
    return e;
  },
  checkAch() {
    const got = [];
    for (const a of ACHIEVEMENTS)
      if (!this.s.ach[a.id] && a.test(this.s)) {
        this.s.ach[a.id] = true;
        got.push(a);
      }
    return got;
  },
  // Сила героя в начале вылазки: слабый старт, рост от улучшений, искр и достижений
  applyToPlayer(p) {
    const s = p.s;
    const E = (id) => this.effect(ASH_UPGRADES.find((u) => u.id === id), this.lvl(id));
    const dmgK = 0.42 * (1 + E('might') + this.achBonus('dmg')) * (1 + 0.15 * this.elvl('e_power'));
    const hpK = 0.5 * (1 + E('vigor') + this.achBonus('hp')) * (1 + 0.15 * this.elvl('e_life'));
    p.mods.dmg *= dmgK;
    s.maxHp = Math.round(s.maxHp * hpK);
    p.hp = s.maxHp;
    s.rateMult *= 0.8 * (1 + E('haste'));
    s.regen += E('regen');
    s.armor = Math.min(0.6, s.armor + E('guard'));
    s.magnet += E('magnet');
    s.xpMult *= 0.85 * (1 + E('wisdom'));
    s.speedMult += E('stride');
    s.crit += E('aim');
    s.luck += E('fortune');
    p.noMythic = !this.unlocked('mythic');
    p.noReroll = !this.unlocked('reroll');
    p.cards = this.elvl('e_cards') ? 4 : 3;
  },
  startGold() {
    return this.unlocked('shop') ? Math.round(this.effect(ASH_UPGRADES.find((u) => u.id === 'purse'), this.lvl('purse'))) : 0;
  },
  startWave() {
    return 1 + Math.min(this.elvl('e_skip') * 3, Math.max(0, this.s.bestWave - 3));
  },
  // Итог вылазки: пепел, души, рекорды и новые достижения
  commitRun(run, wave, kills, bosses) {
    const s = this.s;
    this.gain(run.ash);
    s.souls += run.souls;
    s.kills += kills;
    s.bosses += bosses;
    s.runs++;
    const newBest = wave > s.bestWave;
    s.bestWave = Math.max(s.bestWave, wave);
    s.cycleBest = Math.max(s.cycleBest, wave);
    const ach = this.checkAch();
    this.save();
    return { newBest, ach };
  },
};

// Описание эффекта улучшения: «+18% урона»
export function effectText(u, val) {
  if (u.fmt === 'pct') return `+${Math.round(val * 100)}% ${u.desc}`;
  if (u.fmt === 'xpct') return `+${Math.round(val * 100)}% ${u.desc}`;
  if (u.fmt === 'hp') return `+${val.toFixed(1)} ${u.desc}`;
  if (u.fmt === 'flag') return val ? u.desc : '—';
  return `+${Math.round(val)} ${u.desc}`;
}
