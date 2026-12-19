// DOM-интерфейс: меню, выбор героя, HUD, выбор баффов, пауза, итоги забега
import { CHARACTERS, charById } from './characters.js';
import { HeroPreview } from './preview.js';
import { KITS } from './heroes.js';
import { RARITY, upgradeById } from './upgrades.js';
import { TIERS, itemById, itemPrice, rerollPrice } from './shop.js';
import { WEAPON_FAMS, ARMOR_FAMS, famsOf, forgeName, rarityOf, stepDesc, mainFam, LEGEND_AT, MAX_FORGE } from './forge.js';
import { BOSSES } from './enemies.js';
const LINES = {
  greet: ['Живой? Здесь? Как… свежо.', 'Садись к огню, странник. Товар не кусается. Почти.', 'Твои монеты пахнут кровью. Мне нравится.', 'Мёртвые болтливы. А я — нет. Покупай.', 'Ещё жив? Тогда тебе понадобится вот это.'],
  boss: ['Впереди страж. Он не ведает жалости — и ты не ведай.', 'Чую, скоро тяжёлый бой. Запасись получше.'],
  final: ['Последняя ночь, странник. Владыка Предела уже проснулся.', 'Что бы ни случилось дальше — покупай всё. Мёртвым золото ни к чему.'],
  buy: ['Мудрый выбор.', 'Эта вещь служила прежнему хозяину… недолго.', 'Носи с честью. Или умри с ней.', 'Сделка скреплена.', 'Хе-хе. Обращайся ещё.'],
  poor: ['Монет маловато, странник.', 'Мёртвые в долг не дают.', 'Без золота — без товара.'],
  forge: ['Металл помнит руку кузнеца. И руку убийцы.', 'Остынет — и будет злее прежнего.', 'Хорошая закалка. Мертвецы оценят.', 'Вот теперь это оружие, а не железка.'],
  reroll: ['Посмотрим, что ещё завалялось в склепе…', 'Ладно, ладно. Вот другое.', 'Есть у меня кое-что получше…'],
};
const pickLine = (arr) => arr[Math.floor(Math.random() * arr.length)];
const BOSSES_NAMES = { dragon: 'Пепельного Дракона', abyss: 'Владыку Бездны', lich: 'Иерарха Тлена' };
import { icon } from './icons.js';
import { audio } from './audio.js';
import { input } from './input.js';
import { formatTime, formatNum, store } from './util.js';
import { ascent, ASH_UPGRADES, EMBER_UPGRADES, UNLOCKS, ACHIEVEMENTS, HERO_COST, BRANCHES, RELICS, TRIALS, NODE_REQ, OMENS, effectText } from './ascension.js';
import { fullscreen } from './fullscreen.js';

const $ = (sel, root = document) => root.querySelector(sel);
// Числа в описаниях выделяются: «+12%», «×2», «3 сек.» читаются с одного взгляда
const rich = (t) => String(t).replace(/([+−\-×]?\d+(?:[.,]\d+)?(?:\s?%|\s?сек\.|\s?HP)?)/g, '<b class="n">$1</b>');

export class UI {
  constructor() {
    this.game = null;
    this.selected = store.get('kurgan_lastChar', 'spark');
    this.weaponSel = store.get('kurgan_weapons', {}) || {};
    this.screens = {};
    this.hudCache = {};
    this.previewRaf = 0;
    this.levelChoices = null;
  }

