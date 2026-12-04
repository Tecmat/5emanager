/*
 * Tema per le pagine statiche del server (login, admin, setup, invite).
 * Applica le stesse impostazioni dell'app React (localStorage "dnd5e.ui.v1", eventualmente
 * per-account "dnd5e.ui.v1::<username>" quando c'e' una sessione salvata in dnd5e.session.v1)
 * scrivendo le CSS variable su :root, cosi' le pagine statiche seguono tema e palette dell'app.
 *
 * Le palette rispecchiano apps/web/src/uiSettings.ts (PALETTES):
 * packages/server/test/theme-sync.test.ts verifica che restino sincronizzate.
 */
(function () {
  'use strict';
  var CLASSIC_DARK = { bg: '#14110d', panel: '#201b15', panel2: '#2a231b', border: '#3e352a', text: '#ece4d4', muted: '#a3947c', accent: '#c9a227', accent2: '#8a6fd8' };
  var CLASSIC_LIGHT = { bg: '#f3edde', panel: '#fffdf4', panel2: '#efe6d0', border: '#d6c9ab', text: '#2c2517', muted: '#71654c', accent: '#9a7a0c', accent2: '#5f43d6' };
  function accentOnly(dark, light) {
    return { dark: Object.assign({}, CLASSIC_DARK, dark), light: Object.assign({}, CLASSIC_LIGHT, light) };
  }
  var PALETTES = {
    tavern: {
      dark: { bg: '#191008', panel: '#251a0f', panel2: '#312214', border: '#4d3a22', text: '#f2e8d5', muted: '#b5a284', accent: '#e3a92f', accent2: '#d96c2f' },
      light: { bg: '#efe4c8', panel: '#fbf3dd', panel2: '#f0e3c2', border: '#d3bd90', text: '#3b2f1a', muted: '#7c6b4a', accent: '#9a6b10', accent2: '#b0561d' }
    },
    arcane: {
      dark: { bg: '#0e0c1e', panel: '#1b1633', panel2: '#262052', border: '#3d3476', text: '#e9e5fa', muted: '#9d95c8', accent: '#a06cd5', accent2: '#e0b34a' },
      light: { bg: '#eeebfa', panel: '#faf8ff', panel2: '#e7e1f6', border: '#cfc5ea', text: '#2b2450', muted: '#6f679c', accent: '#7d3fc4', accent2: '#9a7a0c' }
    },
    midnight: {
      dark: { bg: '#0b1020', panel: '#131a30', panel2: '#1c2646', border: '#2e3c66', text: '#e7edff', muted: '#93a1c8', accent: '#7aa8ff', accent2: '#c792ea' },
      light: { bg: '#edf1fb', panel: '#ffffff', panel2: '#e2e9f8', border: '#c2cfe9', text: '#1b2440', muted: '#5a6690', accent: '#2f5fd0', accent2: '#8a4fb8' }
    },
    ember: {
      dark: { bg: '#141216', panel: '#1e1a21', panel2: '#2a242e', border: '#463c48', text: '#f4ece6', muted: '#b3a49e', accent: '#ff8c42', accent2: '#ff5d6c' },
      light: { bg: '#faf3ec', panel: '#fffaf4', panel2: '#f3e7d9', border: '#ddc9b3', text: '#33241a', muted: '#7d6a58', accent: '#c2571a', accent2: '#a02c3c' }
    },
    verdant: {
      dark: { bg: '#0c1611', panel: '#132219', panel2: '#1b2f23', border: '#2d4a37', text: '#e8f4ea', muted: '#9db8a5', accent: '#5fd68a', accent2: '#e3c13f' },
      light: { bg: '#eef5ea', panel: '#fbfdf7', panel2: '#e3efdd', border: '#c1d6b7', text: '#1f3023', muted: '#5d7261', accent: '#237a4b', accent2: '#9a7a0c' }
    },
    gold: { dark: CLASSIC_DARK, light: CLASSIC_LIGHT },
    forest: accentOnly({ accent: '#4caf7d', accent2: '#d8a03f' }, { accent: '#2e7d4f', accent2: '#9a7a0c' }),
    blood: accentOnly({ accent: '#d05a5a', accent2: '#8a6fd8' }, { accent: '#a82f2f', accent2: '#5f43d6' }),
    ocean: accentOnly({ accent: '#4f9dd8', accent2: '#d8a03f' }, { accent: '#2273b8', accent2: '#9a7a0c' }),
    mono: accentOnly({ accent: '#b8b8c0', accent2: '#8a6fd8' }, { accent: '#55555e', accent2: '#5f43d6' }),
    highcontrast: {
      dark: { bg: '#000000', panel: '#0d0d0d', panel2: '#181818', border: '#ffffff', text: '#ffffff', muted: '#e6e6e6', accent: '#ffd60a', accent2: '#00e5ff' },
      light: { bg: '#ffffff', panel: '#ffffff', panel2: '#f0f0f0', border: '#000000', text: '#000000', muted: '#333333', accent: '#0047ab', accent2: '#6a00b8' }
    },
    // palette per daltonismo (sincronizzate con uiSettings.ts)
    deuteranopia: accentOnly({ accent: '#4f9dd8', accent2: '#e3c13f' }, { accent: '#2273b8', accent2: '#9a7a0c' }),
    protanopia: accentOnly({ accent: '#5aa3e0', accent2: '#d8b93f' }, { accent: '#2a6fb8', accent2: '#8a6d0c' }),
    tritanopia: accentOnly({ accent: '#d86f8a', accent2: '#4fc3c9' }, { accent: '#b84a68', accent2: '#1f8f96' })
  };

  var HEX_RE = /^#[0-9a-f]{6}$/i;
  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
    if (!m) return null;
    var v = parseInt(m[1], 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return c ? 'rgba(' + c[0] + ', ' + c[1] + ', ' + c[2] + ', ' + a + ')' : hex;
  }
  function darken(hex, f) {
    var c = hexToRgb(hex);
    if (!c) return hex;
    var d = function (x) { return Math.max(0, Math.round(x * (1 - f))); };
    return '#' + [d(c[0]), d(c[1]), d(c[2])].map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  function pickRaw() {
    // prima la chiave per-account (se c'e' una sessione salvata), poi quella base del browser
    try {
      var s = localStorage.getItem('dnd5e.session.v1');
      if (s) {
        var j = JSON.parse(s);
        if (j && j.username) {
          var ns = localStorage.getItem('dnd5e.ui.v1::' + j.username);
          if (ns) return ns;
        }
      }
    } catch (e) { /* ignora */ }
    return localStorage.getItem('dnd5e.ui.v1');
  }

  function apply(raw) {
    var s;
    try { s = JSON.parse(raw); } catch (e) { return; }
    if (!s || typeof s !== 'object' || Array.isArray(s)) return;
    var root = document.documentElement;
    var theme = s.theme === 'light' || s.theme === 'dark' ? s.theme
      : (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    var pal = s.paletteId === 'custom' ? null : (PALETTES[s.paletteId] || PALETTES.gold);
    var surf = (pal || PALETTES.gold)[theme] || PALETTES.gold.dark;
    var rawAccent = HEX_RE.test(s.accent) ? s.accent : surf.accent;
    var rawAccent2 = HEX_RE.test(s.accent2) ? s.accent2 : surf.accent2;
    var accent = pal ? surf.accent : (theme === 'light' ? darken(rawAccent, 0.3) : rawAccent);
    var accent2 = pal ? surf.accent2 : (theme === 'light' ? darken(rawAccent2, 0.15) : rawAccent2);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    root.style.setProperty('--bg', surf.bg);
    root.style.setProperty('--panel', surf.panel);
    root.style.setProperty('--panel2', surf.panel2);
    root.style.setProperty('--border', surf.border);
    root.style.setProperty('--text', surf.text);
    root.style.setProperty('--muted', surf.muted);
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent2', accent2);
    root.style.setProperty('--accent-dim', rgba(accent, 0.5));
    root.style.setProperty('--stripe', rgba(accent, 0.05));
  }

  apply(pickRaw());
  window.addEventListener('storage', function (e) {
    if (e.key && (e.key === 'dnd5e.ui.v1' || e.key.indexOf('dnd5e.ui.v1::') === 0 || e.key === 'dnd5e.session.v1')) apply(pickRaw());
  });
  // espone la tabella per il test di sincronizzazione (theme-sync.test.ts)
  window.__DND5E_THEME_PALETTES = PALETTES;
})();
