(function () {
  var STORAGE_KEY = 'jomsubuh_theme';

  function getTheme() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch (_) {
      return 'dark';
    }
  }

  function applyTheme(theme) {
    var root = document.documentElement;
    var isLight = theme === 'light';
    root.classList.toggle('light', isLight);
    root.classList.toggle('dark', !isLight);
    root.style.colorScheme = isLight ? 'light' : 'dark';

    var btn = document.querySelector('[data-theme-toggle]');
    if (btn) {
      btn.setAttribute('aria-pressed', String(isLight));
      btn.textContent = isLight ? 'Mod Gelap' : 'Mod Cerah';
    }
  }

  applyTheme(getTheme());

  window.addEventListener('DOMContentLoaded', function () {
    applyTheme(getTheme());
    var btn = document.querySelector('[data-theme-toggle]');
    if (btn) {
      btn.addEventListener('click', function () {
        var next = getTheme() === 'light' ? 'dark' : 'light';
        try {
          window.localStorage.setItem(STORAGE_KEY, next);
        } catch (_) {}
        applyTheme(next);
      });
    }
  });

  window.addEventListener('storage', function (event) {
    if (event.key === STORAGE_KEY) {
      applyTheme(getTheme());
    }
  });
})();
