/* FullDome: форма-квиз (логика из content/fd-demo.js, изменены только sendLead и разметка галочек). Рисует квиз во всех элементах [data-fd-quiz] на странице. */
(function () {
  "use strict";

  /* Пример: заявка не отправляется.
     На живом сайте здесь отправка на fd-lead.php (см. content/fd-demo.js и ../fuldome-demo/TASK.md). */
  function sendLead(data) {
    return Promise.resolve();
  }

  var PHONE_TEXT = "+7 (952) 542-22-24";
  var PHONE_HREF = "tel:+79525422224";
  var POLICY = "https://fuldome.ru/policy.doc";
  var CHECK = '<span class="check" aria-hidden="true"><svg viewBox="0 0 18 18"><polyline points="3.5 9.5 7.5 13 14.5 5"/></svg></span>';

  var QUESTIONS = [
    { key: "city", title: "В каком городе планируете открыть кинотеатр-планетарий?", type: "text",
      placeholder: "Например, Воронеж" },
    { key: "place", title: "Где будете показывать?", type: "options", other: true,
      options: ["Торговый центр", "Школы и детские сады", "Своё помещение", "Парк или улица", "Выездные мероприятия"] },
    { key: "start", title: "Когда планируете запуск?", type: "options",
      options: ["В ближайший месяц", "В течение 3 месяцев", "В течение полугода", "Пока изучаю вопрос"] },
    { key: "payment", title: "Как планируете оплату?", type: "options", other: true,
      options: ["Собственные средства", "Лизинг", "Кредит или рассрочка", "Пока не решено"] }
  ];
  var TOTAL = QUESTIONS.length + 1;
  var uid = 0;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function stepHtml(q, i, id) {
    var h = '<div class="fd-step" data-step="' + i + '"><h3 id="' + id + "-q" + i + '">' + esc(q.title) + "</h3>";
    if (q.type === "text") {
      h += '<label class="fd-field"><input class="fd-input" data-text="' + q.key + '" type="text" autocomplete="address-level2" placeholder="' +
        esc(q.placeholder) + '" aria-labelledby="' + id + "-q" + i + '"></label><div class="fd-err" aria-live="polite"></div>';
    } else {
      h += '<div class="fd-opts" role="group" aria-labelledby="' + id + "-q" + i + '">';
      q.options.forEach(function (o) {
        h += '<button type="button" class="fd-opt" aria-pressed="false" data-val="' + esc(o) + '">' + CHECK + esc(o) + "</button>";
      });
      if (q.other) h += '<button type="button" class="fd-opt" aria-pressed="false" data-other>' + CHECK + 'Свой вариант</button>';
      h += "</div>";
      if (q.other) {
        h += '<div class="fd-other"><input class="fd-input" type="text" data-other-input placeholder="Напишите свой вариант" aria-label="Свой вариант"></div>';
      }
      h += '<div class="fd-err" aria-live="polite"></div>';
    }
    return h + "</div>";
  }

  function contactsHtml(id) {
    var n = QUESTIONS.length;
    return '<div class="fd-step" data-step="' + n + '"><h3>Куда прислать расчёт?</h3>' +
      '<div class="fd-contacts">' +
      '<label class="fd-field"><span>Имя</span><input class="fd-input" name="name" type="text" autocomplete="name" placeholder="Как к вам обращаться"></label>' +
      '<label class="fd-field"><span>Телефон *</span><input class="fd-input" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__"></label>' +
      '<label class="fd-field fd-field--wide"><span>Город</span><input class="fd-input" name="city" type="text" autocomplete="address-level2" placeholder="Ваш город"></label>' +
      '<label class="fd-field fd-field--wide"><span>Сообщение</span><textarea class="fd-input" name="message" rows="3" placeholder="Вопросы или пожелания (необязательно)"></textarea></label>' +
      '<label class="fd-agree fd-field--wide"><input class="check-input" type="checkbox" name="agree" checked>' + CHECK + '<span>Соглашаюсь с <a href="' + POLICY + '" target="_blank" rel="noopener">политикой конфиденциальности</a></span></label>' +
      '</div><div class="fd-err" aria-live="polite"></div></div>';
  }

  function render(root) {
    var id = "fdq" + (++uid);
    var h = '<form class="fd-quiz" novalidate>' +
      '<div class="fd-quiz__top"><span data-num></span><span data-pct>0%</span></div>' +
      '<div class="fd-quiz__bar" aria-hidden="true"><i></i></div>';
    QUESTIONS.forEach(function (q, i) { h += stepHtml(q, i, id); });
    h += contactsHtml(id);
    h += '<div class="fd-nav"><button type="button" class="fd-back" data-back>Назад</button>' +
      '<button type="button" class="fd-btn fd-btn--main" data-next>Далее</button></div>' +
      '<div class="fd-done" role="status"><div class="fd-done__ic"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
      '<h3>Спасибо, заявка отправлена!</h3><p>Мы перезвоним в ближайшее время. Если не хотите ждать, звоните: <a href="' + PHONE_HREF + '" style="color:#fff;font-weight:700;white-space:nowrap">' + PHONE_TEXT + "</a></p></div>" +
      "</form>";
    root.innerHTML = h;
    init(root.querySelector(".fd-quiz"));
  }

  function digits(v) { return v.replace(/\D/g, ""); }

  function formatPhone(v) {
    var d = digits(v);
    if (!d) return "";
    if (d.length > 11 && /^7[78]/.test(d)) d = d.slice(1); /* вставили 8XXXXXXXXXX после «+7 » */
    if (d[0] === "8") d = "7" + d.slice(1);
    if (d[0] !== "7") d = "7" + d;
    d = d.slice(0, 11);
    var r = "+7";
    if (d.length > 1) r += " (" + d.slice(1, 4);
    if (d.length >= 4) r += ")";
    if (d.length > 4) r += " " + d.slice(4, 7);
    if (d.length > 7) r += "-" + d.slice(7, 9);
    if (d.length > 9) r += "-" + d.slice(9, 11);
    return r;
  }

  function init(form) {
    var steps = form.querySelectorAll(".fd-step");
    var back = form.querySelector("[data-back]");
    var next = form.querySelector("[data-next]");
    var bar = form.querySelector(".fd-quiz__bar i");
    var num = form.querySelector("[data-num]");
    var pct = form.querySelector("[data-pct]");
    var answers = {};
    var cur = 0;

    function err(step, msg) { step.querySelector(".fd-err").textContent = msg || ""; }

    function show(i, focus) {
      cur = i;
      steps.forEach(function (s, k) { s.classList.toggle("is-active", k === i); });
      back.hidden = i === 0;
      num.innerHTML = i < QUESTIONS.length ? "Вопрос <b>" + (i + 1) + "</b> из " + QUESTIONS.length : "<b>Последний шаг</b>";
      var p = Math.round((i / TOTAL) * 100);
      pct.textContent = p + "%";
      bar.style.width = Math.max(p, 4) + "%";
      var last = i === TOTAL - 1;
      next.textContent = last ? "Отправить заявку" : "Далее";
      if (last && answers.city) {
        var c = form.elements.city;
        if (!c.value) c.value = answers.city;
      }
      if (focus) {
        var f = steps[i].querySelector("input[type=text], .fd-opt");
        if (f && window.matchMedia("(min-width: 769px)").matches) f.focus({ preventScroll: true });
      }
    }

    function collect(i) {
      var step = steps[i], q = QUESTIONS[i];
      if (q.type === "text") {
        var v = step.querySelector("[data-text]").value.trim();
        if (!v) { err(step, "Напишите город"); return false; }
        answers[q.key] = v;
      } else {
        var on = step.querySelector(".fd-opt.is-on");
        if (!on) { err(step, "Выберите вариант"); return false; }
        if (on.hasAttribute("data-other")) {
          var o = step.querySelector("[data-other-input]").value.trim();
          if (!o) { err(step, "Напишите свой вариант"); return false; }
          answers[q.key] = o;
        } else {
          answers[q.key] = on.getAttribute("data-val");
        }
      }
      err(step, "");
      return true;
    }

    function submit() {
      var step = steps[cur];
      var ph = form.elements.phone;
      var ok = digits(ph.value).length === 11;
      ph.classList.toggle("is-err", !ok);
      if (!ok) { err(step, "Проверьте номер телефона: нужно 11 цифр"); ph.focus(); return; }
      if (!form.elements.agree.checked) { err(step, "Нужно согласие с политикой конфиденциальности"); return; }
      err(step, "");
      var data = {
        city: answers.city, place: answers.place, start: answers.start, payment: answers.payment,
        name: form.elements.name.value.trim(),
        phone: ph.value,
        contactCity: form.elements.city.value.trim(),
        message: form.elements.message.value.trim(),
        page: location.href,
        form: form.parentNode.getAttribute("data-fd-quiz") || ""
      };
      next.disabled = true;
      next.textContent = "Отправляем…";
      sendLead(data).then(function () {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); /* закрыть клавиатуру на телефоне */
        form.classList.add("is-sent");
        form.querySelector(".fd-nav").style.display = "none";
        /* Форма стала короче, и «Спасибо» оказывается выше экрана: прокручиваем к нему.
           Второй раз — когда на телефоне закроется клавиатура и изменится высота экрана. */
        var done = form.querySelector(".fd-done");
        var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        var reveal = function () {
          /* С инерционной прокруткой (Lenis) крутим через неё, иначе она перебьёт обычную прокрутку */
          if (window.fdLenis) window.fdLenis.scrollTo(done, { offset: -(window.innerHeight - done.offsetHeight) / 2 });
          else done.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
        };
        requestAnimationFrame(reveal);
        setTimeout(reveal, 400);
      }, function () {
        next.disabled = false;
        next.textContent = "Отправить заявку";
        err(step, "Не получилось отправить. Позвоните нам: " + PHONE_TEXT);
      });
    }

    function goNext() {
      if (cur < QUESTIONS.length) {
        if (collect(cur)) show(cur + 1, true);
      } else {
        submit();
      }
    }

    form.addEventListener("click", function (e) {
      var opt = e.target.closest(".fd-opt");
      if (!opt) return;
      var step = opt.closest(".fd-step");
      step.querySelectorAll(".fd-opt").forEach(function (b) {
        b.classList.toggle("is-on", b === opt);
        b.setAttribute("aria-pressed", b === opt ? "true" : "false");
      });
      err(step, "");
      var other = step.querySelector(".fd-other");
      if (opt.hasAttribute("data-other")) {
        other.classList.add("is-open");
        other.querySelector("input").focus();
      } else {
        if (other) other.classList.remove("is-open");
        var at = cur;
        setTimeout(function () { if (cur === at) goNext(); }, 260);
      }
    });

    next.addEventListener("click", goNext);
    back.addEventListener("click", function () { if (cur > 0) show(cur - 1, true); });
    form.addEventListener("submit", function (e) { e.preventDefault(); goNext(); });
    form.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "checkbox") {
        e.preventDefault();
        goNext();
      }
    });
    form.elements.phone.addEventListener("input", function (e) {
      var el = e.target;
      if (e.inputType && e.inputType.indexOf("delete") === 0) return;
      el.value = formatPhone(el.value);
      el.classList.remove("is-err");
    });
    form.elements.phone.addEventListener("blur", function (e) { e.target.value = formatPhone(e.target.value); });
    form.elements.phone.addEventListener("focus", function (e) { if (!e.target.value) e.target.value = "+7 "; });

    show(0, false);
  }

  function start() {
    document.querySelectorAll("[data-fd-quiz]").forEach(render);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
