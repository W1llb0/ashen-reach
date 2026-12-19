// Полноэкранный режим. На Android и в браузерах на компьютере — Fullscreen API.
// Safari на iPhone его не даёт: там игра разворачивается, если добавить её на экран «Домой».
const root = () => document.documentElement;

export const fullscreen = {
  supported() {
    const el = root();
    return !!(el.requestFullscreen || el.webkitRequestFullscreen);
  },
  active() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  },
  // запущено как приложение с экрана «Домой»
  standalone() {
    return matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  },
  isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  },
  mobile() {
    return document.body.classList.contains('touch') || matchMedia('(pointer: coarse)').matches;
  },
  async enter() {
    const el = root();
    try {
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch (e) {
      /* браузер отказал — играем как есть */
    }
  },
  async exit() {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (e) {
      /* ничего */
    }
  },
  toggle() {
    return this.active() ? this.exit() : this.enter();
  },
};
