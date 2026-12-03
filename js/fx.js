/* FullDome — эффекты: инерционная прокрутка (Lenis), звёзды на фоне всей страницы, параллакс первого экрана,
   свечение солнца за Землёй, которое разгорается, когда курсор подходит к нему.
   Один цикл requestAnimationFrame на всё. Если в системе выключена анимация — прокрутка обычная,
   звёзды нарисованы один раз и стоят, фото не двигается. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var root = document.documentElement;

  /* ---------- Инерционная прокрутка ---------- */
  var lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({
      lerp: 0.085,          // чем меньше, тем дольше «доезжает» после колеса
      smoothWheel: true,
      autoRaf: false,       // кадры даёт общий цикл ниже
      anchors: true,        // отступ под шапку Lenis берёт из scroll-padding-top в CSS
      prevent: function (node) { return !!(node.closest && node.closest('.nav')); }
    });
    window.fdLenis = lenis;
  }

  /* ---------- Звёзды ---------- */
  var cv = document.querySelector('.stars');
  var ctx = cv && cv.getContext('2d');
  if (!ctx) return;

  var COLORS = ['255,255,255', '196,216,255', '255,226,190']; // белые, холодные, тёплые

  // Заготовки рисуются один раз: картинкой рисовать быстрее, чем считать круг для каждой звезды.
  function sprite(c) { // звезда: яркое ядро и мягкий ореол
    var s = document.createElement('canvas');
    s.width = s.height = 64;
    var g = s.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(' + c + ',1)');
    gr.addColorStop(0.1, 'rgba(' + c + ',0.9)');
    gr.addColorStop(0.28, 'rgba(' + c + ',0.22)');
    gr.addColorStop(0.6, 'rgba(' + c + ',0.05)');
    gr.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return s;
  }
  function spikes(c) { // лучи-крестик у ярких звёзд, как на фото телескопа
    var s = document.createElement('canvas');
    s.width = s.height = 128;
    var g = s.getContext('2d');
    [[0, 64, 128, 64], [64, 0, 64, 128]].forEach(function (l) {
      var gr = g.createLinearGradient(l[0], l[1], l[2], l[3]);
      gr.addColorStop(0, 'rgba(' + c + ',0)');
      gr.addColorStop(0.5, 'rgba(' + c + ',0.9)');
      gr.addColorStop(1, 'rgba(' + c + ',0)');
      g.strokeStyle = gr;
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke();
    });
    return s;
  }
  var dots = COLORS.map(sprite);
  var crosses = COLORS.map(spikes);

  var W = 0, H = 0, stars = [], sparks = [];

  function makeStar() {
    var z = Math.pow(Math.random(), 2.1); // глубина 0…1: дальних больше, ближних мало
    var big = Math.random() < 0.035;      // редкие яркие звёзды с лучами
    if (big) z = 0.6 + Math.random() * 0.4;
    var r = Math.random();
    return {
      x: Math.random(), y: Math.random(), z: z, big: big,
      r: big ? 1.5 + Math.random() * 1.1 : 0.45 + z * 1.5,  // размер, px
      a: big ? 0.85 : 0.22 + z * 0.6 + Math.random() * 0.2,  // яркость
      f: 0.5 + Math.random() * 1.8, p: Math.random() * 6.283, // мерцание
      g: Math.random() * 6.283,                               // фаза перелива цвета
      c: r < 0.18 ? 1 : r < 0.3 ? 2 : 0,
      ox: 0, oy: 0, b: 0                                      // сдвиг и подсветка от курсора
    };
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, w * h > 2.2e6 ? 1 : 1.75);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Новый набор только при смене ширины: на телефоне высота меняется, когда прячется адресная строка
    if (w !== W) {
      var n = Math.round(Math.min(850, Math.max(110, (w * h) / (mouse ? 5200 : 4200))));
      stars = [];
      for (var i = 0; i < n; i++) stars.push(makeStar());
    }
    W = w; H = h;
    heroH = hero ? hero.offsetHeight : 0;
    lensSize();
    if (reduce) draw(0, window.scrollY, 0);
  }

  /* ---------- Курсор: звёзды рядом разгораются и расходятся, за курсором тают искры ---------- */
  var mx = -1e4, my = -1e4, lsx = -1e4, lsy = -1e4;
  var R = 210; // радиус влияния курсора, px

  if (mouse && !reduce) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      var dx = mx - lsx, dy = my - lsy;
      if (dx * dx + dy * dy > 14 * 14 && sparks.length < 42) {
        lsx = mx; lsy = my;
        sparks.push({
          x: mx + (Math.random() - 0.5) * 12, y: my + (Math.random() - 0.5) * 12,
          vx: (Math.random() - 0.5) * 0.04, vy: -0.01 - Math.random() * 0.035,
          t: 0, life: 800 + Math.random() * 800, r: 1 + Math.random() * 1.5,
          c: Math.random() < 0.4 ? 2 : Math.random() < 0.3 ? 1 : 0, p: Math.random() * 6.283,
          x4: Math.random() < 0.3 // часть искр с лучиками
        });
      }
    }, { passive: true });
    root.addEventListener('mouseleave', function () { mx = my = -1e4; });
  }

  /* ---------- Первый экран: фото едет медленнее страницы и сдвигается от мыши ---------- */
  var hero = document.querySelector('.hero');
  var media = hero && hero.querySelector('.hero__media');
  var sun = hero && hero.querySelector('.hero__sun');
  var heroH = 0, glow = 0;

  /* Свет из макета Figma: засветка от солнца, блик на крае Земли и блики объектива.
     Блики стоят как в настоящей камере: на оси «солнце → центр кадра» и отражаются за центр.
     Мышь лишь слегка наклоняет эту ось (как чуть повернуть камеру) и усиливает свет у солнца.
     Всё с большой инерцией, поэтому свет догоняет мышь мягко. */
  var bg = hero && hero.querySelector('.hero__bg');
  var flare = hero && hero.querySelector('.hero__flare');
  var glint = hero && hero.querySelector('.hero__glint');
  var lens = hero && hero.querySelector('.hero__lens');
  var lctx = lens && lens.getContext('2d');
  // EC — центр Земли в долях фото, ER — её радиус в долях ширины фото (замерено по картинке)
  var ECX = 0.4989, ECY = 0.3973, ER = 0.1439;
  var power = 0, tilt = 0, intro0 = 0, gax = 0, gay = 0, lastKey = '', lastSun = -1, heroY = -1;
  var LW = 0, LH = 0, ldpr = 1;

  /* Заготовки бликов рисуются один раз и размываются; в кадре их только копируют. */
  var canBlur = lctx && 'filter' in lctx;
  function mk(size, paint, blur) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    if (canBlur && blur) g.filter = 'blur(' + blur + 'px)';
    paint(g, size / 2);
    return c;
  }
  function disc(rgb) { // мягкий диск со слегка светлым краем — отражение в линзе
    return mk(256, function (g, r) {
      var gr = g.createRadialGradient(r, r, 0, r, r, r * 0.86);
      gr.addColorStop(0, 'rgba(' + rgb + ',0.45)');
      gr.addColorStop(0.7, 'rgba(' + rgb + ',0.42)');
      gr.addColorStop(0.9, 'rgba(' + rgb + ',0.6)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.beginPath(); g.arc(r, r, r * 0.86, 0, 6.283); g.fill();
    }, 9);
  }
  function hex(rgb) { // шестиугольник — форма лепестков диафрагмы
    return mk(256, function (g, r) {
      g.beginPath();
      for (var i = 0; i < 6; i++) { var a = i / 6 * 6.283 + 0.26; g[i ? 'lineTo' : 'moveTo'](r + Math.cos(a) * r * 0.78, r + Math.sin(a) * r * 0.78); }
      g.closePath();
      g.fillStyle = 'rgba(' + rgb + ',0.38)'; g.fill();
      g.strokeStyle = 'rgba(' + rgb + ',0.5)'; g.lineWidth = r * 0.06; g.stroke();
    }, 8);
  }
  function ring() { // радужное кольцо: свет раскладывается по цвету у края линзы
    return mk(256, function (g, r) {
      var gr = g.createRadialGradient(r, r, 0, r, r, r * 0.92);
      gr.addColorStop(0.68, 'rgba(0,0,0,0)');
      gr.addColorStop(0.75, 'rgba(90,120,255,0.42)');
      gr.addColorStop(0.81, 'rgba(90,255,170,0.36)');
      gr.addColorStop(0.86, 'rgba(255,230,90,0.34)');
      gr.addColorStop(0.91, 'rgba(255,90,90,0.38)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
    }, 6);
  }
  function streak() { // тонкий горизонтальный луч, как у кинообъектива
    return mk(512, function (g, r) {
      g.save(); g.translate(r, r); g.scale(1, 0.03);
      var gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, 'rgba(210,228,255,0.9)');
      gr.addColorStop(0.35, 'rgba(150,190,255,0.35)');
      gr.addColorStop(1, 'rgba(150,190,255,0)');
      g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
    }, 2);
  }
  var SP = lctx ? {
    warm: disc('255,214,170'), cold: disc('170,205,255'), pink: disc('255,180,205'), white: disc('255,244,230'),
    hexC: hex('160,200,255'), hexP: hex('255,175,200'), hexW: hex('255,228,190'),
    ring: ring(), streak: streak()
  } : null;
  // t — место на оси: 0 у солнца, 0,5 в центре кадра, 1 в отражённой точке; s — размер в долях высоты экрана; a — сила
  var GH = [
    { t: 0.16, sp: 'white', s: 0.03, a: 0.5 },
    { t: 0.3, sp: 'hexC', s: 0.07, a: 0.35 },
    { t: 0.42, sp: 'warm', s: 0.022, a: 0.6 },
    { t: 0.55, sp: 'ring', s: 0.15, a: 0.45 },
    { t: 0.66, sp: 'hexP', s: 0.05, a: 0.4 },
    { t: 0.8, sp: 'cold', s: 0.11, a: 0.22 },
    { t: 0.94, sp: 'hexW', s: 0.035, a: 0.45 },
    { t: 1.05, sp: 'pink', s: 0.2, a: 0.12 },
    { t: 1.22, sp: 'ring', s: 0.08, a: 0.3 },
    { t: -0.14, sp: 'warm', s: 0.06, a: 0.2 }
  ];

  function lensSize() {
    if (!lens) return;
    var r = bg.getBoundingClientRect();
    ldpr = Math.min(window.devicePixelRatio || 1, r.width * r.height > 2.2e6 ? 1 : 1.5);
    LW = r.width; LH = r.height;
    lens.width = Math.round(LW * ldpr); lens.height = Math.round(LH * ldpr);
    lctx.setTransform(ldpr, 0, 0, ldpr, 0, 0);
  }

  function light(dt, y, t) {
    if (!flare || !sun || !lctx) return;
    if (!intro0) intro0 = t;
    // Появление после загрузки: через 0,5 с блик плавно разгорается за 1,6 с и дальше виден всегда
    var e = Math.min(1, Math.max(0, (t - intro0 - 500) / 1600));
    var intro = e * e * (3 - 2 * e);
    var slow = 1 - Math.exp(-dt / 520); // инерция: свет догоняет мышь примерно за полсекунды
    var sr = sun.getBoundingClientRect(), br = bg.getBoundingClientRect();
    var sx = sr.left + sr.width / 2 - br.left, sy = sr.top + sr.height / 2 - br.top;
    var unit = Math.min(LH, window.innerHeight);
    // Базовая ось бликов: от солнца через центр кадра, как в настоящей камере
    var bx = LW / 2 - sx, by = unit * 0.5 - sy;
    var baseAng = Math.atan2(by, bx), len = Math.sqrt(bx * bx + by * by);

    // Курсор (только мышь): наклоняет ось не больше чем на ~29° и усиливает свет у солнца
    var inHero = mouse && mx > -1e3 && my < heroH - y;
    var near = 0, tiltT = 0;
    if (inHero) {
      var ddx = mx - br.left - sx, ddy = my - br.top - sy;
      near = Math.max(0, 1 - Math.sqrt(ddx * ddx + ddy * ddy) / Math.max(560, W * 0.34));
      var d = Math.atan2(ddy, ddx) - baseAng;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      tiltT = Math.max(-0.5, Math.min(0.5, d * 0.3));
    } else if (!mouse) {
      // Телефон: прокрутка вниз как будто поворачивает камеру: ось наклоняется до ~29° и свет чуть разгорается
      // (фото на телефоне уходит с экрана за ~0,4 высоты, поэтому поворот привязан к ней)
      var p = Math.min(1, Math.max(0, y / (window.innerHeight * 0.4)));
      tiltT = 0.5 * p;
      near = 0.55 * p;
    }
    tilt += (tiltT - tilt) * slow;
    power += ((0.55 + 0.45 * near * near) * intro - power) * slow;

    // Перерисовка только когда свет изменился: в покое холст не трогаем (иначе Firefox тормозит)
    var key = power.toFixed(3) + '|' + tilt.toFixed(3) + '|' + Math.round(sx) + '|' + Math.round(sy) + '|' + Math.round(LW);
    if (key === lastKey) return;
    lastKey = key;

    lctx.clearRect(0, 0, LW, LH);
    if (power < 0.004) {
      flare.style.setProperty('--flare', '0'); glint.style.setProperty('--glint', '0');
      return;
    }

    var ang = baseAng + tilt;
    var cxp = sx + Math.cos(ang) * len, cyp = sy + Math.sin(ang) * len; // оптический центр на наклонённой оси
    var ax = 2 * cxp - sx, ay = 2 * cyp - sy;                           // отражённая точка

    lctx.globalCompositeOperation = 'lighter';
    // Луч через солнце и бледное гало вокруг него
    var sw = LW * 0.8, sh = sw;
    lctx.globalAlpha = 0.35 * power;
    lctx.drawImage(SP.streak, sx - sw / 2, sy - sh / 2, sw, sh);
    var hs = unit * 0.62;
    lctx.globalAlpha = 0.1 * power;
    lctx.drawImage(SP.ring, sx - hs / 2, sy - hs / 2, hs, hs);
    // Отражения в линзах по оси
    for (var i = 0; i < GH.length; i++) {
      var g = GH[i], s = g.s * unit;
      var px = sx + (ax - sx) * g.t, py = sy + (ay - sy) * g.t;
      lctx.globalAlpha = Math.min(1, g.a * power * 1.3);
      lctx.drawImage(SP[g.sp], px - s / 2, py - s / 2, s, s);
    }
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = 'source-over';

    // Засветка: мягкое пятно от солнца вдоль той же оси
    var mr = media.getBoundingClientRect();
    var fw = mr.width * (0.2 + 0.1 * near), fh = fw * 0.55;
    flare.style.width = fw.toFixed(1) + 'px';
    flare.style.height = fh.toFixed(1) + 'px';
    flare.style.transform = 'translate(-50%,-50%) rotate(' + ang.toFixed(4) + 'rad) translateX(' + (fw * 0.12).toFixed(1) + 'px)';
    flare.style.setProperty('--flare', (power * 0.6).toFixed(3));

    // Блик на крае Земли: точка атмосферы, обращённая к оптическому центру (плавно, с той же инерцией)
    var ex = mr.left - br.left + ECX * mr.width, ey = mr.top - br.top + ECY * mr.height;
    var tgx = cxp - ex, tgy = cyp - ey - LH * 0.25;
    var tl = Math.sqrt(tgx * tgx + tgy * tgy) || 1;
    gax += (tgx / tl - gax) * slow; gay += (tgy / tl - gay) * slow;
    var gl = Math.sqrt(gax * gax + gay * gay) || 1, R = ER * mr.width;
    glint.style.left = (ECX * mr.width + gax / gl * R).toFixed(1) + 'px';
    glint.style.top = (ECY * mr.height + gay / gl * R).toFixed(1) + 'px';
    glint.style.setProperty('--glint', (power * 0.5).toFixed(3));
  }

  function moveHero(y, t, dt) {
    if (!media || y > heroH + 100) return;
    if (y !== heroY) { media.style.transform = 'translate3d(-50%,' + (y * 0.3).toFixed(2) + 'px,0)'; heroY = y; }

    // Солнце: чем ближе курсор, тем ярче и тем дальше оно выглядывает из-за Земли
    if (sun) {
      var target = 0;
      if (mx > -1e3 && my < heroH - y) {
        var r = sun.getBoundingClientRect();
        var dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
        var near = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / Math.max(520, W * 0.32));
        target = Math.pow(near, 1.4);
      }
      glow += (target - glow) * (1 - Math.exp(-dt / 260));
      if (Math.abs(glow - lastSun) > 0.002) { sun.style.setProperty('--sun', glow.toFixed(3)); lastSun = glow; }
    }
    light(dt, y, t);
  }

  var vel = 0;

  function draw(t, y, dt) {
    ctx.clearRect(0, 0, W, H);
    var k = 1 - Math.exp(-dt / 90); // плавность реакции звёзд на курсор
    var T = t * 0.001;
    ctx.lineCap = 'round';

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var speed = 0.05 + s.z * 0.4; // ближние едут быстрее дальних — отсюда объём
      var sx = s.x * W;
      var sy = s.y * H - y * speed;
      sx = ((sx % W) + W) % W;
      sy = ((sy % H) + H) % H;

      var gx = 0, gy = 0, gb = 0;
      var dx = sx - mx, dy = sy - my, d2 = dx * dx + dy * dy;
      if (d2 < R * R) {
        var d = Math.sqrt(d2) || 1, f = 1 - d / R;
        f *= f;
        gx = dx / d * f * 22 * (0.4 + s.z);
        gy = dy / d * f * 22 * (0.4 + s.z);
        gb = f;
      }
      s.ox += (gx - s.ox) * k; s.oy += (gy - s.oy) * k; s.b += (gb - s.b) * k;
      sx += s.ox; sy += s.oy;

      // Мерцание из двух волн разной частоты — неровное, как у настоящих звёзд сквозь воздух
      var tw = reduce ? 1 : 0.62 + 0.26 * Math.sin(T * s.f + s.p) + 0.12 * Math.sin(T * s.f * 2.9 + s.p * 1.7);
      var a = Math.min(1, s.a * tw + s.b * 0.9);
      var size = s.r * (1 + s.b * 1.0);

      // Быстрая прокрутка: ближние звёзды чуть вытягиваются в короткий штрих, дальние остаются точками
      var len = s.z > 0.45 ? Math.min(10, Math.abs(vel) * speed * 0.5) : 0;
      if (len > 2.5) {
        ctx.globalAlpha = a * 0.8;
        ctx.strokeStyle = 'rgb(' + COLORS[s.c] + ')';
        ctx.lineWidth = size * 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + (vel > 0 ? len : -len));
        ctx.stroke();
        continue;
      }

      var S = size * (s.big ? 7 : 5.5);
      ctx.globalAlpha = a;
      ctx.drawImage(dots[s.c], sx - S / 2, sy - S / 2, S, S);

      // Перелив: ближние и яркие звёзды то холоднее, то теплее
      if (!reduce && (s.big || s.z > 0.5)) {
        var shift = Math.sin(T * 0.7 + s.g);
        ctx.globalAlpha = a * 0.55 * Math.abs(shift);
        ctx.drawImage(dots[shift > 0 ? 1 : 2], sx - S / 2, sy - S / 2, S, S);
      }
      // Лучи у ярких звёзд дышат вместе с мерцанием; рядом с курсором становятся длиннее
      if (s.big || s.b > 0.35) {
        var X = S * (2.2 + s.b * 1.5) * (0.75 + 0.35 * tw);
        ctx.globalAlpha = Math.min(1, (s.big ? 0.6 : 0) + s.b * 0.5) * tw;
        ctx.drawImage(crosses[s.c], sx - X / 2, sy - X / 2, X, X);
      }
    }

    for (var j = sparks.length - 1; j >= 0; j--) {
      var p = sparks[j];
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.t >= p.life) { sparks.splice(j, 1); continue; }
      var q = 1 - p.t / p.life;
      var PS = p.r * 6.5 * (0.6 + 0.4 * q);
      var pa = Math.pow(q, 1.3) * (0.7 + 0.3 * Math.sin(t * 0.014 + p.p));
      ctx.globalAlpha = pa;
      ctx.drawImage(dots[p.c], p.x - PS / 2, p.y - PS / 2, PS, PS);
      if (p.x4) {
        ctx.globalAlpha = pa * 0.7;
        ctx.drawImage(crosses[p.c], p.x - PS, p.y - PS, PS * 2, PS * 2);
      }
    }
    ctx.globalAlpha = 1;
  }

  var last = 0, lastY = window.scrollY;
  function frame(t) {
    requestAnimationFrame(frame);
    if (lenis) lenis.raf(t);
    var dt = Math.min(50, t - (last || t));
    last = t;
    var y = lenis ? lenis.animatedScroll : window.scrollY;
    var v = lenis ? lenis.velocity : y - lastY;
    lastY = y;
    vel += (v - vel) * 0.2;
    moveHero(y, t, dt);
    draw(t, y, dt);
  }

  window.addEventListener('resize', resize);
  resize();
  if (!reduce) requestAnimationFrame(frame);
})();
