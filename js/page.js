/* ==========================================================================
   UNTOLD ARCHIVE — логика внутренних страниц (EN)
   Тема, cookie-баннер (ua-consent), год, форма связи.
   Каталог главной страницы обслуживает app.js — здесь он не трогается.
   ========================================================================== */

(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var store = {
    get: function (key) {
      try { return window.localStorage.getItem(key); } catch (e) { return null; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, value); } catch (e) { /* недоступно — не запоминаем */ }
    },
  };

  /* ------------------------------ Тема ----------------------------------- */

  // На главной теме управляет app.js (window.UA уже задан) — не дублируем обработчик.
  var themeToggle = $('#themeToggle');
  if (themeToggle && !window.UA) {
    themeToggle.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      store.set('ua-theme', next);
      themeToggle.setAttribute('aria-label', next === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#101113' : '#e8e9e4');
    });
  }

  /* -------------------------------- Год ---------------------------------- */

  $$('.js-year').forEach(function (node) {
    node.textContent = String(new Date().getFullYear());
  });

  /* --------------------------- Cookie-баннер ----------------------------- */

  var CONSENT_KEY = 'ua-consent';
  var banner = $('#cookieBanner');

  function readConsent() {
    var raw = store.get(CONSENT_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      return parsed && parsed.value ? parsed.value : null;
    } catch (e) {
      return null;
    }
  }

  function saveConsent(value) {
    store.set(CONSENT_KEY, JSON.stringify({ value: value, date: new Date().toISOString(), version: 1 }));
    if (banner) banner.hidden = true;
    try {
      window.dispatchEvent(new CustomEvent('ua:consent-changed', { detail: value }));
    } catch (e) { /* старые браузеры — не страшно */ }
  }

  function openBanner() {
    if (!banner) return;
    banner.hidden = false;
    var primary = $('.js-consent-all', banner);
    if (primary) primary.focus({ preventScroll: true });
  }

  if (banner) {
    if (!readConsent()) {
      // Небольшая задержка — как в макете: баннер не мелькает при первом рендере.
      window.setTimeout(openBanner, 900);
    }
    var allBtn = $('.js-consent-all', banner);
    var essBtn = $('.js-consent-essential', banner);
    if (allBtn) allBtn.addEventListener('click', function () { saveConsent('all'); });
    if (essBtn) essBtn.addEventListener('click', function () { saveConsent('essential'); });
  }

  // «Cookie settings» в подвале: баннер открывается заново, выбор можно поменять.
  $$('[data-cookie-settings]').forEach(function (node) {
    node.addEventListener('click', function (event) {
      event.preventDefault();
      openBanner();
    });
  });

  /* --------------------------- Форма связи ------------------------------- */

  var form = $('#contactForm');
  if (form) {
    var messageField = $('#contactMessage');
    var counter = $('#messageCounter');
    var deskSelect = $('#contactDesk');

    // Предвыбор стола: /contact-form/?topic=advertising и т.п.
    var params = new URLSearchParams(window.location.search);
    var topic = (params.get('topic') || params.get('desk') || '').toLowerCase();
    var topicMap = {
      advertising: 'Advertising & partnerships',
      advertise: 'Advertising & partnerships',
      press: 'Press, rights & licensing',
      tip: 'Story tip',
      correction: 'Correction or update',
      newsletter: 'Something else',
    };
    if (deskSelect && topicMap[topic]) deskSelect.value = topicMap[topic];

    if (messageField && counter) {
      var updateCounter = function () {
        counter.textContent = messageField.value.length + ' / 2000';
      };
      messageField.addEventListener('input', updateCounter);
      updateCounter();
    }

    var setError = function (field, text) {
      var wrap = field.closest('.form-row') || field.parentElement;
      var error = wrap ? wrap.querySelector('.field-error') : null;
      if (error) error.textContent = text || '';
      field.setAttribute('aria-invalid', text ? 'true' : 'false');
      return Boolean(text);
    };

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var name = $('#contactName');
      var email = $('#contactEmail');
      var desk = $('#contactDesk');
      var link = $('#contactLink');
      var message = $('#contactMessage');
      var consent = $('#contactConsent');

      var firstBad = null;
      var bad = function (field, text) {
        setError(field, text);
        if (!firstBad) firstBad = field;
      };
      var ok = function (field) { setError(field, ''); };

      if (!name.value.trim()) bad(name, 'Please add your name.'); else ok(name);
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
      if (!emailOk) bad(email, 'Please add a valid email address.'); else ok(email);
      if (!desk.value) bad(desk, 'Please choose a desk.'); else ok(desk);
      if (message.value.trim().length < 20) bad(message, 'Please give us a little more detail — at least 20 characters.'); else ok(message);
      if (!consent.checked) bad(consent, 'We need your consent before we can reply.'); else ok(consent);

      if (firstBad) {
        firstBad.focus({ preventScroll: false });
        firstBad.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }

      // Бэкенда у формы нет — открываем почтовый клиент с готовым письмом.
      var subject = '[' + desk.value + '] Message from the Untold Archive contact form';
      var lines = [
        'Name: ' + name.value.trim(),
        'Email: ' + email.value.trim(),
        'Desk: ' + desk.value,
        link.value.trim() ? 'Link: ' + link.value.trim() : null,
        '',
        message.value.trim(),
        '',
        '— sent via untoldarchive.com contact form',
      ].filter(function (line) { return line !== null; });

      var href = 'mailto:hello@untoldarchive.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));
      window.location.href = href;

      // Подтверждение на странице: письмо могло не открыться — даём адрес напрямую.
      var done = $('#formDone');
      var formBody = $('#formBody');
      var deskPlaceholder = $('#doneDesk');
      var refNode = $('#doneRef');
      if (deskPlaceholder) deskPlaceholder.textContent = desk.value;
      if (refNode) refNode.textContent = 'Reference UA-MSG-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + String(Math.floor(Math.random() * 900) + 100);
      if (formBody) formBody.hidden = true;
      if (done) done.hidden = false;
      done.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });

    var again = $('#sendAnother');
    if (again) {
      again.addEventListener('click', function () {
        var done = $('#formDone');
        var formBody = $('#formBody');
        if (done) done.hidden = true;
        if (formBody) formBody.hidden = false;
      });
    }
  }
})();
