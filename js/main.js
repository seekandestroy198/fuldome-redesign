/* FullDome — появление при прокрутке, меню-бургер, видео по кнопке, сворачивание SEO-текста. */

/* Появление: снизу на 20px с прозрачностью, 0,6 с, один раз. Сетки ([data-reveal-group]) —
   целиком, лесенкой по 0,07 с. Первый экран — сразу после загрузки, лесенкой.
   Если движение выключено в системе или нет IntersectionObserver — ничего не прячем. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var STEP = 0.07, MAX = 0.42;
  var groups = [].slice.call(document.querySelectorAll('[data-reveal-group]'));
  var single = [].slice.call(document.querySelectorAll('[data-reveal]')).filter(function (el) {
    return !el.closest('[data-reveal-group]');
  });

  function hide(el, delay) {
    el.classList.add('reveal');
    if (delay) el.style.setProperty('--d', Math.min(delay, MAX).toFixed(2) + 's');
  }
  function show(el) { el.classList.add('is-in'); }

  groups.forEach(function (g) {
    [].forEach.call(g.querySelectorAll('[data-reveal]'), function (el, i) { hide(el, i * STEP); });
  });
  single.forEach(function (el) { hide(el, 0); });

  // Первый экран: лесенкой по порядку, без ожидания прокрутки.
  var hero = [].slice.call(document.querySelectorAll('#hero [data-reveal]'));
  hero.forEach(function (el, i) { el.style.setProperty('--d', (0.05 + i * 0.08).toFixed(2) + 's'); });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      if (e.target.hasAttribute('data-reveal-group')) {
        [].forEach.call(e.target.querySelectorAll('[data-reveal]'), show);
      } else {
        show(e.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px' });

  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      hero.forEach(show);
      groups.forEach(function (g) { io.observe(g); });
      single.forEach(function (el) { if (!el.closest('#hero')) io.observe(el); });
    });
  });
})();

/* Видео: файлы весят 330–510 МБ, поэтому грузим только по нажатию. На телефоне — облегчённая версия. */
(function () {
  var box = document.querySelector('.video');
  if (!box) return;
  box.querySelector('.video__play').addEventListener('click', function () {
    var mobile = window.matchMedia('(max-width: 767px)').matches;
    var v = document.createElement('video');
    v.src = box.getAttribute(mobile ? 'data-video-mobile' : 'data-video-desktop');
    v.poster = box.querySelector('img').src;
    v.controls = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.setAttribute('aria-label', 'Видеопрезентация сферического кинотеатра');
    box.appendChild(v);
    box.classList.add('is-playing');
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
    v.focus();
  });
})();

/* SEO-текст в подвале: на телефоне свёрнут, кнопка раскрывает. На ПК кнопка скрыта стилями. */
(function () {
  var box = document.getElementById('seo-text');
  if (!box) return;
  var btn = box.querySelector('.seo__more');
  box.classList.add('is-collapsed');
  btn.hidden = false;
  btn.addEventListener('click', function () {
    var open = !box.classList.toggle('is-collapsed');
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Свернуть' : 'Читать полностью';
    if (!open) {
      if (window.fdLenis) window.fdLenis.scrollTo(box, { offset: -96, immediate: true });
      else box.scrollIntoView({ block: 'start' });
    }
  });
})();

(function () {
  var burger = document.querySelector('.burger');
  var nav = document.getElementById('nav');
  if (!burger || !nav) return;

  function setOpen(open) {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('is-locked', open);
    if (window.fdLenis) window.fdLenis[open ? 'stop' : 'start'](); // открытое меню не прокручивает страницу
  }

  burger.addEventListener('click', function () {
    setOpen(burger.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      burger.focus();
    }
  });

  // Если окно расширили до ПК при открытом меню — закрыть.
  window.matchMedia('(min-width: 1180px)').addEventListener('change', function (mq) {
    if (mq.matches) setOpen(false);
  });
})();
