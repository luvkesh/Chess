// The first screen: one table, nine ages. Every still was taken by one and the same camera, so the board stands
// where it stood while the world round it changes, age after age, inside the ring of light (film.js). As the page
// scrolls on, the eye goes in to the board and the ring clears the last still away: the live table stands behind it.
//
// It stands in the page right behind the first screen's own markup and starts at once.
(function () {
  'use strict';
  var box = document.getElementById('ages'), nav = document.getElementById('ages-nav');
  if (!box || !nav || !window.ChackmateFilm) return;
  var DIR = box.getAttribute('data-dir'), pin = box.parentNode, hero = pin.parentNode, reduce = ChackmateFilm.calm, smooth = ChackmateFilm.smooth;
  var beads = [].slice.call(nav.querySelectorAll('button[data-age]')), names = [].slice.call(nav.querySelectorAll('.age'));
  var IDS = beads.map(function (b) { return b.getAttribute('data-age'); }), N = IDS.length;
  function label(i) {
    beads.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    names.forEach(function (n, k) { n.hidden = k !== i; });
  }
  // what the line of beads is waiting for, if anything: each has a class of its own
  function hold(on, why) { nav.classList.toggle('wait-' + why, on); }

  // how far the reader has scrolled through the first screen's own stretch of the page, 0 to 1
  var gone = 0, deep = 0;
  function scrolled() {
    var far = hero.offsetHeight - pin.offsetHeight, p = far > 40 ? Math.max(0, Math.min(1, window.pageYOffset / far)) : 0;
    if (Math.abs(p - gone) > 0.002 || (p !== gone && (p === 0 || p === 1))) { gone = p; hero.style.setProperty('--hp', p.toFixed(3)); hold(p > 0.04, 'story'); }
  }
  addEventListener('scroll', scrolled, { passive: true });
  scrolled();

  // the ages come one after the other, and the story starts with the first
  var started = false;
  function next(at) { return started ? (at + 1) % N : 0; }
  var film = ChackmateFilm.reel({
    box: box, ids: IDS, first: IDS.indexOf(box.getAttribute('data-first')), shapes: /*SHAPES*/{}/*END*/, next: next,
    url: function (id, shape) { return DIR + 'age-' + id + '-' + shape + '.webp'; },
    map: function (shape) { return DIR + 'ages-' + shape + '.webp'; },
    // the eye comes to rest as the page opens, and goes in to the board as the story begins
    pose: function (P, dt, age) {
      deep += (gone - deep) * (1 - Math.exp(-dt * 9));
      P.dive = 0.10 * (1 - smooth(age / 2200)) + 0.42 * smooth(deep);
      P.leave = Math.max(0, Math.min(1, (deep - 0.3) / 0.64)); if (P.leave > 0) P.smooth();
    },
    on: {
      start: function () { started = true; hold(true, 'ring'); },
      turn: function (i) { label(i); if (film && film.seen) hero.classList.add('turning'); },
      settled: function () { hold(false, 'ring'); hero.classList.remove('turning'); },
      fail: function () { hold(false, 'ring'); },
      load: function (on) { hold(on, 'load'); }
    }
  });
  function go(i, asked) {
    if (asked) nav.setAttribute('aria-live', 'polite'); else if (!film.running) nav.removeAttribute('aria-live');
    film.go(i);
  }
  beads.forEach(function (b, i) { b.addEventListener('click', function () { go(i, true); }); });
  nav.querySelector('.ages-prev').addEventListener('click', function () { go(film.want - 1, true); });
  nav.querySelector('.ages-next').addEventListener('click', function () { go(film.want + 1, true); });
  var stop = nav.querySelector('.ages-hold');
  stop.addEventListener('click', function () { var on = stop.getAttribute('aria-pressed') !== 'true'; stop.setAttribute('aria-pressed', on); hold(on, 'hand'); });
  // the bead of the age on show fills as its time runs out (site.css), and the next one follows
  nav.addEventListener('animationend', function (e) { if (e.animationName === 'age-fill' && !reduce) go(next(film.at)); });
  if (reduce) stop.hidden = true;
  nav.addEventListener('focusin', function () { hold(true, 'focus'); });
  nav.addEventListener('focusout', function () { hold(false, 'focus'); });
  document.addEventListener('visibilitychange', function () { hold(document.hidden, 'away'); });
  function sight(on) { film.sight(on); hold(!on, 'sight'); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { sight(es[es.length - 1].isIntersecting); }, { threshold: 0 }).observe(box);
    new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) film.wake(); }, { rootMargin: '60% 0px' }).observe(box);
  } else sight(true);

  // the first change waits until the rest of the page is there, which keeps the browser busy
  hold(true, 'page');
  function ready() { var free = function () { hold(false, 'page'); }; if (window.requestIdleCallback) requestIdleCallback(free, { timeout: 4000 }); else setTimeout(free, 600); }
  if (document.readyState === 'complete') ready(); else addEventListener('load', ready);

  label(film.at);
  film.wake();
  window.ChackmateAges = { go: go, at: function () { return IDS[film.at]; }, film: film, painter: ChackmateFilm.painter, ids: IDS };
})();
