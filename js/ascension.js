// «Восхождение» — инкрементальный режим с вечной прогрессией.
// Что взято из лучших idle- и роглайт-игр:
//  • цены растут экспоненциально, а эффект линейно, каждые 10 уровней — веха +25% (Adventure Capitalist);
//  • Древо пепла: четыре ветви, следующий узел открывается после 5 уровней предыдущего (Realm Grinder, NGU);
//  • ни одна вылазка не проходит зря — пепел дают даже за неудачу (Rogue Legacy, Hades);
//  • рекорды открывают механики и героев — игра раскрывается постепенно (Antimatter Dimensions);
//  • перерождение за искры по корню от заработанного: первые щедрые, дальше отдача убывает;
//  • реликвии из склепа за души — коллекция с повторными уровнями (Clicker Heroes, Tap Titans);
//  • испытания с ограничениями и вечной наградой (челленджи Antimatter Dimensions);
//  • жар — добровольная сложность за больший доход (Pact of Punishment из Hades);
//  • подмастерье сам тратит пепел — автоматизация поздней игры;
//  • костёр копит пепел, пока игрока нет; достижения навсегда усиливают героя.
import { store } from './util.js';

const KEY = 'kurgan_ascent';

// ---- Древо пепла: 4 ветви, узлы открываются по цепочке (сбрасывается при перерождении) ----
export const BRANCHES = [
  { id: 'fury', name: 'Ярость', icon: 'sword', color: '#ff6a4a', desc: 'урон и скорость атаки' },
  { id: 'ward', name: 'Твердь', icon: 'shield', color: '#6ab8ff', desc: 'живучесть' },
  { id: 'loot', name: 'Добыча', icon: 'coin', color: '#ffc14a', desc: 'пепел, опыт, души' },
  { id: 'craft', name: 'Мастерство', icon: 'star', color: '#c08aff', desc: 'скорость, удача, способность' },
];

export const ASH_UPGRADES = [
  { id: 'might', br: 'fury', name: 'Сила', icon: 'sword', base: 15, g: 1.15, max: 100, per: 0.1, fmt: 'pct', desc: 'урона' },
  { id: 'haste', br: 'fury', name: 'Проворство', icon: 'zap', base: 30, g: 1.17, max: 60, per: 0.04, fmt: 'pct', desc: 'скорости атаки' },
  { id: 'aim', br: 'fury', name: 'Меткость', icon: 'target', base: 70, g: 1.22, max: 30, per: 0.01, fmt: 'pct', desc: 'шанса крита' },
  { id: 'brutal', br: 'fury', name: 'Жестокость', icon: 'skull', base: 110, g: 1.22, max: 40, per: 0.06, fmt: 'pct', desc: 'урона критов' },
  { id: 'vigor', br: 'ward', name: 'Стойкость', icon: 'heart', base: 12, g: 1.14, max: 100, per: 0.1, fmt: 'pct', desc: 'здоровья' },
  { id: 'regen', br: 'ward', name: 'Живучесть', icon: 'regen', base: 35, g: 1.18, max: 50, per: 0.12, fmt: 'hp', desc: 'HP в сек.' },
  { id: 'guard', br: 'ward', name: 'Закалка', icon: 'shield', base: 40, g: 1.2, max: 30, per: 0.01, fmt: 'pct', desc: 'брони' },
  { id: 'dodge', br: 'ward', name: 'Увёртливость', icon: 'eye', base: 120, g: 1.24, max: 40, per: 0.005, fmt: 'pct1', desc: 'уклонения' },
  { id: 'greed', br: 'loot', name: 'Жадность', icon: 'coin', base: 50, g: 1.22, max: 80, per: 0.08, fmt: 'pct', desc: 'пепла' },
  { id: 'magnet', br: 'loot', name: 'Притяжение', icon: 'magnet', base: 20, g: 1.2, max: 25, per: 0.08, fmt: 'pct', desc: 'радиуса сбора' },
  { id: 'wisdom', br: 'loot', name: 'Учёность', icon: 'star', base: 45, g: 1.2, max: 60, per: 0.05, fmt: 'pct', desc: 'опыта' },
  { id: 'reap', br: 'loot', name: 'Ловля душ', icon: 'ghost', base: 160, g: 1.3, max: 40, per: 0.05, fmt: 'pct', desc: 'душ' },
  { id: 'stride', br: 'craft', name: 'Поступь', icon: 'wind', base: 60, g: 1.22, max: 25, per: 0.02, fmt: 'pct', desc: 'скорости бега' },
  { id: 'fortune', br: 'craft', name: 'Удача', icon: 'clover', base: 120, g: 1.28, max: 30, per: 0.04, fmt: 'pct', desc: 'к редким дарам' },
  { id: 'focus', br: 'craft', name: 'Сосредоточение', icon: 'clock', base: 110, g: 1.25, max: 25, per: 0.02, fmt: 'pct', desc: 'к перезарядке', neg: true },
  { id: 'purse', br: 'craft', name: 'Казна', icon: 'coin', base: 80, g: 1.25, max: 40, per: 10, fmt: 'int', desc: 'золота на старте', needs: 'shop' },
  { id: 'mint', br: 'craft', name: 'Монетный двор', icon: 'coin', base: 90, g: 1.22, max: 40, per: 0.06, fmt: 'pct', desc: 'золота в вылазке', needs: 'shop' },
];
export const NODE_REQ = 5; // столько уровней предыдущего узла открывают следующий