  init(game) {
    this.game = game;
    this.hud = $('#hud');
    this.buildMenu();
    this.buildSelect();
    this.screens.levelup = $('#screen-levelup');
    this.screens.pause = $('#screen-pause');
    this.screens.over = $('#screen-over');
    this.screens.help = $('#screen-help');
    this.screens.shop = $('#screen-shop');
    this.screens.ascent = $('#screen-ascent');
    this.screens.fsios = $('#screen-fsios');
    this.buildHelp();
    this.gameChrome();
    ascent.load();
    this.ascTab = 'home';
    this.buyMode = 1;

    $('#abilityBtn').addEventListener('click', () => {
      input.abilityTouch = true;
    });
    $('#abilityBtn').addEventListener('touchstart', (e) => {
      input.abilityTouch = true;
      e.preventDefault();
    }, { passive: false });
    $('#pauseBtn').addEventListener('click', () => game.pause());
    $('#pauseBtn').innerHTML = icon('pause', 18);
    $('#killsIcon').innerHTML = icon('skull', 18);
    $('#goldIcon').innerHTML = icon('coin', 18);
    $('#muteBtn').addEventListener('click', () => this.click(() => this.toggleMute()));
    this.refreshMute();

    // глобальные горячие клавиши для меню
    window.addEventListener('keydown', (e) => this.onKey(e));
    // звук наведения на кнопки
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest && e.target.closest('button, .card, .hero')) audio.play('hover');
    });
    document.addEventListener('pointerdown', () => audio.init(), { once: false });

    this.show('menu');
  }

  show(name) {
    for (const [k, el] of Object.entries(this.screens)) el.classList.toggle('visible', k === name);
    this.current = name;
    if (name === 'select' || name === 'ascent') this.startPreview();
    else this.stopPreview();
  }

  hideAll() {
    for (const el of Object.values(this.screens)) el.classList.remove('visible');
    this.current = null;
    this.stopPreview();
  }

  onKey(e) {
    const g = this.game;
    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }
    if (this.current === 'menu' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.click(() => this.show('select'));
    } else if (this.current === 'select') {
      const idx = CHARACTERS.findIndex((c) => c.id === this.selected);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.selectHero(CHARACTERS[(idx + 1) % CHARACTERS.length].id);
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.selectHero(CHARACTERS[(idx + CHARACTERS.length - 1) % CHARACTERS.length].id);
      if (/^Digit[1-5]$/.test(e.code)) this.selectHero(CHARACTERS[+e.code.slice(5) - 1].id);
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startRun();
      }
      if (e.code === 'Escape') this.show('menu');
    } else if (this.current === 'levelup' && this.levelChoices) {
      if (/^Digit[1-3]$/.test(e.code)) {
        const i = +e.code.slice(5) - 1;
        if (this.levelChoices[i]) this.pick(i);
      }
      if (e.code === 'KeyR') this.doReroll();
    } else if (this.current === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) {
      if (this.pauseOpenedAt && performance.now() - this.pauseOpenedAt > 150) g.resume();
    } else if (this.current === 'over' && e.code === 'Enter') {
      this.startRun();
    } else if (this.current === 'shop' && e.code === 'Enter') {
      g.leaveShop();
    } else if (this.current === 'help' && e.code === 'Escape') {
      this.show('menu');
    }
  }

  // Игровые детали: золотые уголки у всех рамок и звук при наведении на кнопки
  gameChrome() {
    const corners = (root) =>
      root.querySelectorAll('.panel:not([data-fc]), .frame:not([data-fc])').forEach((p) => {
        p.dataset.fc = 1;
        for (const c of ['tl', 'tr', 'bl', 'br']) {
          const sp = document.createElement('span');
          sp.className = 'fc ' + c;
          p.appendChild(sp);
        }
      });
    const mo = new MutationObserver((list) => {
      for (const m of list) if (m.target.nodeType === 1) corners(m.target);
    });
    for (const el of Object.values(this.screens)) {
      corners(el);
      mo.observe(el, { childList: true, subtree: true });
    }
    let last = 0, lastEl = null;
    document.addEventListener('pointerover', (e) => {
      const b = e.target.closest && e.target.closest('button');
      if (!b || b === lastEl || b.disabled || e.pointerType === 'touch') return;
      lastEl = b;
      const now = performance.now();
      if (now - last > 70) {
        last = now;
        audio.play('hover');
      }
    });
  }

  click(fn) {
    audio.init();
    audio.play('ui');
    fn();
  }

  // ---------- Главное меню ----------
  buildMenu() {
    const el = $('#screen-menu');
    this.screens.menu = el;
    el.innerHTML = `
      <div class="menu-wrap">
        <div class="logo">
          <div class="logo-emblem">${icon('skull', 44, 1.4)}</div>
          <div class="logo-kicker">roguelike · bullet hell</div>
          <h1 class="logo-title">Пепельный Предел</h1>
          <div class="ornament"></div>
          <div class="logo-sub">Древнее зло пробудилось среди пепла и могил. Выстой двадцать волн нежити и сразись с Владыкой Предела.</div>
        </div>
        <div class="menu-buttons">
          <button class="btn btn-primary" data-act="play">${icon('sword', 20)} Начать поход</button>
          <button class="btn btn-asc" data-act="ascent">${icon('tower', 20)} Восхождение <em>вечная прогрессия</em></button>
          <button class="btn" data-act="help">${icon('eye', 20)} Наставление</button>
          <div class="menu-row">
            <button class="btn btn-ghost" data-act="sound">${icon('sound', 20)} <span class="sound-label"></span></button>
            <button class="btn btn-ghost fs-btn" data-act="fs">${icon('expand', 20)} Весь экран</button>
          </div>
        </div>
        <div class="menu-records"></div>
      </div>
      <div class="menu-foot">WASD — движение · стрельба автоматическая · Space — способность · Shift — фокус · M — звук</div>`;
    el.querySelector('[data-act=play]').onclick = () => this.click(() => this.show('select'));
    el.querySelector('[data-act=help]').onclick = () => this.click(() => this.show('help'));
    el.querySelector('[data-act=ascent]').onclick = () => this.click(() => this.openAscent());
    el.querySelector('[data-act=fs]').onclick = () => this.click(() => this.toggleFullscreen());
    // на телефоне, запущенном с экрана «Домой», кнопка не нужна
    if (fullscreen.standalone()) el.querySelector('[data-act=fs]').classList.add('hidden');
    el.querySelector('[data-act=sound]').onclick = () =>
      this.click(() => this.toggleMute());
    this.refreshMenu();
  }

  refreshMenu() {
    if (this.screens.menu) this.refreshMute();
    const rec = this.game.records;
    let best = null;
    for (const [id, r] of Object.entries(rec)) if (!best || r.score > best.r.score) best = { id, r };
    const total = Object.values(rec).reduce((a, r) => a + (r.runs || 0), 0);
    $('.menu-records', this.screens.menu).innerHTML = best
      ? `<div class="rec-chip">${icon('crown', 16)} Слава: <b>${formatNum(best.r.score)}</b> · ${charById(best.id).name}</div>
         <div class="rec-chip">${icon('skull', 16)} Лучшая волна: <b>${Math.max(...Object.values(rec).map((r) => r.wave || 0))} / 20</b></div>
         <div class="rec-chip">${icon('dice', 16)} Походов: <b>${total}</b> · побед: <b>${Object.values(rec).reduce((a, r) => a + (r.wins || 0), 0)}</b></div>`
      : `<div class="rec-chip">${icon('star', 16)} Первый поход ещё впереди</div>`;
  }

  toggleMute() {
    const s = this.game.settings;
    s.muted = !s.muted;
    this.game.saveSettings();
    audio.init();
    this.applyAudio();
    this.refreshMute();
    this.toast(s.muted ? 'Звук выключен' : 'Звук включён', '#e8c060');
  }

  refreshMute() {
    const m = this.game.settings.muted;
    const b = $('#muteBtn');
    if (b) {
      b.innerHTML = icon(m ? 'mute' : 'sound', 18);
      b.classList.toggle('off', m);
      b.title = m ? 'Включить звук (M)' : 'Выключить звук (M)';
    }
    const lbl = this.screens.menu && $('.sound-label', this.screens.menu);
    if (lbl) lbl.textContent = m ? 'Звук: выкл' : 'Звук: вкл';
    const mi = this.screens.menu && $('[data-act=sound] .ico', this.screens.menu);
    if (mi) mi.outerHTML = icon(m ? 'mute' : 'sound', 20);
  }

  applyAudio() {
    const s = this.game.settings;
    audio.setSfxVolume(s.sfx);
    audio.setMusicVolume(s.music);
    audio.setMusic(s.music > 0);
    audio.setMuted(!!s.muted);
  }

  // ---------- Помощь ----------
  buildHelp() {
    const el = this.screens.help;
    el.innerHTML = `
      <div class="panel help-panel">
        <h2>Наставление</h2>
        <div class="help-grid">
          <div class="help-item">${icon('wind', 26)}<div><b>Движение</b><span>WASD / стрелки. На телефоне — джойстик в любом месте экрана.</span></div></div>
          <div class="help-item">${icon('target', 26)}<div><b>Стрельба</b><span>Полностью автоматическая: герой сам целится в ближайшего врага, а босса бьёт в первую очередь. Тебе остаётся уклоняться.</span></div></div>
          <div class="help-item">${icon('burst', 26)}<div><b>Способность</b><span>Space, E или ПКМ. У каждого героя своя, с перезарядкой.</span></div></div>
          <div class="help-item">${icon('eye', 26)}<div><b>Фокус</b><span>Удерживай Shift: медленнее движение и видно уязвимое место — крошечную точку в центре героя.</span></div></div>
          <div class="help-item">${icon('star', 26)}<div><b>Опыт и золото</b><span>Самоцветы павших дают опыт и золото. Золото тратится в лавке на артефакты. Враги в золотом ореоле роняют ларцы.</span></div></div>
          <div class="help-item">${icon('dice', 26)}<div><b>Волны</b><span>20 волн, каждая сложнее и приводит новых врагов. После волны — выбор даров за набранные уровни, затем лавка торговца.</span></div></div>
          <div class="help-item">${icon('crown', 26)}<div><b>Боссы</b><span>На 10-й и 15-й волне — мини-боссы, на 20-й — один из трёх Владык Предела, у каждого свои приёмы. Красные круги и линии на земле — места будущих ударов: уходи из них.</span></div></div>
          <div class="help-item">${icon('pause', 26)}<div><b>Пауза и звук</b><span>Esc или P — пауза: там описание героя, даров и артефактов, настройки. M — выключить звук.</span></div></div>
        </div>
        <button class="btn btn-primary" data-act="back">Ясно</button>
      </div>`;
    el.querySelector('[data-act=back]').onclick = () => this.click(() => this.show('menu'));
  }

  // ---------- Выбор героя ----------
  buildSelect() {
    const el = $('#screen-select');
    this.screens.select = el;
    this.selTab = this.selTab || 'weapon';
    el.innerHTML = `
      <div class="sel">
        <div class="sel-top">
          <button class="btn btn-ghost btn-sm" data-act="back">← Назад</button>
          <div class="sel-title"><div class="lu-kicker">Пепельный Предел</div><h2>Выбор героя</h2></div>
          <div class="sel-spacer"></div>
        </div>
        <div class="sel-main">
          <div class="sel-stage">
            <div class="stage-floor"></div>
            <div class="hd-preview"></div>
            <div class="stage-name"></div>
          </div>
          <div class="sel-panel panel"></div>
        </div>
        <div class="sel-bottom">
          <div class="heroes"></div>
          <button class="btn btn-primary sel-go" data-act="start">${icon('sword', 22)} В бой</button>
        </div>
      </div>`;
    el.querySelector('[data-act=back]').onclick = () => this.click(() => this.show('menu'));
    el.querySelector('[data-act=start]').onclick = () => this.startRun();
    const list = $('.heroes', el);
    list.innerHTML = CHARACTERS.map(
      (c, i) => `
      <button class="hero" data-id="${c.id}" style="--c:${c.color};--c2:${c.color2}">
        <span class="hero-key">${i + 1}</span>
        <img class="hero-img" alt="" />
        <span class="hero-name">${c.name}</span>
      </button>`
    ).join('');
    list.querySelectorAll('.hero').forEach((b) => {
      b.onclick = () => {
        if (this.selected === b.dataset.id) this.startRun();
        else this.selectHero(b.dataset.id);
      };
    });
    this.selectHero(this.selected, true);
  }

  selectHero(id, silent = false) {
    this.selected = id;
    if (!silent) audio.play('ui');
    const el = this.screens.select;
    el.querySelectorAll('.hero').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
    const c = charById(id);
    const wid = this.weaponOf(id);
    const rec = this.game.records[id];
    // портреты оружия рисуются до карточек, чтобы сразу попасть в разметку
    if (this.preview) {
      if (!this.weaponThumbs) this.weaponThumbs = {};
      if (!this.weaponThumbs[id]) this.weaponThumbs[id] = this.preview.weaponThumbs(id);
    }
    const bar = (label, v) => `<div class="stat"><span>${label}</span><div class="pips">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= v ? 'on' : ''}"></i>`).join('')}</div></div>`;
    el.querySelector('.sel').style.setProperty('--c', c.color);
    el.querySelector('.sel').style.setProperty('--c2', c.color2);
    $('.stage-name', el).innerHTML = `
      <div class="hd-title">${c.title}</div>
      <h3>${c.name}</h3>
      <div class="sel-role">${c.role}</div>
      <div class="stats">${bar('Здоровье', c.stats.hp)}${bar('Скорость', c.stats.speed)}${bar('Урон', c.stats.damage)}${bar('Сложность', c.stats.difficulty)}</div>`;
    const tabs = [['weapon', 'sword', 'Оружие'], ['skills', 'burst', 'Умения'], ['paths', 'split', 'Пути'], ['lore', 'book', 'История']];
    let body = '';
    if (this.selTab === 'weapon') body = `<div class="weapon-pick">${c.weapons.map((w) => this.weaponCard(c, w, w.id === wid)).join('')}</div>`;
    else if (this.selTab === 'skills')
      body = `<div class="hd-abilities two">
        <div class="ab">${icon('star', 24)}<div><small>Особенность</small><b>${c.passive.name}</b><span>${c.passive.desc}</span></div></div>
        <div class="ab ab-main">${icon(c.ability.icon, 24)}<div><small>Способность · ${c.ability.cd} сек.</small><b>${c.ability.name}</b><span>${c.ability.desc}</span></div></div>
      </div>`;
    else if (this.selTab === 'paths') body = `<p class="sel-note">За уровни герой получает дары. Дары одного пути складываются в билд, а после двух даров открывается его вершина.</p><div class="branches">${c.branches.map((b) => `<div class="branch">${icon(b.icon, 22)}<div><b>${b.name}</b><span>${b.desc}</span></div></div>`).join('')}</div>`;
    else body = `<p class="hd-lore">${c.lore}</p><div class="sel-rec">${rec ? `${icon('crown', 16)} Слава: <b>${formatNum(rec.score)}</b> · волна ${rec.wave || 0}/20${rec.wins ? ` · побед: ${rec.wins}` : ''}` : `${icon('star', 16)} Этим героем ещё не играли`}</div>`;
    $('.sel-panel', el).innerHTML = `
      <div class="tabs sel-tabs">${tabs.map(([k, ic, n]) => `<button class="tab ${this.selTab === k ? 'on' : ''}" data-stab="${k}">${icon(ic, 16)}<span>${n}</span></button>`).join('')}</div>
      <div class="sel-body">${body}</div>`;
    el.querySelectorAll('[data-stab]').forEach((b) => (b.onclick = () => this.click(() => {
      this.selTab = b.dataset.stab;
      this.selectHero(id, true);
    })));
    el.querySelectorAll('.wpn').forEach((b) => (b.onclick = () => {
      if (b.dataset.w === this.weaponOf(id)) return;
      this.weaponSel[id] = b.dataset.w;
      store.set('kurgan_weapons', this.weaponSel);
      audio.play('ui');
      el.querySelectorAll('.wpn').forEach((x) => x.classList.toggle('on', x === b));
      if (this.preview) this.preview.select(id, b.dataset.w, false);
    }));
    if (this.preview) {
      $('.hd-preview', el).appendChild(this.preview.canvas);
      if (!silent || this.preview.currentId !== id) this.preview.select(id, wid);
    }
  }

  weaponCard(c, w, on) {
    const thumbs = this.weaponThumbs && this.weaponThumbs[c.id];
    const names = ['Урон', 'Скорость', 'Дальность', 'Охват'];
    const bars = w.bars.map((v, i) => `<div class="wbar"><span>${names[i]}</span><div class="wbar-track">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= v ? 'on' : ''}"></i>`).join('')}</div></div>`).join('');
    return `<button class="wpn ${on ? 'on' : ''}" data-w="${w.id}">
      <div class="wpn-art">${thumbs ? `<img src="${thumbs[w.id]}" alt="" />` : ''}<span class="wpn-ico">${icon(w.icon, 18)}</span><span class="wpn-check">${icon('star', 12)} Выбрано</span></div>
      <div class="wpn-body">
        <span class="wpn-style">${w.style}</span>
        <b>${w.name}</b>
        <div class="wbars">${bars}</div>
        <p>${w.desc}</p>
      </div>
    </button>`;
  }

  weaponOf(id) {
    const c = charById(id);
    const w = this.weaponSel[id];
    return c.weapons.some((x) => x.id === w) ? w : c.weapons[0].id;
  }

  // Вызывается после загрузки моделей: портреты для карточек и 3D-превью
  initPreview() {
    this.preview = new HeroPreview();
    const thumbs = (this.heroThumbs = this.preview.thumbnails(CHARACTERS.map((c) => c.id)));
    this.screens.select.querySelectorAll('.hero').forEach((b) => {
      b.querySelector('.hero-img').src = thumbs[b.dataset.id];
    });
    this.selectHero(this.selected, true);
  }

  // Полный экран: Fullscreen API, а на iPhone — подсказка про экран «Домой»
  toggleFullscreen() {
    if (fullscreen.supported()) return fullscreen.toggle();
    this.showFsHint();
  }

  autoFullscreen() {
    if (fullscreen.mobile() && fullscreen.supported() && !fullscreen.active() && this.game.settings.autoFs !== false) fullscreen.enter();
  }

  showFsHint() {
    const el = this.screens.fsios;
    el.innerHTML = `
      <div class="panel fs-panel">
        <div class="lu-kicker">iPhone и iPad</div>
        <h2>Игра на весь экран</h2>
        <p class="fs-lead">Safari не разворачивает сайты кнопкой, но игру можно поставить как приложение — тогда она открывается без панелей браузера.</p>
        <ol class="fs-steps">
          <li>${icon('expand', 20)}<span>Нажми <b>«Поделиться»</b> внизу экрана Safari</span></li>
          <li>${icon('plus', 20)}<span>Выбери <b>«На экран «Домой»»</b></span></li>
          <li>${icon('star', 20)}<span>Запускай игру с иконки — она откроется на весь экран</span></li>
        </ol>
        <button class="btn btn-primary" data-act="ok">Понятно</button>
      </div>`;
    el.querySelector('[data-act=ok]').onclick = () => this.click(() => this.show(this.fsBack || 'menu'));
    this.fsBack = this.current || 'menu';
    this.show('fsios');
  }

  startRun() {
    this.autoFullscreen();
    audio.init();
    store.set('kurgan_lastChar', this.selected);
    this.applyAudio();
    audio.play('select');
    this.hideAll();
    this.game.start(this.selected, this.weaponOf(this.selected));
  }

  startPreview() {
    if (this.previewRaf || !this.preview) return;
    let last = performance.now();
    const loop = (ts) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      this.preview.frame(dt);
      this.previewRaf = requestAnimationFrame(loop);
    };
    this.previewRaf = requestAnimationFrame(loop);
  }

  stopPreview() {
    cancelAnimationFrame(this.previewRaf);
    this.previewRaf = 0;
  }

  // ---------- HUD ----------
  onRunStart(g) {
    this.hud.classList.remove('hidden');
    const c = g.player.char;
    this.hud.style.setProperty('--c', c.color);
    this.hud.style.setProperty('--c2', c.color2);
    $('#abilityIcon').innerHTML = icon(c.ability.icon, 28);
    $('#abilityName').textContent = c.ability.name;
    const asc = g.mode === 'ascent';
    $('#killsIcon').innerHTML = icon(asc ? 'flame' : 'skull', 18);
    $('#kills').parentElement.classList.toggle('ash-chip', asc);
    this.hudCache = {};
    this.hideBoss();
    this.refreshUpgrades(g);
    $('#toasts').innerHTML = '';
  }

  set(key, val, fn) {
    if (this.hudCache[key] === val) return;
    this.hudCache[key] = val;
    fn(val);
  }

  updateHud(g) {
    if (g.state === 'menu' || !g.player) return;
    const p = g.player;
    const hpPct = Math.max(0, p.hp / p.s.maxHp);
    this.set('hp', Math.round(hpPct * 1000), () => {
      $('#hpFill').style.width = hpPct * 100 + '%';
      $('#hpGhost').style.width = hpPct * 100 + '%';
      this.hud.classList.toggle('low-hp', hpPct < 0.3);
    });
    this.set('hpText', `${Math.ceil(p.hp)} / ${Math.round(p.s.maxHp)}`, (v) => ($('#hpText').textContent = v));
    this.set('xp', Math.round((p.xp / p.xpNext) * 500), (v) => ($('#xpFill').style.width = v / 5 + '%'));
    this.set('lvl', p.level, (v) => {
      $('#lvl').textContent = v;
      $('#lvlBadge').classList.remove('pop');
      void $('#lvlBadge').offsetWidth;
      $('#lvlBadge').classList.add('pop');
    });
    let tl;
    if (g.wavePhase !== 'fight') tl = '✦';
    else if (!isFinite(g.waveDur)) tl = 'БОСС';
    else tl = String(Math.max(0, Math.ceil(g.waveDur - g.waveT)));
    this.set('time', tl, (v) => {
      $('#timer').textContent = v;
      $('#timer').classList.toggle('urgent', /^\d+$/.test(v) && +v <= 5);
    });
    this.set('wave', g.wave + (g.endless ? 'e' : ''), () => ($('#waveLabel').textContent = g.endless ? `Волна ${g.wave} · бесконечность` : `Волна ${g.wave} / 20`));
    const evs = g.event ? g.event.status : '';
    this.set('event', evs + (g.event && g.event.out ? '!' : ''), () => {
      const ei = $('#eventInfo');
      ei.textContent = evs;
      ei.classList.toggle('hidden', !evs);
      ei.classList.toggle('alarm', !!(g.event && g.event.out));
    });
    this.set('gold', g.gold, (v) => ($('#gold').textContent = formatNum(v)));
    this.set('pend', g.pendingLevels + g.pendingChests, (v) => {
      const b = $('#lvlBadge');
      b.dataset.pending = v > 0 ? '+' + v : '';
    });
    // в «Восхождении» вместо убийств — пепел вылазки и множитель серии
    const cm = g.mode === 'ascent' ? g.comboMult() : 1;
    const killV = g.mode === 'ascent' ? formatNum(g.run.ash) + (cm > 1.15 ? ` ×${cm.toFixed(1)}` : '') : formatNum(g.stats.kills);
    this.set('kills', killV, (v) => {
      $('#kills').textContent = v;
      $('#kills').parentElement.classList.toggle('combo', cm > 1.15);
    });
    this.set('shield', p.shield ? 1 : p.s.shieldCd ? 0 : -1, (v) => {
      $('#shieldPip').className = 'shield-pip ' + (v === 1 ? 'on' : v === 0 ? 'off' : 'none');
    });
    const cdPct = p.abilityCd > 0 ? p.abilityCd / p.abilityMax : 0;
    this.set('cd', Math.round(cdPct * 100), (v) => {
      $('#ability').style.setProperty('--cd', v / 100);
      $('#ability').classList.toggle('ready', v === 0);
    });
    this.set('cdText', p.abilityCd > 0 ? Math.ceil(p.abilityCd) : '', (v) => ($('#abilityCd').textContent = v));
    const res = KITS[p.char.id].resource(p, g);
    this.set('res', Math.round(res.v * 60) + res.label + (res.active ? 1 : 0), () => {
      $('#resFill').style.width = Math.max(0, Math.min(1, res.v)) * 100 + '%';
      $('#resFill').style.background = res.color;
      $('#resLabel').textContent = res.label;
      $('#res').classList.toggle('active', !!res.active);
    });
  }

  refreshUpgrades(g) {
    const p = g.player;
    const box = $('#upgrades');
    const items = Object.entries(p.upg).map(([id, n]) => {
      const u = upgradeById(id);
      const last = [...p.upgList].reverse().find((c) => c.up.id === id);
      const col = last ? last.rarity.color : '#fff';
      return `<div class="upg" style="--r:${col}" title="${u.name}">${icon(u.icon, 18)}${n > 1 ? `<b>${n}</b>` : ''}</div>`;
    });
    box.innerHTML = items.join('');
  }

  toast(text, color = '#fff') {
    const box = $('#toasts');
    const t = document.createElement('div');
    t.className = 'toast';
    t.style.setProperty('--c', color);
    t.textContent = text;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2800);
  }

  showBoss(b) {
    const el = $('#bossbar');
    el.classList.remove('hidden');
    el.style.setProperty('--c', b.bossDef.color);
    el.style.setProperty('--c2', b.bossDef.color2);
    $('#bossName').textContent = b.bossDef.name;
    $('#bossFill').style.width = '100%';
    const warn = $('#bossWarn');
    warn.innerHTML = `<div class="warn-line">${b.bossDef.title}</div><div class="warn-name">${b.bossDef.name}</div>`;
    warn.style.setProperty('--c', b.bossDef.color);
    warn.classList.remove('show');
    void warn.offsetWidth;
    warn.classList.add('show');
  }
  waveBanner(n, total, sub, boss, event) {
    const warn = $('#bossWarn');
    warn.innerHTML = `<div class="warn-line">${event ? 'Особая волна' : boss ? (n === total ? 'Последняя волна' : 'Испытание') : 'Новая волна'}</div><div class="warn-name">Волна ${n}</div><div class="warn-sub">${sub}</div>`;
    warn.style.setProperty('--c', boss ? '#ff5a3a' : '#e8c060');
    warn.classList.remove('show');
    void warn.offsetWidth;
    warn.classList.add('show');
  }

  updateBoss(b) {
    const pct = Math.max(0, b.hp / b.maxHp) * 100;
    $('#bossFill').style.width = pct + '%';
  }
  hideBoss() {
    $('#bossbar').classList.add('hidden');
  }

  // ---------- Выбор баффа ----------
  showLevelUp(g, choices, isChest) {
    this.levelChoices = choices;
    this.levelIsChest = isChest;
    const el = this.screens.levelup;
    const p = g.player;
    el.innerHTML = `
      <div class="lu-wrap ${isChest ? 'chest' : ''}">
        <div class="lu-head">
          <div class="lu-kicker">${isChest ? 'Трофей элиты' : 'Новый уровень'}${g.pendingLevels > 1 && !isChest ? ` · осталось ${g.pendingLevels}` : ''}</div>
          <h2>${isChest ? 'Сундук с сокровищем' : `Уровень ${p.level - g.pendingLevels + 1}`}</h2>
          <div class="ornament"></div>
          <div class="lu-sub">Выбери один дар</div>
        </div>
        <div class="cards"></div>
        <div class="lu-foot">
          ${p.noReroll ? '' : `<button class="btn btn-ghost btn-sm" data-act="reroll">${this.rerollLabel(g)}</button>`}
        </div>
      </div>`;
    this.renderCards(choices);
    const rr = el.querySelector('[data-act=reroll]');
    if (rr) rr.onclick = () => this.doReroll();
    this.show('levelup');
  }

  renderCards(choices) {
    const el = this.screens.levelup;
    const p = this.game.player;
    const box = $('.cards', el);
    box.innerHTML = choices
      .map((c, i) => {
        const u = c.up;
        const have = p.upg[u.id] || 0;
        return `
        <button class="card r-${c.rarity.id}" style="--r:${c.rarity.color};--d:${i * 70}ms" data-i="${i}">
          <span class="card-key">${i + 1}</span>
          <span class="card-rarity">${c.rarity.name}</span>
          <span class="card-icon">${icon(u.icon, 40, 1.8)}</span>
          <span class="card-name">${u.name}</span>
          <span class="card-tag">${u.cap ? '★ Вершина пути · ' : ''}${u.tag}${have ? ` · есть ×${have}` : ''}</span>
          <span class="card-desc">${rich(u.desc(c.mult, p))}</span>
        </button>`;
      })
      .join('');
    box.querySelectorAll('.card').forEach((b) => (b.onclick = () => this.pick(+b.dataset.i)));
    // защита от случайного клика сразу после появления
    this.cardsReadyAt = performance.now() + 350;
  }

  pick(i) {
    if (performance.now() < this.cardsReadyAt) return;
    const c = this.levelChoices && this.levelChoices[i];
    if (!c) return;
    const card = this.screens.levelup.querySelector(`.card[data-i="${i}"]`);
    if (card) card.classList.add('picked');
    const choices = this.levelChoices;
    this.levelChoices = null;
    setTimeout(() => this.game.pickChoice(choices[i], this.levelIsChest), 160);
  }

  doReroll() {
    if (!this.levelChoices || this.game.player.noReroll) return;
    const nc = this.game.reroll(this.levelIsChest);
    if (!nc) return;
    this.levelChoices = nc;
    this.renderCards(nc);
    this.cardsReadyAt = performance.now() + 150;
    this.screens.levelup.querySelector('[data-act=reroll]').outerHTML = `<button class="btn btn-ghost btn-sm" data-act="reroll">${this.rerollLabel(this.game)}</button>`;
    this.screens.levelup.querySelector('[data-act=reroll]').onclick = () => this.doReroll();
  }

  rerollLabel(g) {
    const price = g.choiceRerollPrice();
    return `${icon('dice', 18)} Перебросить · ${icon('coin', 15)} <b class="${g.gold < price ? 'poor' : ''}">${price}</b> <span class="muted">(${g.gold})</span> <kbd>R</kbd>`;
  }

  hideLevelUp() {
    this.screens.levelup.classList.remove('visible');
    this.current = null;
  }

  // ---------- Пауза ----------
  showPause(g) {
    this.pauseOpenedAt = performance.now();
    this.pauseTab = this.pauseTab || 'hero';
    this.renderPause(g);
    this.show('pause');
  }

  renderPause(g) {
    const el = this.screens.pause;
    const s = g.settings;
    const p = g.player;
    const tabs = [
      ['hero', 'Герой'],
      ['gifts', `Дары (${p.upgList.length})`],
      ['items', `Артефакты (${p.items.length})`],
      ['settings', 'Настройки'],
    ];
    let body = '';
    if (this.pauseTab === 'hero') body = this.heroSheet(p);
    else if (this.pauseTab === 'gifts') body = this.giftList(p);
    else if (this.pauseTab === 'items') body = this.itemList(p);
    else
      body = `
        <label class="row">Эффекты <input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-k="sfx"></label>
        <label class="row">Музыка <input type="range" min="0" max="1" step="0.05" value="${s.music}" data-k="music"></label>
        <label class="row toggle">Без звука <input type="checkbox" ${s.muted ? 'checked' : ''} data-k="muted"><i></i></label>
        <label class="row toggle">Тряска экрана <input type="checkbox" ${s.shake ? 'checked' : ''} data-k="shake"><i></i></label>
        <label class="row toggle">Числа урона <input type="checkbox" ${s.numbers ? 'checked' : ''} data-k="numbers"><i></i></label>`;
    el.innerHTML = `
      <div class="panel pause-panel">
        <h2>Пауза · волна ${g.wave} / 20</h2>
        <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === this.pauseTab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
        <div class="tab-body">${body}</div>
        <div class="pause-btns">
          <button class="btn btn-primary" data-act="resume">Продолжить</button>
          <button class="btn btn-ghost" data-act="quit">Сдаться</button>
        </div>
      </div>`;
    el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => this.click(() => {
      this.pauseTab = b.dataset.tab;
      this.renderPause(g);
    })));
    el.querySelectorAll('input').forEach((inp) => {
      inp.oninput = () => {
        const k = inp.dataset.k;
        s[k] = inp.type === 'checkbox' ? inp.checked : parseFloat(inp.value);
        this.applyAudio();
        this.refreshMute();
        g.saveSettings();
      };
    });
    el.querySelector('[data-act=resume]').onclick = () => this.click(() => g.resume());
    el.querySelector('[data-act=quit]').onclick = () =>
      this.click(() => {
        this.hidePause();
        g.state = 'playing';
        g.player.hp = 0;
        g.player.s.revive = 0;
        g.die();
      });
  }

  // Карточка героя: оружие, пассивка, способность и текущие характеристики
  heroSheet(p) {
    const c = p.char, s = p.s;
    const pc = (v) => Math.round(v * 100) + '%';
    const rate = p.weapon.rate * s.rateMult;
    const projs = 1 + s.extraProj;
    const cd = Math.max(0.8, c.ability.cd * s.cdMult);
    const st = [
      ['Здоровье', `${Math.ceil(p.hp)} / ${Math.round(s.maxHp)}`], ['Урон', `${Math.round(this.game.playerDamage())} (${pc(s.dmgMult * p.weaponMult)})`],
      ['Скорость атаки', `${rate.toFixed(1)} / сек.`], ['Снарядов', projs], ['Шанс крита', pc(s.crit)], ['Урон крита', '×' + s.critMult.toFixed(1)],
      ['Броня', pc(s.armor)], ['Регенерация', `${s.regen.toFixed(1)} / сек.`], ['Скорость', pc(s.speedMult)], ['Пробивание', s.pierce],
      ['Перезарядка', `${cd.toFixed(1)} сек.`], ['Радиус сбора', pc(s.magnet)],
    ];
    if (s.dodge > 0) st.push(['Уклонение', pc(s.dodge)]);
    return `
      <div class="sheet" style="--c:${c.color}">
        <div class="sheet-head"><b>${c.name}</b><span>${c.title} · уровень ${p.level}</span></div>
        ${this.gearRow(p, 'weapon')}
        ${this.gearRow(p, 'armor')}
        ${p.forge.ability.lvl ? this.gearRow(p, 'ability') : ''}
        <div class="info-row">${icon('star', 20)}<div><b>${c.passive.name}</b><span>${c.passive.desc}</span></div></div>
        <div class="info-row main">${icon(c.ability.icon, 20)}<div><b>${c.ability.name} · ${cd.toFixed(1)} сек.</b><span>${c.ability.desc} Клавиша Space.</span></div></div>
        <div class="stat-grid">${st.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
        <div class="sect" style="margin-top:14px">Пути развития</div>
        <div class="branches">${c.branches.map((b) => {
          const n = (p.branch && p.branch[b.name]) || 0;
          return `<div class="branch ${n ? 'on' : ''}">${icon(b.icon, 18)}<div><b>${b.name} <em>${n ? `даров: ${n}${n >= 2 ? ' · вершина открыта' : ''}` : 'не выбран'}</em></b><span>${b.desc}</span></div></div>`;
        }).join('')}</div>
      </div>`;
  }

  // Оружие или броня героя: имя по кузне, редкость, ступени направлений и легенды
  gearRow(p, slot) {
    const f = p.forge[slot];
    const r = rarityOf(f.lvl);
    const fams = famsOf(slot);
    const base = slot === 'weapon' ? p.weapon.desc + ' Атакует сама, по ближайшему видимому врагу.' : slot === 'ability' ? p.char.ability.desc : `Базовая броня ${Math.round(p.char.armor.base * 100)}%. Улучшается в кузне у костра.`;
    const steps = Object.entries(f.fams).map(([id, n]) => `<i style="--f:${fams[id].color}">${fams[id].name} ${n}${n >= LEGEND_AT ? ' ★' : ''}</i>`).join('');
    const legends = Object.entries(f.fams).filter(([, n]) => n >= LEGEND_AT).map(([id]) => `<em class="legend">★ ${fams[id].legend.name}: ${fams[id].legend.desc}</em>`).join('');
    const ic = slot === 'weapon' ? p.weapon.icon : slot === 'ability' ? p.char.ability.icon : p.char.armor.icon;
    return `<div class="info-row gear-row" style="--r:${r.color}">${icon(ic, 20)}<div><b>${forgeName(p, slot)} <em>${r.name}${f.lvl ? ` · ступень ${f.lvl}/${MAX_FORGE}` : ''}</em></b><span>${base}</span>${steps ? `<div class="fams">${steps}</div>` : ''}${legends}</div></div>`;
  }

  // Итоговый билд забега: снаряжение, таинства, пути и главные артефакты
  buildSummary(p) {
    const chip = (ic, color, title, sub) => `<div class="bchip" style="--r:${color}">${icon(ic, 16)}<div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div></div>`;
    const gear = ['weapon', 'armor', 'ability'].filter((sl) => sl !== 'ability' || p.forge.ability.lvl).map((sl) => {
      const f = p.forge[sl];
      const fams = famsOf(sl);
      const ic = sl === 'weapon' ? p.weapon.icon : sl === 'ability' ? p.char.ability.icon : p.char.armor.icon;
      const legends = Object.entries(f.fams).filter(([, n]) => n >= LEGEND_AT).map(([id]) => '★ ' + fams[id].legend.name).join(', ');
      return chip(ic, rarityOf(f.lvl).color, forgeName(p, sl), legends || rarityOf(f.lvl).name);
    });
    const myth = p.upgList.filter((c) => c.up.mythic).map((c) => chip(c.up.icon, '#ff5a8a', c.up.name, 'Таинство'));
    const branches = p.char.branches.filter((b) => p.branch[b.name]).map((b) => chip(b.icon, p.char.color, 'Путь: ' + b.name, `даров: ${p.branch[b.name]}${p.branch[b.name] >= 2 ? ' · вершина' : ''}`));
    const items = Object.entries(p.itemCount).map(([id, n]) => ({ it: itemById(id), n })).sort((a, b) => b.it.tier - a.it.tier).slice(0, 6)
      .map(({ it, n }) => chip(it.icon, TIERS[it.tier].color, it.name + (n > 1 ? ` ×${n}` : ''), ''));
    const sect = (name, arr) => (arr.length ? `<div class="bsect"><em>${name}</em><div class="bchips">${arr.join('')}</div></div>` : '');
    return `<div class="build-sum">${sect('Снаряжение', gear)}${sect('Таинства', myth)}${sect('Пути', branches)}${sect('Артефакты', items)}</div>`;
  }

  giftList(p) {
    if (!p.upgList.length) return '<div class="muted empty">Даров пока нет — они выдаются за уровни после каждой волны.</div>';
    const rows = Object.entries(p.upg).map(([id, n]) => {
      const u = upgradeById(id);
      const picks = p.upgList.filter((c) => c.up.id === id);
      const last = picks[picks.length - 1];
      return `<div class="info-row" style="--r:${last.rarity.color}">${icon(u.icon, 20)}<div><b>${u.name}${n > 1 ? ` ×${n}` : ''} <em>${last.rarity.name}</em></b><span>${picks.map((c) => c.up.desc(c.mult, p)).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</span></div></div>`;
    });
    return `<div class="info-list">${rows.join('')}</div>`;
  }

  itemList(p) {
    if (!p.items.length) return '<div class="muted empty">Артефактов пока нет — их продают в лавке между волнами.</div>';
    const rows = Object.entries(p.itemCount).map(([id, n]) => {
      const it = itemById(id);
      const t = TIERS[it.tier];
      return `<div class="info-row" style="--r:${t.color}">${icon(it.icon, 20)}<div><b>${it.name}${n > 1 ? ` ×${n}` : ''} <em>${t.name}</em></b><span>${it.desc}</span></div></div>`;
    });
    return `<div class="info-list">${rows.join('')}</div>`;
  }

  // ---------- Лавка: лобби у костра ----------
  showShop(g) {
    this.shopLine = pickLine(g.wave + 1 === 20 ? LINES.final : g.wave + 1 === 10 || g.wave + 1 === 15 ? LINES.boss : LINES.greet);
    this.gearOpen = false;
    this.hud.classList.add('hidden');
    $('#bossWarn').classList.remove('show');
    $('#toasts').innerHTML = '';
    this.renderShop(g);
    this.show('shop');
    setTimeout(() => g.view && g.view.lobbyEvent('greet'), 250);
  }

  say(g, kind) {
    this.shopLine = pickLine(LINES[kind]);
    const b = $('#shopBubble span', this.screens.shop);
    if (b) {
      b.textContent = this.shopLine;
      const bb = $('#shopBubble', this.screens.shop);
      bb.classList.remove('talk');
      void bb.offsetWidth;
      bb.classList.add('talk');
    }
  }

  renderShop(g) {
    const el = this.screens.shop;
    const p = g.player;
    const rp = g.shopRerollPrice();
    const next = g.wave + 1;
    const nextTxt = next === 20 ? 'финальная битва' : next === 10 || next === 15 ? 'мини-босс' : 'новые враги';
    el.innerHTML = `
      <div class="lobby">
        <div class="lobby-top">
          <div class="lobby-title">
            <div class="lu-kicker">Волна ${g.wave} выстояна · впереди ${next}-я — ${nextTxt}</div>
            <h2>Привал у костра</h2>
          </div>
          <div class="purse">${icon('coin', 22)}<b>${g.gold}</b><span>золота</span></div>
        </div>
        <div class="bubble talk" id="shopBubble"><b>Мортимер, меняла мёртвых</b><span>${this.shopLine}</span></div>
        <div class="gear ${this.gearOpen ? 'open' : ''}">
          <div class="gear-inner">${this.heroSheet(p)}<div class="sect">Артефакты</div>${this.itemList(p)}</div>
        </div>
        <div class="counter">
          ${this.statStrip(g)}
          ${this.shopTabsHtml(g)}
          ${this.forgeOn(g) ? '' : `<div class="shop-note">${icon('anvil', 16)} Кузня оружия, брони и способности откроется в Цитадели («Открытия»)</div>`}
          <div class="wares ${this.forgeOn(g) ? '' : 'solo'}">
            ${this.forgeOn(g) ? ['weapon', 'armor', 'ability'].map((slot) => this.stallHtml(g, slot)).join('') : ''}
            <div class="stall stall-relic ${this.shopTab === 'relic' || !this.forgeOn(g) ? 'on' : ''}">
              <div class="stall-head">${icon('star', 20)}<div><b>Диковины</b><em>артефакты из склепа</em></div></div>
              <div class="stall-items">${g.shopOffers.map((o, i) => (o.kind === 'item' || o.kind === 'heal' ? this.wareHtml(g, o, i) : '')).join('')}</div>
            </div>
          </div>
          <div class="lobby-actions">
            <button class="btn btn-ghost btn-sm" data-act="gear">${icon('shield', 18)} Снаряжение</button>
            <button class="btn btn-ghost btn-sm" data-act="reroll" ${g.gold < rp ? 'disabled' : ''}>${icon('dice', 18)} Обновить · ${rp === 0 ? 'даром' : `${icon('coin', 15)} ${rp}`}</button>
            <button class="btn btn-primary" data-act="next">${icon('sword', 20)} В путь — волна ${next}</button>
          </div>
        </div>
      </div>`;
    el.querySelectorAll('.buy').forEach((b) => (b.onclick = () => {
      const o = g.shopOffers[+b.dataset.i];
      const before = this.heroStats(g);
      if (g.buyItem(+b.dataset.i)) {
        this.statDelta = { before, t: performance.now() };
        g.view.lobbyEvent('buy');
        this.shopLine = g.lastLegend ? `«${g.lastLegend.name}» пробудилось. Теперь это оружие помнит кровь.` : o.kind === 'forge' ? pickLine(LINES.forge) : pickLine(LINES.buy);
        if (g.lastLegend && o.slot === 'armor') this.shopLine = `«${g.lastLegend.name}» пробудилось. Такую броню не пробить и смерти.`;
        g.lastLegend = null;
        this.refreshUpgrades(g);
        this.renderShop(g);
      }
    }));
    el.querySelectorAll('.ware:not(.can):not(.sold)').forEach((w) => (w.onclick = () => {
      g.view.lobbyEvent('poor');
      this.say(g, 'poor');
    }));
    el.querySelector('[data-act=reroll]').onclick = () => {
      if (g.rerollShop()) {
        g.view.lobbyEvent('reroll');
        this.shopLine = pickLine(LINES.reroll);
        this.renderShop(g);
      } else this.say(g, 'poor');
    };
    el.querySelector('[data-act=next]').onclick = () => this.click(() => g.leaveShop());
    el.querySelectorAll('.shop-tab').forEach((b) => (b.onclick = () => this.click(() => {
      this.shopTab = b.dataset.tab;
      this.renderShop(g);
    })));
    el.querySelector('[data-act=gear]').onclick = () => this.click(() => {
      this.gearOpen = !this.gearOpen;
      el.querySelector('.gear').classList.toggle('open', this.gearOpen);
    });
  }

  // Основные характеристики героя — числами, для сравнения до и после покупки
  heroStats(g) {
    const p = g.player, s = p.s;
    const rate = p.weapon.rate * Math.max(0.2, s.rateMult) * p.mods.rate;
    return [
      { k: 'hp', ic: 'heart', n: 'Здоровье', v: Math.round(s.maxHp), f: (v) => v },
      { k: 'dmg', ic: 'sword', n: 'Урон', v: g.playerDamage(), f: (v) => Math.round(v) },
      { k: 'dps', ic: 'burst', n: 'Урон в сек.', v: g.playerDamage() * rate, f: (v) => Math.round(v) },
      { k: 'rate', ic: 'zap', n: 'Атак в сек.', v: rate, f: (v) => v.toFixed(2) },
      { k: 'crit', ic: 'target', n: 'Крит', v: s.crit, f: (v) => Math.round(v * 100) + '%' },
      { k: 'armor', ic: 'shield', n: 'Броня', v: Math.min(0.8, s.armor), f: (v) => Math.round(v * 100) + '%' },
      { k: 'dodge', ic: 'eye', n: 'Уклонение', v: s.dodge, f: (v) => Math.round(v * 100) + '%' },
      { k: 'regen', ic: 'regen', n: 'Реген', v: s.regen, f: (v) => v.toFixed(1) },
      { k: 'speed', ic: 'wind', n: 'Скорость', v: s.speedMult, f: (v) => Math.round(v * 100) + '%' },
    ];
  }

  statStrip(g) {
    const cur = this.heroStats(g);
    const d = this.statDelta && performance.now() - this.statDelta.t < 400 ? this.statDelta.before : null;
    this.statDelta = null;
    return `<div class="stat-strip">${cur.map((st, i) => {
      const prev = d ? d[i].v : st.v;
      const diff = st.v - prev;
      const up = Math.abs(diff) > 1e-6;
      return `<div class="sstat ${up ? (diff > 0 ? 'up' : 'down') : ''}" title="${st.n}">${icon(st.ic, 15)}<span>${st.n}</span><b>${st.f(st.v)}</b>${up ? `<em>${diff > 0 ? '▲' : '▼'} ${st.f(Math.abs(diff))}</em>` : ''}</div>`;
    }).join('')}</div>`;
  }

  // Вкладки прилавков — на телефоне вместо длинного списка
  // кузня есть всегда в обычном походе, а в «Восхождении» — только после открытия
  forgeOn(g) {
    return g.mode !== 'ascent' || ascent.unlocked('forge');
  }

  shopTabsHtml(g) {
    const p = g.player;
    if (!this.forgeOn(g)) return '';
    if (!this.shopTab) this.shopTab = 'weapon';
    const tabs = [['weapon', p.weapon.icon, 'Оружие'], ['armor', p.char.armor.icon, 'Броня'], ['ability', p.char.ability.icon, 'Сила'], ['relic', 'star', 'Диковины']];
    return `<div class="shop-tabs">${tabs.map(([k, ic, n]) => {
      const can = g.shopOffers.some((o) => (k === 'relic' ? o.kind !== 'forge' : o.kind === 'forge' && o.slot === k) && g.offerAvailable(o) && g.gold >= g.offerPrice(o));
      return `<button class="shop-tab ${this.shopTab === k ? 'on' : ''}" data-tab="${k}">${icon(ic, 18)}${n}${can ? '<i>●</i>' : ''}</button>`;
    }).join('')}</div>`;
  }

  stallHtml(g, slot) {
    const p = g.player;
    const f = p.forge[slot];
    const r = rarityOf(f.lvl);
    const ic = slot === 'weapon' ? p.weapon.icon : slot === 'ability' ? p.char.ability.icon : p.char.armor.icon;
    const cards = g.shopOffers.map((o, i) => (o.kind === 'forge' && o.slot === slot ? this.wareHtml(g, o, i) : '')).join('');
    return `<div class="stall ${this.shopTab === slot ? 'on' : ''}" style="--r:${r.color}">
      <div class="stall-head">${icon(ic, 20)}<div><b>${forgeName(p, slot)}</b><em>${slot === 'weapon' ? 'Оружие' : slot === 'ability' ? 'Способность' : 'Броня'} · ${r.name}${f.lvl ? ` · ${f.lvl}/${MAX_FORGE}` : ''}</em></div></div>
      <div class="stall-items">${cards || '<div class="muted stall-max">Предел мастерства достигнут</div>'}</div>
    </div>`;
  }

  wareHtml(g, o, i) {
    const p = g.player;
    const price = g.offerPrice(o);
    const avail = g.offerAvailable(o);
    const can = avail && g.gold >= price;
    let color, kicker, name, desc, ic;
    if (o.kind === 'forge') {
      const fam = famsOf(o.slot)[o.fam];
      const n = p.forge[o.slot].fams[o.fam] || 0;
      const next = rarityOf(p.forge[o.slot].lvl + 1);
      color = fam.color;
      ic = fam.icon;
      kicker = `${o.slot === 'weapon' ? 'Закалка' : o.slot === 'ability' ? 'Обряд' : 'Укрепление'} · ступень ${n + 1}${n + 1 === LEGEND_AT ? ' · легенда' : ''}`;
      const cur = rarityOf(p.forge[o.slot].lvl);
      name = next !== cur ? `${fam.name} <span class="to" style="color:${next.color}">→ ${next.name}</span>` : fam.name;
      desc = rich(fam.step) + (n + 1 === LEGEND_AT ? `<em class="leg">★ ${fam.legend.name}: ${fam.legend.desc}</em>` : '');
    } else if (o.kind === 'heal') {
      color = '#ff6a7a';
      ic = 'heart';
      kicker = `Здоровье ${Math.ceil(p.hp)} / ${Math.round(p.s.maxHp)}`;
      name = 'Отвар знахаря';
      desc = rich('Лечит 50% здоровья');
    } else {
      const t = TIERS[o.tier];
      const have = p.itemCount[o.id] || 0;
      color = t.color;
      ic = o.icon;
      kicker = `${t.name}${have ? ` · есть ×${have}` : ''}`;
      name = o.name;
      desc = rich(o.desc);
    }
    return `<div class="ware ${!avail ? 'sold' : ''} ${can ? 'can' : ''}" style="--r:${color};--d:${i * 60}ms">
      <span class="ware-ico">${icon(ic, 24, 1.7)}</span>
      <div class="ware-body"><span class="ware-tier">${kicker}</span><b class="ware-name">${name}</b><p class="ware-desc">${desc}</p></div>
      <button class="seal buy" data-i="${i}" ${!can ? 'disabled' : ''}>${!avail ? (o.kind === 'heal' && !o.sold ? 'Здоров' : 'Куплено') : `${icon('coin', 14)}<b>${price}</b>`}</button>
    </div>`;
  }

  hideShop() {
    this.hud.classList.remove('hidden');
    this.screens.shop.classList.remove('visible');
    this.current = null;
  }

  hidePause() {
    this.screens.pause.classList.remove('visible');
    this.current = null;
  }

  // ---------- Итоги ----------
  showGameOver(g, { score, isRecord }, won = false) {
    this.hud.classList.add('hidden');
    const el = this.screens.over;
    const p = g.player;
    const st = g.stats;
    const cell = (ic, label, val) => `<div class="go-cell">${icon(ic, 20)}<span>${label}</span><b>${val}</b></div>`;
    const boss = won && g.finalBossId ? ` и сразил${p.char.male ? '' : 'а'} ${BOSSES_NAMES[g.finalBossId] || 'Владыку'}` : '';
    el.innerHTML = `
      <div class="panel over-panel ${won ? 'won' : ''}" style="--c:${won ? '#ffc94a' : p.char.color};--c2:${p.char.color2}">
        <div class="lu-kicker">${won ? 'Победа' : 'Поход окончен'}</div>
        <h2>${won ? `${p.char.name} выстоял${p.char.male ? '' : 'а'} все 20 волн${boss}` : `${p.char.name} ${p.char.male ? 'пал' : 'пала'} на волне ${g.wave}`}</h2>
        <div class="ornament"></div>
        <div class="score ${isRecord ? 'record' : ''}">
          <span>${formatNum(score)}</span>
          ${isRecord ? `<em>${icon('crown', 16)} Новая слава</em>` : ''}
        </div>
        <div class="go-grid">
          ${cell('skull', 'Волна', g.endless ? `${g.wave} · ∞` : `${g.wave} / 20`)}
          ${cell('star', 'Уровень', p.level)}
          ${cell('sword', 'Убийств', formatNum(st.kills))}
          ${cell('crown', 'Боссов', st.bosses)}
          ${cell('coin', 'Золота', formatNum(st.goldTotal))}
          ${cell('clock', 'Время', formatTime(g.time))}
        </div>
        ${this.buildSummary(p)}
        <div class="pause-btns">
          ${won ? `<button class="btn btn-primary" data-act="endless">${icon('skull', 18)} Бесконечный поход</button>` : ''}
          <button class="btn ${won ? '' : 'btn-primary'}" data-act="again">${icon('sword', 18)} Снова в бой</button>
          <button class="btn" data-act="hero">Сменить героя</button>
          <button class="btn btn-ghost" data-act="menu">В меню</button>
        </div>
      </div>`;
    el.querySelector('[data-act=again]').onclick = () => this.click(() => this.startRun());
    const en = el.querySelector('[data-act=endless]');
    if (en) en.onclick = () => this.click(() => g.continueEndless());
    el.querySelector('[data-act=hero]').onclick = () => this.click(() => this.toMenu('select'));
    el.querySelector('[data-act=menu]').onclick = () => this.click(() => this.toMenu('menu'));
    this.show('over');
  }

  // ---------- Восхождение: Цитадель ----------
  openAscent() {
    this.renderAscent();
    this.show('ascent');
  }

  renderAscent() {
    const S = ascent.s;
    const el = this.screens.ascent;
    if (!S.heroes.includes(this.ascHero)) this.ascHero = S.heroes.includes(this.selected) ? this.selected : S.heroes[0];
    const hero = charById(this.ascHero);
    const wid = this.weaponOf(hero.id);
    const harvest = ascent.pendingHarvest();
    const cur = (ic, name, v, cls) => `<div class="asc-cur ${cls}">${icon(ic, 18)}<b>${formatNum(v)}</b><span>${name}</span></div>`;
    const heroes = CHARACTERS.map((c) => {
      const own = S.heroes.includes(c.id);
      const cost = HERO_COST[c.id];
      const thumb = this.heroThumbs ? `<img src="${this.heroThumbs[c.id]}" alt="" />` : '';
      return `<button class="asc-hero ${own ? '' : 'locked'} ${c.id === this.ascHero ? 'on' : ''} ${!own && S.souls >= cost ? 'can' : ''}" data-h="${c.id}" style="--c:${c.color}">
        ${thumb}<b>${c.name}</b>${own ? `<span>${c.title}</span>` : `<span class="cost">${icon('ghost', 13)} ${cost} душ</span>`}
      </button>`;
    }).join('');
    const wpns = hero.weapons.map((w) => `<button class="asc-wpn ${w.id === wid ? 'on' : ''}" data-w="${w.id}">${icon(w.icon, 16)}${w.name}</button>`).join('');
    const heat = ascent.unlocked('heat')
      ? `<div class="asc-heat"><span>${icon('flame', 16)} Жар</span><button data-heat="-1" ${S.heat <= 0 ? 'disabled' : ''}>−</button><b>${S.heat}</b><button data-heat="1" ${S.heat >= 10 ? 'disabled' : ''}>+</button><em>${S.heat ? `враги +${S.heat * 12}% HP · пепел +${S.heat * 20}%` : 'без надбавки'}</em></div>`
      : '';
    const tabs = [['home', 'sword', 'Поход'], ['tree', 'tower', 'Древо'], ['unlock', 'star', 'Открытия'], ['vault', 'skull', 'Склеп'], ['trials', 'crown', 'Испытания'], ['ember', 'sun', 'Искры'], ['ach', 'clover', 'Награды']];
    const badge = (k) => {
      if (k === 'home') return harvest.ash > 0;
      if (k === 'unlock') return UNLOCKS.some((u) => !ascent.unlocked(u.id) && ascent.unlockReqs(u).every((r) => r.ok));
      if (k === 'tree') return ASH_UPGRADES.some((u) => ascent.nodeOpen(u) && ascent.lvl(u.id) < u.max && S.ash >= ascent.cost(u, ascent.lvl(u.id)));
      if (k === 'vault') return ascent.unlocked('vault') && S.souls >= ascent.vaultCost();
      if (k === 'ember') return ascent.rebirthGain() > 0 || EMBER_UPGRADES.some((u) => ascent.elvl(u.id) < u.max && S.embers >= ascent.cost(u, ascent.elvl(u.id)));
      return false;
    };
    const home = `
      <div class="cit-home">
        <div class="cit-stage">
          <div class="stage-floor"></div>
          <div class="hd-preview"></div>
          <div class="stage-name"><div class="hd-title">${hero.title}</div><h3>${hero.name}</h3><div class="sel-role">Рекорд: ${S.bestWave} волн · вылазок: ${S.runs}</div></div>
        </div>
        <div class="cit-side">
          ${harvest.ash > 0 ? `<div class="asc-harvest">${icon('clock', 22)}<div><b>Костёр тлел без тебя ${harvest.hours >= 1 ? Math.floor(harvest.hours) + ' ч.' : Math.max(1, Math.round(harvest.hours * 60)) + ' мин.'}</b><span>Собрано <b class="n">${formatNum(harvest.ash)}</b> пепла · ${formatNum(ascent.harvestRate())} в час</span></div><button class="btn btn-sm btn-primary" data-act="harvest">Забрать</button></div>` : ''}
          <div class="cit-block"><div class="omens-head">${icon('ghost', 16)} Герой</div><div class="asc-heroes">${heroes}</div><div class="asc-wpns">${wpns}</div></div>
          <div class="cit-block">${this.omenHtml()}</div>
          ${heat ? `<div class="cit-block">${heat}</div>` : ''}
          ${this.questsHtml()}
        </div>
        <div class="cit-go">
          <div class="asc-rec">${ascent.startWave() > 1 ? `Старт с ${ascent.startWave()}-й волны · ` : ''}${S.omen ? `знамение: ${OMENS.find((o) => o.id === S.omen).name}` : 'без знамения'}</div>
          <button class="btn btn-primary" data-act="go">${icon('sword', 22)} В вылазку</button>
        </div>
      </div>`;
    el.innerHTML = `
      <div class="cit" style="--c:${hero.color}">
        <div class="cit-top">
          <button class="btn btn-ghost btn-sm" data-act="back">← Меню</button>
          <div class="asc-title"><div class="lu-kicker">Восхождение</div><h2>Цитадель</h2></div>
          <div class="asc-curs">${cur('flame', 'пепел', S.ash, 'ash')}${cur('ghost', 'души', S.souls, 'soul')}${cur('sun', 'искры', S.embers, 'ember')}</div>
        </div>
        <div class="cit-main">
          <nav class="cit-nav">${tabs.map(([k, ic, n]) => `<button class="cit-tab ${this.ascTab === k ? 'on' : ''}" data-tab="${k}">${icon(ic, 22)}<span>${n}</span>${badge(k) ? '<i class="dot"></i>' : ''}</button>`).join('')}</nav>
          <div class="cit-view panel">${this.ascTab === 'home' ? home : `<div class="cit-scroll">${this.ascBody()}</div>`}</div>
        </div>
      </div>`;
    // валюты «набегают», когда меняются
    const prev = this.curPrev || {};
    for (const [k, v] of [['ash', S.ash], ['soul', S.souls], ['ember', S.embers]]) {
      if (prev[k] != null && prev[k] !== v) el.querySelector('.asc-cur.' + k).classList.add('bump');
      prev[k] = v;
    }
    this.curPrev = prev;
    if (this.ascTab === 'home' && this.preview) {
      el.querySelector('.cit-stage .hd-preview').appendChild(this.preview.canvas);
      const key = hero.id + ':' + wid;
      if (this.citKey !== key || this.preview.currentId !== hero.id) this.preview.select(hero.id, wid, this.citKey && this.citKey.split(':')[0] === hero.id ? false : true);
      this.citKey = key;
    }
    this.bindAscent(el, hero);
  }

  // Знамение вылазки: одно из трёх, можно не брать
  omenHtml() {
    const S = ascent.s;
    const cards = S.omenChoices.map((id) => OMENS.find((o) => o.id === id)).filter(Boolean).map((o) => `
      <button class="omen ${S.omen === o.id ? 'on' : ''}" data-omen="${o.id}">${icon(o.icon, 20)}<div><b>${o.name}</b><span>${rich(o.desc)}</span></div>${S.omen === o.id ? '<i>выбрано</i>' : ''}</button>`).join('');
    return `<div class="omens"><div class="omens-head">${icon('eye', 16)} Знамение вылазки <em>${S.omen ? 'действует одну вылазку' : 'выбери одно или иди без него'}</em></div><div class="omen-list">${cards}</div></div>`;
  }

  // Поручения: три цели с наградой, обновляются по выполнении
  questsHtml() {
    const S = ascent.s;
    const rw = (r) => (r.souls ? `${icon('ghost', 14)} ${r.souls}` : r.embers ? `${icon('sun', 14)} ${r.embers}` : `${icon('flame', 14)} ${formatNum(r.ash)}`);
    return `<div class="quests"><div class="quests-head">${icon('star', 16)} Поручения <em>выполнено: ${S.questsDone}</em></div><div class="quest-list">${S.quests.map((q) => {
      const best = Math.min(q.n, q.best || 0);
      return `<div class="quest"><div class="q-text">${ascent.questText(q, q.hero && charById(q.hero).name)}</div><div class="q-bar"><s style="width:${Math.round((best / q.n) * 100)}%"></s></div><div class="q-foot"><span>лучшее: ${formatNum(best)} / ${formatNum(q.n)}</span><b class="q-rw">${rw(q.reward)}</b></div></div>`;
    }).join('')}</div></div>`;
  }

  bindAscent(el, hero) {
    const S = ascent.s;
    const on = (sel, fn) => el.querySelectorAll(sel).forEach((b) => (b.onclick = () => fn(b)));
    on('[data-omen]', (b) => this.click(() => {
      S.omen = S.omen === b.dataset.omen ? null : b.dataset.omen;
      ascent.save();
      this.renderAscent();
    }));
    on('[data-act=back]', () => this.click(() => this.toMenu('menu')));
    on('[data-act=go]', () => this.click(() => this.startAscentRun(null)));
    on('[data-act=harvest]', () => this.click(() => {
      const got = ascent.collectHarvest();
      audio.play('chest');
      this.renderAscent();
      this.toast(`+${formatNum(got)} пепла`, '#ffb070');
    }));
    on('.asc-hero', (b) => this.click(() => {
      const id = b.dataset.h;
      if (!S.heroes.includes(id)) {
        if (!ascent.buyHero(id)) return this.toast(`Нужно ${HERO_COST[id]} душ — их дают элита и боссы`, '#c8a8ff');
        audio.play('levelup');
      }
      this.ascHero = id;
      this.renderAscent();
    }));
    on('.asc-wpn', (b) => this.click(() => {
      this.weaponSel[hero.id] = b.dataset.w;
      store.set('kurgan_weapons', this.weaponSel);
      this.renderAscent();
    }));
    on('[data-heat]', (b) => this.click(() => {
      S.heat = Math.max(0, Math.min(10, S.heat + +b.dataset.heat));
      ascent.save();
      this.renderAscent();
    }));
    on('[data-tab]', (b) => this.click(() => {
      this.ascTab = b.dataset.tab;
      this.renderAscent();
    }));
    on('[data-br]', (b) => this.click(() => {
      this.ascBranch = b.dataset.br;
      this.renderAscent();
    }));
    on('[data-mode]', (b) => this.click(() => {
      this.buyMode = b.dataset.mode === 'max' ? 'max' : +b.dataset.mode;
      this.renderAscent();
    }));
    on('[data-u]', (b) => {
      const u = ASH_UPGRADES.find((x) => x.id === b.dataset.u);
      if (ascent.buy(u, this.buyMode)) {
        audio.play('select');
        this.renderAscent();
      }
    });
    on('[data-e]', (b) => {
      const u = EMBER_UPGRADES.find((x) => x.id === b.dataset.e);
      if (ascent.buyEmber(u)) {
        audio.play('select');
        this.renderAscent();
      }
    });
    on('[data-unlock]', (b) => {
      const u = UNLOCKS.find((x) => x.id === b.dataset.unlock);
      if (ascent.buyUnlock(u)) {
        audio.play('levelup');
        this.toast(`Открыто: ${u.name}`, '#ffd070');
        this.renderAscent();
      }
    });
    on('[data-act=vault]', () => {
      const r = ascent.openVault();
      if (!r) return;
      this.lastRelic = r.id;
      audio.play('chest');
      this.renderAscent();
    });
    on('[data-trial]', (b) => this.click(() => this.startAscentRun(b.dataset.trial)));
    on('[data-act=auto]', () => this.click(() => {
      S.auto = !S.auto;
      ascent.save();
      this.renderAscent();
    }));
    on('[data-act=rebirth]', (b) => this.click(() => {
      if (!b.classList.contains('armed')) {
        b.classList.add('armed');
        b.innerHTML = `${icon('flame', 18)} Точно? Пепел и древо сгорят`;
        return;
      }
      const e = ascent.rebirth();
      if (e) {
        audio.play('revive');
        this.toast(`Перерождение: +${e} искр`, '#ffd070');
      }
      this.renderAscent();
    }));
  }

  // кольцо прогресса до следующей вехи вокруг иконки узла
  ring(frac, color) {
    const r = 26, c = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 60 60"><circle cx="30" cy="30" r="${r}" class="ring-bg"/><circle cx="30" cy="30" r="${r}" class="ring-fg" style="stroke:${color}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - frac)}"/></svg>`;
  }

  lockBox(uid) {
    const u = UNLOCKS.find((x) => x.id === uid);
    return `<div class="asc-lock">${icon('skull', 30)}<b>${u.name} ещё закрыт</b><span>${u.desc}</span><span>Открывается во вкладке «Открытия»: пройти ${u.wave} волн за одну вылазку и заплатить ${formatNum(u.cost)} пепла.</span></div>`;
  }

  ascBody() {
    const S = ascent.s;
    if (this.ascTab === 'tree') {
      const modes = [[1, '×1'], [10, '×10'], ['max', 'Макс']];
      if (!this.ascBranch) this.ascBranch = 'fury';
      const branchSel = `<div class="asc-brsel">${BRANCHES.map((b) => `<button class="${this.ascBranch === b.id ? 'on' : ''}" data-br="${b.id}" style="--b:${b.color}">${icon(b.icon, 16)}${b.name}</button>`).join('')}</div>`;
      const cols = BRANCHES.map((br) => {
        const nodes = ASH_UPGRADES.filter((u) => u.br === br.id).map((u, i) => {
          const lvl = ascent.lvl(u.id);
          const max = lvl >= u.max;
          const open = ascent.nodeOpen(u);
          const prev = ascent.prevNode(u);
          const b = ascent.bulk(u, lvl, S.ash, this.buyMode);
          const now = ascent.effect(u, lvl), next = ascent.effect(u, Math.min(u.max, lvl + Math.max(1, b.n)));
          const can = open && !max && b.n > 0;
          const why = !open ? (prev && ascent.lvl(prev.id) < NODE_REQ ? `Откроется, когда «${prev.name}» дойдёт до ${NODE_REQ} ур. (сейчас ${ascent.lvl(prev.id)})` : 'Нужно открыть «Привал у костра»') : '';
          return `${i ? `<div class="tn-link ${open ? 'on' : ''}"></div>` : ''}
          <div class="tnode ${can ? 'can' : ''} ${max ? 'max' : ''} ${open ? '' : 'locked'}">
            <div class="tn-medal">${this.ring(max ? 1 : (lvl % 10) / 10, br.color)}<span>${icon(open ? u.icon : 'skull', 22)}</span><em>${lvl}</em></div>
            <div class="tn-info">
              <b>${u.name}</b>
              <span>${open ? effectText(u, now) : why}</span>
              ${open && !max ? `<i>${lvl ? 'дальше' : 'первый уровень'}: <b>${effectText(u, next).split(' ')[0]}</b> · до вехи ${10 - (lvl % 10)} ур.</i>` : max ? '<i>предел прокачки</i>' : ''}
            </div>
            ${open ? `<button class="asc-buy" data-u="${u.id}" ${can ? '' : 'disabled'}>${max ? 'Предел' : `${icon('flame', 14)} ${formatNum(b.total)}${b.n > 1 ? `<em>×${b.n}</em>` : ''}`}</button>` : ''}
          </div>`;
        }).join('');
        return `<div class="tcol ${this.ascBranch === br.id ? 'on' : ''}" style="--b:${br.color}"><div class="tcol-head">${icon(br.icon, 20)}<div><b>${br.name}</b><span>${br.desc}</span></div></div>${nodes}</div>`;
      }).join('');
      return `<div class="asc-treebar">${branchSel}<div class="asc-modes">${modes.map(([m, n]) => `<button class="${this.buyMode === m ? 'on' : ''}" data-mode="${m}">${n}</button>`).join('')}</div></div>
        <p class="asc-note">Каждые 10 уровней узла — веха: его эффект растёт на 25%. Следующий узел ветви открывается, когда предыдущий дойдёт до ${NODE_REQ} уровня.</p>
        <div class="asc-tree">${cols}</div>`;
    }
    if (this.ascTab === 'unlock') {
      return `<div class="asc-unlocks">${UNLOCKS.map((u) => {
        const own = ascent.unlocked(u.id);
        const reqs = ascent.unlockReqs(u);
        const ready = !own && reqs.every((r) => r.ok);
        return `<div class="unl ${own ? 'owned' : ''} ${ready ? 'ready' : ''}">
          <div class="unl-head"><span class="asc-ico">${icon(u.icon, 22)}</span><div><b>${u.name}</b><span>${u.desc}</span></div></div>
          ${own ? `<div class="unl-done">${icon('star', 16)} Открыто</div>` : `<ul class="unl-reqs">${reqs.map((r) => `<li class="${r.ok ? 'ok' : ''}"><i>${r.ok ? '✓' : '○'}</i><div><span>${r.text}</span>${r.now ? `<small>${r.now}</small>` : ''}${r.prog != null && !r.ok ? `<div class="unl-bar"><s style="width:${Math.round(r.prog * 100)}%"></s></div>` : ''}</div></li>`).join('')}</ul>
          <button class="btn btn-sm ${ready ? 'btn-primary' : ''}" data-unlock="${u.id}" ${ready ? '' : 'disabled'}>${ready ? 'Открыть' : 'Условия не выполнены'}</button>`}
        </div>`;
      }).join('')}</div>`;
    }
    if (this.ascTab === 'vault') {
      if (!ascent.unlocked('vault')) return this.lockBox('vault');
      const c = ascent.vaultCost();
      const owned = RELICS.filter((r) => ascent.rlvl(r.id)).length;
      const full = RELICS.every((r) => ascent.rlvl(r.id) >= r.max);
      const last = this.lastRelic && RELICS.find((r) => r.id === this.lastRelic);
      const cards = RELICS.map((r) => {
        const l = ascent.rlvl(r.id);
        const val = r.fmt === 'flag' ? r.desc : `${r.neg ? '−' : '+'}${Math.round(r.per * l * 100)}% ${r.desc}`;
        return `<div class="relic ${l ? 'own' : ''} ${last && last.id === r.id ? 'new' : ''}">
          <span class="relic-ico">${l ? icon(r.icon, 26) : '?'}</span>
          <b>${l ? r.name : 'Неизвестная реликвия'}</b>
          <span>${l ? val : r.fmt === 'flag' ? 'тайна склепа' : `до +${Math.round(r.per * r.max * 100)}% ${r.desc}`}</span>
          <div class="relic-pips">${Array.from({ length: r.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
        </div>`;
      }).join('');
      return `<div class="vault-top">
          <div class="vault-door">${icon('skull', 40)}</div>
          <div class="asc-info"><b>Склеп реликвий · ${owned} / ${RELICS.length}</b><span>Каждое вскрытие даёт случайную вечную реликвию или поднимает уровень уже найденной. Новые выпадают вдвое чаще повторов.</span>${last ? `<small class="vault-last">Найдено: <b>${last.name}</b> — теперь ${ascent.rlvl(last.id)} ур.</small>` : ''}</div>
          <button class="btn btn-primary" data-act="vault" ${!full && S.souls >= c ? '' : 'disabled'}>${full ? 'Склеп пуст' : `${icon('ghost', 18)} Вскрыть · ${c}`}</button>
        </div>
        <div class="relics">${cards}</div>`;
    }
    if (this.ascTab === 'trials') {
      if (!ascent.unlocked('trials')) return this.lockBox('trials');
      return `<p class="asc-note">Испытание — особая вылазка с жёстким правилом. Пройди нужное число волн, и награда останется навсегда. Пепел и души за испытание тоже начисляются.</p>
        <div class="trials">${TRIALS.map((t) => {
          const done = S.trials[t.id];
          return `<div class="trial ${done ? 'done' : ''}">
            <div class="trial-head"><span class="asc-ico">${icon(t.icon, 22)}</span><div><b>${t.name}</b><span>${t.rule}</span></div></div>
            <div class="trial-goal"><span>Цель: <b>${t.goal} волн</b></span><span>Награда: <b>${t.reward}</b></span></div>
            ${done ? `<div class="unl-done">${icon('crown', 16)} Пройдено</div>` : `<button class="btn btn-sm btn-primary" data-trial="${t.id}">${icon('sword', 16)} Начать</button>`}
          </div>`;
        }).join('')}</div>`;
    }
    if (this.ascTab === 'ember') {
      const gain = ascent.rebirthGain();
      const rebirth = `<div class="asc-rebirth ${gain ? 'ready' : ''}">
        <div class="vault-door ember">${icon('sun', 36)}</div>
        <div class="asc-info"><b>Перерождение</b><span>Пепел и древо сгорают, а из пепла этого цикла рождаются искры — вечные множители. Открытия, герои, души, реликвии и награды остаются.</span>
        <small>Рекорд цикла: ${S.cycleBest} волн · пепла за цикл: ${formatNum(S.cycleAsh)}${S.cycleBest < 8 ? ' · нужно пройти 8 волн за вылазку' : ''}</small></div>
        <button class="btn btn-primary btn-sm" data-act="rebirth" ${gain ? '' : 'disabled'}>${icon('sun', 18)} +${gain} искр</button>
      </div>`;
      const rows = EMBER_UPGRADES.map((u) => {
        const lvl = ascent.elvl(u.id);
        const max = lvl >= u.max;
        const c = ascent.cost(u, lvl);
        const can = !max && S.embers >= c;
        const val = (l) => (u.fmt === 'flag' ? (l ? 'есть' : 'нет') : u.fmt === 'int' ? `+${u.per * l} ${u.desc}` : `+${Math.round(u.per * l * 100)}% ${u.desc}`);
        return `<div class="asc-row ember ${can ? 'can' : ''} ${max ? 'max' : ''}">
          <span class="asc-ico">${icon(u.icon, 22)}</span>
          <div class="asc-info"><b>${u.name} <em>${lvl} / ${u.max}</em></b><span>${u.fmt === 'flag' ? u.desc : `${val(lvl)}${max ? '' : ` → <i>${val(lvl + 1).split(' ')[0]}</i>`}`}</span>${u.id === 'e_auto' && lvl ? `<button class="asc-toggle ${S.auto ? 'on' : ''}" data-act="auto">${S.auto ? 'Включён' : 'Выключен'}</button>` : ''}</div>
          <button class="asc-buy" data-e="${u.id}" ${can ? '' : 'disabled'}>${max ? 'Есть' : `${icon('sun', 14)} ${c}`}</button>
        </div>`;
      }).join('');
      return `${rebirth}<div class="asc-list">${rows}</div>`;
    }
    const bonusText = (b) => Object.entries(b).map(([k, v]) => `+${Math.round(v * 100)}% ${{ ash: 'пепла', dmg: 'урона', hp: 'здоровья' }[k]}`).join(', ');
    const done = ACHIEVEMENTS.filter((a) => S.ach[a.id]).length;
    return `<p class="asc-note">Получено наград: <b>${done} / ${ACHIEVEMENTS.length}</b>. Каждая навсегда усиливает героя.</p><div class="asc-ach">${ACHIEVEMENTS.map((a) => `<div class="ach ${S.ach[a.id] ? 'done' : ''}">${icon(a.icon, 22)}<div><b>${a.name}</b><span>${a.desc}</span><em>${bonusText(a.bonus)}</em></div></div>`).join('')}</div>
      <div class="asc-stats">Убито врагов: <b>${formatNum(S.kills)}</b> · боссов: <b>${S.bosses}</b> · перерождений: <b>${S.rebirths}</b> · всего пепла: <b>${formatNum(S.totalAsh)}</b></div>`;
  }

  startAscentRun(trial = null) {
    ascent.trial = trial;
    this.autoFullscreen();
    audio.init();
    this.applyAudio();
    audio.play('select');
    this.hideAll();
    this.game.start(this.ascHero, this.weaponOf(this.ascHero), 'ascent');
    if (trial) {
      const t = TRIALS.find((x) => x.id === trial);
      this.toast(`Испытание «${t.name}»: пройди ${t.goal} волн`, '#ffd070');
    }
  }

  // Итоги вылазки «Восхождения»
  showAscentResult(g, res) {
    this.hud.classList.add('hidden');
    const el = this.screens.over;
    const p = g.player;
    const r = g.run;
    const cell = (ic, label, val) => `<div class="go-cell">${icon(ic, 20)}<span>${label}</span><b>${val}</b></div>`;
    el.innerHTML = `
      <div class="panel over-panel" style="--c:${p.char.color}">
        <div class="lu-kicker">Вылазка окончена</div>
        <h2>${res.wave ? `Пройдено волн: ${res.wave}` : 'Пепел поглотил героя'}</h2>
        ${res.newBest ? `<div class="asc-newbest">${icon('crown', 16)} Новый рекорд</div>` : ''}
        <div class="ornament"></div>
        <div class="go-grid">
          ${cell('flame', 'Пепла', '+' + formatNum(r.ash))}
          ${cell('ghost', 'Душ', '+' + formatNum(r.souls))}
          ${cell('sword', 'Убийств', formatNum(g.stats.kills))}
        </div>
        ${res.quests && res.quests.length ? `<div class="bsect asc-achnew"><em>Поручения выполнены</em><div class="bchips">${res.quests.map((q) => `<div class="bchip" style="--r:#7fe39a">${icon('star', 16)}<div><b>${ascent.questText(q, q.hero && charById(q.hero).name)}</b><span>${q.reward.souls ? `+${q.reward.souls} душ` : q.reward.embers ? `+${q.reward.embers} искр` : `+${formatNum(q.reward.ash)} пепла`}</span></div></div>`).join('')}</div></div>` : ''}
        ${r.maxCombo >= 20 ? `<p class="asc-hint">Лучшая серия: <b class="n">${r.maxCombo}</b> убийств подряд</p>` : ''}
        ${res.trialDone ? `<div class="asc-trialdone">${icon('crown', 18)} Испытание «${res.trialDone.name}» пройдено: ${res.trialDone.reward}</div>` : ''}
        ${res.auto ? `<p class="asc-hint">Подмастерье вложил пепел в древо: +${res.auto} ур.</p>` : ''}
        ${res.ach.length ? `<div class="bsect asc-achnew"><em>Новые достижения</em><div class="bchips">${res.ach.map((a) => `<div class="bchip" style="--r:#ffd070">${icon(a.icon, 16)}<div><b>${a.name}</b><span>${a.desc}</span></div></div>`).join('')}</div></div>` : ''}
        <p class="asc-hint">${this.ascHint()}</p>
        ${this.buildSummary(p)}
        <div class="pause-btns">
          <button class="btn btn-primary" data-act="hub">${icon('tower', 18)} В Цитадель</button>
          <button class="btn" data-act="again">${icon('sword', 18)} Ещё вылазка</button>
        </div>
      </div>`;
    el.querySelector('[data-act=hub]').onclick = () => this.click(() => {
      this.toMenu('menu');
      this.openAscent();
    });
    el.querySelector('[data-act=again]').onclick = () => this.click(() => this.startAscentRun(ascent.trial));
    this.show('over');
  }

  // Подсказка, что купить: самое дешёвое доступное улучшение или ближайшее открытие
  ascHint() {
    const S = ascent.s;
    const un = UNLOCKS.find((u) => !ascent.unlocked(u.id) && S.bestWave >= u.wave && (!u.needs || ascent.unlocked(u.needs)));
    if (un) return `Доступно открытие: «${un.name}» за ${formatNum(un.cost)} пепла.`;
    if (ascent.rebirthGain() >= 3) return `Можно переродиться и получить ${ascent.rebirthGain()} искр.`;
    const cheap = ASH_UPGRADES.filter((u) => ascent.lvl(u.id) < u.max && ascent.nodeOpen(u)).map((u) => ({ u, c: ascent.cost(u, ascent.lvl(u.id)) })).sort((a, b) => a.c - b.c)[0];
    return cheap ? `Пепла: ${formatNum(S.ash)}. Дешевле всего сейчас — «${cheap.u.name}» за ${formatNum(cheap.c)}.` : '';
  }

  toMenu(screen) {
    const g = this.game;
    g.state = 'menu';
    g.player = null;
    g.enemies.length = 0;
    g.bullets.length = 0;
    g.projs.length = 0;
    g.gems.length = 0;
    g.pickups.length = 0;
    g.hazards.length = 0;
    g.particles.clear();
    if (g.view) g.view.reset();
    audio.intensity = 0;
    this.hud.classList.add('hidden');
    this.refreshMenu();
    this.selectHero(this.selected, true);
    this.show(screen);
  }
}
