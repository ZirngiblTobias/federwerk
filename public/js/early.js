// Runs before the first paint, so colours, mode and language do not flash.
(function () {
  var r = document.documentElement, p = {}, old = [], i;
  try { // The app had another name until version 1.1: take over what was saved under it
    for (i = 0; i < localStorage.length; i++) if (/^geflecht\./.test(localStorage.key(i))) old.push(localStorage.key(i));
    old.forEach(function (k) {
      var v = localStorage.getItem(k), n = 'federwerk.' + k.slice(9);
      localStorage.removeItem(k);
      if (localStorage.getItem(n) === null) try { localStorage.setItem(n, v); } catch (e) { localStorage.setItem(k, v); }
    });
  } catch (e) { /* storage is optional */ }
  try { p = JSON.parse(localStorage.getItem('federwerk.look') || '{}') || {}; } catch (e) { /* storage is optional */ }
  if (p.theme) r.dataset.theme = p.theme;
  if (p.size) r.dataset.size = p.size;
  r.dataset.mode = p.mode || 'simple';
  r.lang = p.lang || (/^de\b/i.test(navigator.language || 'de') ? 'de' : 'en');
})();