// ---- Открытия: рекорд волны + пепел ----
export const UNLOCKS = [
  { id: 'shop', name: 'Привал у костра', icon: 'flame', wave: 3, cost: 150, desc: 'После каждой волны — лавка Мортимера: диковины и отвар знахаря' },
  { id: 'reroll', name: 'Перебор даров', icon: 'dice', wave: 4, cost: 300, desc: 'Дары за уровень можно перебрасывать за золото' },
  { id: 'forge', name: 'Кузня', icon: 'anvil', wave: 5, cost: 700, desc: 'В лавке появляется кузня оружия, брони и способности', needs: 'shop' },
  { id: 'vault', name: 'Склеп реликвий', icon: 'skull', wave: 6, cost: 900, desc: 'За души можно вскрывать склеп и собирать вечные реликвии' },
  { id: 'trials', name: 'Испытания', icon: 'crown', wave: 7, cost: 1500, desc: 'Особые вылазки с ограничениями и вечной наградой' },
  { id: 'mythic', name: 'Таинства', icon: 'eye', wave: 8, cost: 2500, desc: 'Среди даров начинают попадаться таинства' },
  { id: 'heat', name: 'Жар', icon: 'flame', wave: 10, cost: 5000, desc: 'Можно поднять сложность ради большего пепла' },
];

// ---- Герои: за души ----
export const HERO_COST = { spark: 0, vega: 3, chronos: 6, bastion: 10, morra: 15, morten: 25, irven: 40 };

// ---- Реликвии склепа (вечные, за души) ----
export const RELICS = [
  { id: 'fang', name: 'Клык вампира', icon: 'drop', max: 5, per: 0.02, key: 'lifesteal', fmt: 'pct', desc: 'шанса исцелиться при убийстве' },
  { id: 'storm', name: 'Око бури', icon: 'chain', max: 5, per: 0.03, key: 'chain', fmt: 'pct', desc: 'шанса цепной молнии' },
  { id: 'boot', name: 'Сапог гонца', icon: 'wind', max: 5, per: 0.04, key: 'speed', fmt: 'pct', desc: 'скорости бега' },
  { id: 'seer', name: 'Череп провидца', icon: 'skull', max: 5, per: 0.06, key: 'xp', fmt: 'pct', desc: 'опыта' },
  { id: 'phoenix', name: 'Перо феникса', icon: 'flame', max: 1, per: 1, key: 'revive', fmt: 'flag', desc: 'одно воскрешение за вылазку' },
  { id: 'glass', name: 'Песочные часы', icon: 'hourglass', max: 5, per: 0.04, key: 'cd', fmt: 'pct', desc: 'к перезарядке', neg: true },
  { id: 'horn', name: 'Рог охотника', icon: 'target', max: 5, per: 0.06, key: 'bossDmg', fmt: 'pct', desc: 'урона по элите и боссам' },
  { id: 'ember', name: 'Зерно пепла', icon: 'coin', max: 5, per: 0.08, key: 'ash', fmt: 'pct', desc: 'пепла' },
  { id: 'blood', name: 'Кровавый камень', icon: 'heart', max: 5, per: 0.06, key: 'hp', fmt: 'pct', desc: 'здоровья' },
  { id: 'frost', name: 'Ледяной осколок', icon: 'snow', max: 5, per: 0.03, key: 'frost', fmt: 'pct', desc: 'шанса замедлить' },
  { id: 'golem', name: 'Сердце голема', icon: 'shield', max: 5, per: 0.02, key: 'armor', fmt: 'pct', desc: 'брони' },
  { id: 'coin', name: 'Монета судьбы', icon: 'clover', max: 5, per: 0.06, key: 'luck', fmt: 'pct', desc: 'удачи' },
];

// ---- Испытания: ограничение, цель и вечная награда ----
export const TRIALS = [
  { id: 'glass', name: 'Стеклянная пушка', icon: 'glass', goal: 6, rule: 'Урон ×2, но здоровье ×0.35', reward: '+10% урона навсегда', bonus: { dmg: 0.1 } },
  { id: 'noheal', name: 'Без передышки', icon: 'drop', goal: 5, rule: 'Нет лечения между волнами и регенерации', reward: '+10% здоровья навсегда', bonus: { hp: 0.1 } },
  { id: 'swarm', name: 'Нашествие', icon: 'skull', goal: 6, rule: 'Врагов вдвое больше', reward: '+15% пепла навсегда', bonus: { ash: 0.15 } },
  { id: 'rush', name: 'Бешеный темп', icon: 'wind', goal: 6, rule: 'Враги быстрее на 35%', reward: '+6% скорости бега навсегда', bonus: { speed: 0.06 } },
  { id: 'pauper', name: 'Нищий поход', icon: 'coin', goal: 7, rule: 'Нет лавки и золота', reward: '+1 дар сразу после 1-й волны', bonus: { head: 1 } },
  { id: 'bare', name: 'Голые руки', icon: 'sword', goal: 5, rule: 'Уровни не дают даров', reward: '+20% опыта навсегда', bonus: { xp: 0.2 } },
];

// ---- Искровые улучшения (вечные) ----
export const EMBER_UPGRADES = [
  { id: 'e_power', name: 'Пламя предков', icon: 'flame', base: 1, g: 1.5, max: 50, per: 0.15, fmt: 'xpct', desc: 'к урону' },
  { id: 'e_life', name: 'Сердце очага', icon: 'heart', base: 1, g: 1.5, max: 50, per: 0.15, fmt: 'xpct', desc: 'к здоровью' },
  { id: 'e_ash', name: 'Пепельное наследие', icon: 'coin', base: 1, g: 1.6, max: 50, per: 0.25, fmt: 'xpct', desc: 'к пеплу' },
  { id: 'e_soul', name: 'Ловец душ', icon: 'ghost', base: 2, g: 1.8, max: 20, per: 0.25, fmt: 'xpct', desc: 'к душам' },
  { id: 'e_harvest', name: 'Вечный костёр', icon: 'clock', base: 2, g: 1.7, max: 10, per: 0.5, fmt: 'xpct', desc: 'к пассивному пеплу' },
  { id: 'e_head', name: 'Фора', icon: 'star', base: 3, g: 2, max: 5, per: 1, fmt: 'int', desc: 'дар после 1-й волны' },
  { id: 'e_collect', name: 'Тяга', icon: 'magnet', base: 5, g: 1, max: 1, per: 1, fmt: 'flag', desc: 'кристаллы сами летят к герою в конце волны' },
  { id: 'e_auto', name: 'Подмастерье', icon: 'anvil', base: 8, g: 1, max: 1, per: 1, fmt: 'flag', desc: 'после вылазки сам тратит пепел на дешёвые узлы древа' },
  { id: 'e_skip', name: 'Тропа ветеранов', icon: 'wind', base: 6, g: 2.5, max: 3, per: 3, fmt: 'int', desc: 'волн пропускается на старте' },
  { id: 'e_cards', name: 'Четвёртый дар', icon: 'split', base: 12, g: 1, max: 1, per: 1, fmt: 'flag', desc: 'выбор из 4 даров вместо 3' },
];

// ---- Достижения: вечные бонусы ----
export const ACHIEVEMENTS = [
  ...[100, 1000, 10000, 100000].map((n, i) => ({ id: 'k' + n, name: `Жнец ${['I', 'II', 'III', 'IV'][i]}`, icon: 'skull', desc: `Убить ${n.toLocaleString('ru')} врагов`, test: (s) => s.kills >= n, bonus: { ash: 0.05 } })),
  ...[5, 10, 15, 20, 25, 30].map((w) => ({ id: 'w' + w, name: `Волна ${w}`, icon: 'tower', desc: `Дожить до ${w}-й волны`, test: (s) => s.bestWave >= w, bonus: { dmg: 0.05 } })),
  ...[1, 5, 20].map((n) => ({ id: 'b' + n, name: `Победитель ${n}`, icon: 'crown', desc: `Сразить боссов: ${n}`, test: (s) => s.bosses >= n, bonus: { hp: 0.05 } })),
  ...[1, 5].map((n) => ({ id: 'r' + n, name: `Феникс ${n}`, icon: 'flame', desc: `Переродиться ${n} раз`, test: (s) => s.rebirths >= n, bonus: { ash: 0.1 } })),
  ...[3, 8, 12].map((n) => ({ id: 'rel' + n, name: `Коллекционер ${n}`, icon: 'skull', desc: `Собрать реликвий: ${n}`, test: (s) => Object.keys(s.relics || {}).length >= n, bonus: { hp: 0.05 } })),
  ...[1, 3, 6].map((n) => ({ id: 'tr' + n, name: `Испытуемый ${n}`, icon: 'crown', desc: `Пройти испытаний: ${n}`, test: (s) => Object.keys(s.trials || {}).length >= n, bonus: { dmg: 0.05 } })),
  { id: 'heat5', name: 'Пекло', icon: 'flame', desc: 'Дожить до 10-й волны с жаром 5', test: (s) => (s.heatBest || 0) >= 5, bonus: { ash: 0.2 } },
];

const fresh = () => ({
  ash: 0, souls: 0, embers: 0, upg: {}, ember: {}, unlocks: {}, heroes: ['spark'], ach: {}, relics: {}, trials: {},
  vaultOpens: 0, heat: 0, heatBest: 0, auto: true,
  bestWave: 0, cycleBest: 0, cycleAsh: 0, totalAsh: 0, rebirths: 0, kills: 0, bosses: 0, runs: 0, lastSeen: Date.now(),
});
const byId = (id) => ASH_UPGRADES.find((u) => u.id === id);

export const ascent = {
  s: null,
  trial: null, // испытание текущей вылазки
  load() {
    this.s = Object.assign(fresh(), store.get(KEY, {}) || {});
    return this.s;
  },
  save() {
    store.set(KEY, this.s);
  },
  lvl(id) {
    return this.s.upg[id] || 0;
  },
  elvl(id) {
    return this.s.ember[id] || 0;
  },
  rlvl(id) {
    return this.s.relics[id] || 0;
  },
  unlocked(id) {
    return !!this.s.unlocks[id];
  },
  // веха: каждые 10 уровней +25% к эффекту улучшения
  effect(u, lvl) {
    return u.per * lvl * (1 + 0.25 * Math.floor(lvl / 10));
  },
  E(id) {
    return this.effect(byId(id), this.lvl(id));
  },
  cost(u, lvl) {
    return Math.ceil(u.base * Math.pow(u.g, lvl));
  },
  // узел древа открыт, если предыдущий в ветви прокачан до NODE_REQ
  prevNode(u) {
    const br = ASH_UPGRADES.filter((x) => x.br === u.br);
    const i = br.indexOf(u);
    return i > 0 ? br[i - 1] : null;
  },
  nodeOpen(u) {
    const prev = this.prevNode(u);
    if (prev && this.lvl(prev.id) < NODE_REQ) return false;
    return !u.needs || this.unlocked(u.needs);
  },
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
  // суммарный вечный бонус: достижения, испытания, реликвии
  perm(key) {
    let b = 0;
    for (const a of ACHIEVEMENTS) if (this.s.ach[a.id] && a.bonus[key]) b += a.bonus[key];
    for (const t of TRIALS) if (this.s.trials[t.id] && t.bonus[key]) b += t.bonus[key];
    for (const r of RELICS) if (r.key === key) b += r.per * this.rlvl(r.id);
    return b;
  },
  heatBonus() {
    return this.unlocked('heat') ? this.s.heat : 0;
  },
  ashMult() {
    return (1 + this.E('greed') + this.perm('ash')) * (1 + 0.25 * this.elvl('e_ash')) * (1 + 0.2 * this.heatBonus());
  },
  soulMult() {
    return (1 + 0.25 * this.elvl('e_soul') + this.E('reap')) * (1 + 0.1 * this.heatBonus());
  },
  goldMult() {
    return 1 + this.E('mint');
  },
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
    if (!this.nodeOpen(u)) return false;
    const lvl = this.lvl(u.id);
    const b = this.bulk(u, lvl, this.s.ash, mode);
    if (!b.n) return false;
    this.s.ash -= b.total;
    this.s.upg[u.id] = lvl + b.n;
    this.save();
    return true;
  },
  // подмастерье: тратит пепел на самые дешёвые открытые узлы
  autoSpend() {
    let n = 0;
    for (let k = 0; k < 500; k++) {
      const c = ASH_UPGRADES.filter((u) => this.lvl(u.id) < u.max && this.nodeOpen(u)).map((u) => ({ u, c: this.cost(u, this.lvl(u.id)) })).sort((a, b) => a.c - b.c)[0];
      if (!c || c.c > this.s.ash) break;
      this.s.ash -= c.c;
      this.s.upg[c.u.id] = this.lvl(c.u.id) + 1;
      n++;
    }
    this.save();
    return n;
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
  // Условия открытия — по пунктам, чтобы было видно, чего не хватает
  unlockReqs(u) {
    const reqs = [{ ok: this.s.bestWave >= u.wave, text: `Пройти ${u.wave} волн за одну вылазку`, now: `рекорд: ${this.s.bestWave}`, prog: Math.min(1, this.s.bestWave / u.wave) }];
    if (u.needs) {
      const n = UNLOCKS.find((x) => x.id === u.needs);
      reqs.push({ ok: this.unlocked(u.needs), text: `Сначала открыть «${n.name}»` });
    }
    reqs.push({ ok: this.s.ash >= u.cost, text: `Заплатить ${u.cost.toLocaleString('ru')} пепла`, now: `есть: ${Math.floor(this.s.ash).toLocaleString('ru')}`, prog: Math.min(1, this.s.ash / u.cost) });
    return reqs;
  },
  buyUnlock(u) {
    if (this.unlocked(u.id) || !this.unlockReqs(u).every((r) => r.ok)) return false;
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
  // ---- Склеп реликвий ----
  vaultCost() {
    return 4 + this.s.vaultOpens * 3;
  },
  openVault() {
    const c = this.vaultCost();
    const pool = RELICS.filter((r) => this.rlvl(r.id) < r.max);
    if (!pool.length || this.s.souls < c) return null;
    // новые реликвии выпадают вдвое чаще повторов
    const w = pool.map((r) => (this.rlvl(r.id) ? 1 : 2));
    let x = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
    while ((x -= w[i]) > 0) i++;
    const r = pool[i];
    this.s.souls -= c;
    this.s.vaultOpens++;
    this.s.relics[r.id] = this.rlvl(r.id) + 1;
    this.checkAch();
    this.save();
    return r;
  },
  // ---- Перерождение ----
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
  // ---- Герой в начале вылазки ----
  applyToPlayer(p) {
    const s = p.s, E = (id) => this.E(id);
    const dmgK = 0.42 * (1 + E('might') + this.perm('dmg')) * (1 + 0.15 * this.elvl('e_power'));
    const hpK = 0.5 * (1 + E('vigor') + this.perm('hp')) * (1 + 0.15 * this.elvl('e_life'));
    p.mods.dmg *= dmgK;
    s.maxHp = Math.round(s.maxHp * hpK);
    s.rateMult *= 0.8 * (1 + E('haste'));
    s.regen += E('regen');
    s.armor = Math.min(0.6, s.armor + E('guard') + this.perm('armor'));
    s.dodge = Math.min(0.4, s.dodge + E('dodge'));
    s.magnet += E('magnet');
    s.xpMult *= 0.85 * (1 + E('wisdom') + this.perm('xp'));
    s.speedMult += E('stride') + this.perm('speed');
    s.crit += E('aim');
    s.critMult += E('brutal');
    s.luck += E('fortune') + this.perm('luck');
    s.cdMult *= Math.max(0.4, 1 - E('focus') - this.perm('cd'));
    s.lifesteal += this.perm('lifesteal');
    s.chain += this.perm('chain');
    s.frost += this.perm('frost');
    if (this.rlvl('phoenix')) s.revive += 1;
    p.bossDmg = 1 + this.perm('bossDmg');
    p.noMythic = !this.unlocked('mythic');
    p.noReroll = !this.unlocked('reroll');
    p.cards = this.elvl('e_cards') ? 4 : 3;
    // правила испытания
    const t = this.trial;
    if (t === 'glass') {
      p.mods.dmg *= 2;
      s.maxHp = Math.max(10, Math.round(s.maxHp * 0.35));
    }
    if (t === 'noheal') s.regen = 0;
    p.hp = s.maxHp;
  },
  startGold() {
    if (!this.unlocked('shop') || this.trial === 'pauper') return 0;
    return Math.round(this.E('purse'));
  },
  headStart() {
    return this.elvl('e_head') + this.perm('head');
  },
  startWave() {
    if (this.trial) return 1;
    return 1 + Math.min(this.elvl('e_skip') * 3, Math.max(0, this.s.bestWave - 3));
  },
  // ---- Итог вылазки ----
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
    if (wave >= 10) s.heatBest = Math.max(s.heatBest || 0, this.heatBonus());
    let trialDone = null;
    if (this.trial && wave >= TRIALS.find((t) => t.id === this.trial).goal && !s.trials[this.trial]) {
      s.trials[this.trial] = true;
      trialDone = TRIALS.find((t) => t.id === this.trial);
    }
    const ach = this.checkAch();
    const auto = s.auto && this.elvl('e_auto') ? this.autoSpend() : 0;
    this.save();
    return { newBest, ach, trialDone, auto };
  },
};

// «+18% урона»
export function effectText(u, val) {
  const sign = u.neg ? '−' : '+';
  if (u.fmt === 'pct' || u.fmt === 'xpct') return `${sign}${Math.round(val * 100)}% ${u.desc}`;
  if (u.fmt === 'pct1') return `${sign}${(val * 100).toFixed(1)}% ${u.desc}`;
  if (u.fmt === 'hp') return `+${val.toFixed(1)} ${u.desc}`;
  if (u.fmt === 'flag') return val ? u.desc : '—';
  return `+${Math.round(val)} ${u.desc}`;
}
