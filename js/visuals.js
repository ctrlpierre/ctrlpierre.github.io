/* Visuels des projets, construits à partir des vrais résultats :
   - matrices de confusion du CNN de synthèse inverse (notebook synth-param-inference, jeu de test de 2 000 sons) ;
   - sortie HRNet (vidéo du squelette) + vitesse du poignet droit (notebook sports-motion-analysis, 378 images à 60 i/s),
     courbe relevée sur la figure du notebook (tools/digitize_speed.py) ;
   - fonction Γ d'Euler (approximation de Lanczos), tracée une fois puis explorable au survol. */
(() => {
  "use strict";
  const reduce = (window.PP && window.PP.reduceMotion) || false;
  const lang = () => (document.documentElement.lang === "en" ? "en" : "fr");
  const MONO = '"IBM Plex Mono", Consolas, monospace';
  const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  // Couleurs des visuels « en raccord » avec le rond du curseur de leur section (main.js) :
  // tracés dans la teinte du rond (version lisible sur blanc), accents dans une teinte voisine.
  const PP = window.PP || {};
  const hueOf = (el) => (PP.sectionHue ? PP.sectionHue(el) : 230);
  const ink = (h) => (PP.inkOf ? PP.inkOf(h) : "#0000ff");
  const accent = (h) => (PP.harmonize ? PP.harmonize(h).bg : "#e5412d");
  const onColor = (el, fn) => { const sec = el.closest(".project"); if (sec) sec.addEventListener("pp:seccolor", fn); };

  // ====================================================================== matrices de confusion
  const CM = {
    osc: {
      labels: ["Saw Up", "Square", "Triangle", "Pulse", "Bip. Pulse", "Mod. Sine"],
      m: [[227, 2, 12, 53, 57, 6], [2, 152, 82, 0, 55, 4], [1, 51, 216, 0, 42, 19],
          [62, 0, 0, 260, 16, 6], [13, 89, 51, 1, 160, 5], [4, 0, 24, 1, 17, 310]],
    },
    filt: {
      labels: ["LowPass", "HighPass", "BandPass"],
      m: [[667, 13, 15], [10, 622, 7], [14, 26, 626]],
    },
  };
  // Explications tirées du rapport de stage (chapitre V)
  const WHY = {
    fr: {
      oddHarm: "Square et Triangle n’ont que des harmoniques impaires, aux mêmes fréquences : seule la pente de décroissance diffère - et un passe-bas agressif suffit à la gommer.",
      bip: "La Bipolar Pulse garde une empreinte rectangulaire : dans les graves, sa forme exacte devient difficile à distinguer.",
      sawPulse: "Une dent de scie et une impulsion non symétrique contiennent toutes deux harmoniques paires et impaires : leurs spectres se ressemblent.",
      modsine: "La sinusoïde modulée a une signature spectrale à part : c’est la classe la mieux reconnue.",
      filt: "Chaque filtre sculpte le spectre à sa manière : les erreurs sont rares.",
      ok: (n, t, p) => `<b>${n}</b> sons sur ${t} bien reconnus (<b>${p} %</b>).`,
      ko: (n, a, b, p) => `<b>${n}</b> sons « ${a} » pris pour « ${b} » (${p} % de la classe).`,
      idle: "Survolez ou touchez une case : la diagonale montre les bonnes prédictions, le reste les confusions.",
      truth: "vraie classe ↓", acc: "rappel",
    },
    en: {
      oddHarm: "Square and Triangle only have odd harmonics, at the same frequencies: only their decay slope differs - and a steep low-pass is enough to erase it.",
      bip: "The bipolar pulse keeps a rectangular footprint: in the low register its exact shape becomes hard to tell apart.",
      sawPulse: "A sawtooth and an asymmetric pulse both contain even and odd harmonics: their spectra look alike.",
      modsine: "The modulated sine has a spectral signature of its own: it is the best-recognised class.",
      filt: "Each filter carves the spectrum in its own way: errors are rare.",
      ok: (n, t, p) => `<b>${n}</b> of ${t} sounds recognised (<b>${p}%</b>).`,
      ko: (n, a, b, p) => `<b>${n}</b> “${a}” sounds taken for “${b}” (${p}% of the class).`,
      idle: "Hover or tap a cell: the diagonal shows correct predictions, the rest shows confusions.",
      truth: "true class ↓", acc: "recall",
    },
  };
  function why(kind, a, b) {
    const W = WHY[lang()];
    if (kind === "filt") return a === b ? "" : W.filt;
    const L = CM.osc.labels, A = L[a], B = L[b];
    const pair = (x, y) => (A === x && B === y) || (A === y && B === x);
    if (a === b) return A === "Mod. Sine" ? W.modsine : "";
    if (pair("Square", "Triangle")) return W.oddHarm;
    if (A === "Bip. Pulse" || B === "Bip. Pulse") return W.bip;
    if (pair("Saw Up", "Pulse")) return W.sawPulse;
    return "";
  }

  function confusion(root) {
    const grid = root.querySelector("[data-cm-grid]"), note = root.querySelector("[data-cm-note]");
    const tabs = [...root.querySelectorAll("[data-cm-tab]")];
    let kind = "osc";
    function render() {
      const { labels, m } = CM[kind], n = labels.length, W = WHY[lang()];
      grid.style.gridTemplateColumns = `auto repeat(${n}, minmax(0, 1fr)) auto`;
      const rows = m.map((r) => r.reduce((x, y) => x + y, 0));
      let h = `<span class="axis">${W.truth}</span>` + labels.map((l) => `<span class="lab lab--col">${l}</span>`).join("") + `<span class="axis">${W.acc}</span>`;
      m.forEach((r, i) => {
        h += `<span class="lab lab--row">${labels[i]}</span>`;
        r.forEach((v, j) => {
          const a = Math.pow(v / rows[i], 0.7); // part de la vraie classe (échelle douce pour voir les petites confusions)
          h += `<span class="cm__cell" data-i="${i}" data-j="${j}" style="--a:${(0.04 + a * 0.96).toFixed(3)};--fg:${a > 0.42 ? "#fff" : "#0d0d0d"}">${v}</span>`;
        });
        h += `<span class="cm__acc">${Math.round((100 * r[i]) / rows[i])}%</span>`;
      });
      grid.innerHTML = h;
      note.textContent = W.idle;
    }
    function explain(cell) {
      const i = +cell.dataset.i, j = +cell.dataset.j, { labels, m } = CM[kind], W = WHY[lang()];
      const tot = m[i].reduce((x, y) => x + y, 0), v = m[i][j], p = Math.round((100 * v) / tot);
      const head = i === j ? W.ok(v, tot, p) : W.ko(v, labels[i], labels[j], p);
      const w = why(kind, i, j);
      note.innerHTML = head + (w ? " " + w : "");
    }
    grid.addEventListener("pointerover", (e) => { const c = e.target.closest(".cm__cell"); if (c) explain(c); });
    grid.addEventListener("click", (e) => { const c = e.target.closest(".cm__cell"); if (c) explain(c); });
    tabs.forEach((t) => t.addEventListener("click", () => {
      kind = t.dataset.cmTab;
      tabs.forEach((b) => b.setAttribute("aria-selected", String(b === t)));
      render();
    }));
    render();
    document.addEventListener("pp:lang", render);
  }

  // ====================================================================== geste sportif : vidéo + vitesse
  const FPS = 60;
  // Vitesse du poignet droit (px/image), 378 images : brute et moyenne glissante, relevées sur la figure du notebook
  const SPEED = {
    raw: [10.1,5.3,10.1,10.1,10.1,10.1,7.1,1.2,10.1,10.1,14.2,14.2,3.6,0.6,0.6,3,10.1,10.1,10.1,10.1,14.2,14.2,13.6,13.6,7.1,7.1,4.2,4.7,10.1,10.1,6.5,1.2,10.1,10.1,4.2,4.7,10.1,10.1,6.5,6.5,30.8,30.8,13,0.6,0.6,0.6,1.3,2,2.8,3.5,4.2,10.1,10.1,7.1,0.6,0.6,0.6,7.7,14.8,22,29.1,29.6,23.1,14.2,7.7,0.6,0.6,0.6,1,1.4,1.8,10.1,10.1,4.7,0.6,0.6,0.6,1.2,1.8,2.4,3,10.1,10.1,9.5,10.1,7.1,0.6,0.6,4.2,14.2,14.2,11.9,0.6,10.1,10.1,5.9,0.6,0.6,0.6,9.5,10.1,10.1,10.1,5.9,0.6,0.6,0.6,0.9,1.2,10.1,10.1,5.9,3.6,8.3,10.1,8.3,0.6,10.1,10.1,10.1,10.1,9.5,10.1,13.6,14.2,14.2,14.2,10.1,10.1,9.5,10.1,9.5,10.1,6.5,1.2,10.1,10.1,9.5,0.6,9.5,10.1,14.2,14.2,13.6,0.6,0.6,0.6,9.5,10.1,10.1,10.1,10.1,0.6,8.3,10.1,9.5,10.1,10.1,10.1,10.1,10.1,12.5,14.2,11.3,10.1,21.9,21.9,21.9,14.2,13,10.1,9.5,10.1,21.9,21.9,21.9,14.2,26.1,29.6,23.7,21.9,21.9,14.2,23.7,30.8,29.1,30.8,27.3,27.9,27.9,43.9,131.6,166,155.3,0.6,21.9,21.9,3.6,10.1,65.8,84.2,78.3,20.2,17.2,9.5,15.4,21.9,21.9,9.5,9.5,13.6,14.2,14.2,2.4,0.6,0.6,8.3,10.1,8.3,3,5.9,10.1,10.1,0.6,0.6,0.6,9.5,10.1,10.1,6.5,10.1,9.5,8.3,10.1,21.3,21.9,21.9,3.6,0.6,0.6,8.3,10.1,10.1,10.1,10.1,1.8,10.1,14.2,13.6,10.1,10.1,3,5.9,10.1,10.1,14.2,13,10.1,10.1,10.1,10.1,10.1,10.1,7.7,13,14.2,14.2,10.1,10.1,10.1,10.1,10.1,8.9,10.1,10.1,10.1,10.1,10.1,10.1,10.1,10.1,14.2,14.2,10.1,12.5,19.6,19.6,21.9,21.9,14.8,15.4,30.8,30.8,11.9,29.6,35.6,35.6,20.2,19.6,35.6,35.6,4.7,6.5,10.1,10.1,1.2,0.6,0.6,6.5,10.1,10.1,5.3,1.2,10.1,10.1,10.1,10.1,1.2,7.7,10.1,10.1,21.9,21.9,19.6,19.6,2.4,0.6,0.6,0.6,2.1,3.6,5,6.5,10.1,10.1,10.1,10.1,10.1,10.1,5.9,10.1,10.1,10.1,10.1,4.2,0.6,0.6,0,0.8,1.6,2.4,10.1,10.1,14.2,14.2,10.1,10.1,7.1,0.6,0.6,0.6,1.1,1.5,2,2.4,2.9,3.3,3.8,4.2,10.1,10.1,3,0.6,0.6,0.6,3.6,10.1,10.1],
    smooth: [4.2,4.2,4.2,4.2,4.2,4.2,4.2,4.2,4.2,4.2,4.7,5.3,5.3,4.7,4.2,3,2.4,3,4.2,5.3,7.1,7.1,9.5,9.5,9.5,9.5,7.7,5.3,4.2,4.2,3.6,2.4,4.2,4.2,3,3,4.2,4.2,3.6,3.6,8.3,8.3,7.1,6.5,6.5,6.5,4.2,0.6,0.6,0.6,1.2,2.4,2.4,2.4,2.4,2.4,2.4,1.2,0.6,0.6,5.9,8.3,10.7,10.7,10.7,10.7,7.1,4.7,2.4,0.6,0.6,2.4,2.4,2.4,2.4,2.4,2.4,1.8,0.6,0.6,0.6,2.4,2.4,4.2,4.2,4.2,4.2,3,2.4,3,3,3,3,4.7,4.7,3.6,2.4,2.4,2.4,1.8,2.4,4.2,4.2,4.2,4.2,4.2,2.4,1.8,0.6,2.4,2.4,2.4,3,3.6,4.2,3.6,2.4,4.2,4.2,4.2,4.2,5.9,5.9,6.5,7.1,7.7,7.7,7.7,7.7,7.7,7.1,6.5,5.9,5.3,4.2,4.2,4.2,4.2,2.4,4.2,4.2,4.7,5.3,5.3,4.7,4.7,3,2.4,2.4,4.2,4.2,4.2,4.2,4.2,4.2,4.2,4.2,5.9,5.9,5.9,5.9,6.5,7.1,6.5,7.1,9.5,9.5,9.5,9.5,8.9,9.5,8.3,7.1,8.3,8.3,8.3,9.5,12.5,13,13,13,13,13,13,13.6,14.8,15.4,17.8,17.8,17.8,20.8,43.3,49.8,49.2,44.5,42.1,37.9,37.9,9.5,20.2,23.1,23.1,23.1,23.1,23.1,23.1,10.7,10.7,10.7,10.7,10.7,10.1,8.9,7.1,4.7,3,3,2.4,2.4,2.4,3,4.2,4.2,2.4,2.4,2.4,1.8,2.4,2.4,3.6,4.2,4.2,4.2,5.9,8.3,8.3,8.9,8.3,8.3,6.5,4.2,4.2,4.7,5.9,5.9,5.9,5.9,4.7,6.5,7.1,7.1,7.1,7.1,4.7,4.2,5.3,6.5,7.1,7.7,8.9,8.9,8.3,7.7,5.9,6.5,7.1,7.1,7.1,7.1,7.1,7.1,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,5.9,7.1,7.1,7.1,7.1,8.9,9.5,10.7,11.3,13,13,15.4,15.4,13.6,17.8,19.6,19.6,17.2,17.8,20.2,20.2,13.6,11.3,9.5,9.5,4.7,2.4,2.4,2.4,2.4,2.4,2.4,3,4.2,4.2,4.2,4.2,4.2,4.2,4.2,4.2,7.1,10.7,12.5,12.5,10.7,10.7,8.3,4.7,1.8,0.6,0.6,1.2,2.4,2.4,4.2,4.7,5.9,5.9,4.7,5.3,5.9,5.9,5.9,5.9,5.9,4.7,2.4,0.6,0.6,0.6,2.4,3,4.7,5.9,7.1,7.1,5.9,4.7,3.6,2.4,0.6,0.6,0.6,0.6,0.6,0.6,0.6,1.2,2.4,2.4,2.4,2.4,2.4,2.4,1.2,2.4,2.4],
  };

  function pose(root) {
    const video = root.querySelector("video"), canvas = root.querySelector("[data-pose-chart]"), read = root.querySelector("[data-pose-read]");
    const ctx = canvas.getContext("2d");
    const N = SPEED.smooth.length, VMAX = 170;
    let w = 0, h = 0, hover = null, wasPlaying = false, raf = 0, hue = hueOf(root), head = accent(hue);
    const pad = { l: 30, r: 8, t: 14, b: 18 };
    const X = (f) => pad.l + (f / (N - 1)) * (w - pad.l - pad.r);
    const Y = (v) => h - pad.b - (Math.min(v, VMAX) / VMAX) * (h - pad.t - pad.b);
    const peak = SPEED.raw.indexOf(Math.max(...SPEED.raw));

    function fit() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }
    function line(data, color, width) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = "round"; ctx.beginPath();
      data.forEach((v, f) => (f ? ctx.lineTo(X(f), Y(v)) : ctx.moveTo(X(f), Y(v))));
      ctx.stroke();
    }
    function frameNow() { return hover !== null ? hover : Math.min(N - 1, Math.round((video.currentTime || 0) * FPS)); }
    function draw() {
      if (!w) return;
      ctx.clearRect(0, 0, w, h);
      ctx.font = `10px ${MONO}`; ctx.fillStyle = "#707070"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      [0, 50, 100, 150].forEach((v) => {
        ctx.strokeStyle = "#ececec"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad.l, Y(v) + 0.5); ctx.lineTo(w - pad.r, Y(v) + 0.5); ctx.stroke();
        ctx.fillText(String(v), pad.l - 6, Y(v));
      });
      line(SPEED.raw, `hsla(${hue}, 100%, 45%, 0.32)`, 1);
      line(SPEED.smooth, "#0d0d0d", 2);
      // pic à la frappe
      ctx.fillStyle = ink(hue); ctx.beginPath(); ctx.arc(X(peak), Y(SPEED.raw[peak]), 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = `500 12px ${SANS}`; ctx.textAlign = "left"; ctx.fillStyle = "#0d0d0d";
      ctx.fillText(lang() === "en" ? "impact · 166 px/frame" : "frappe · 166 px/image", X(peak) + 8, Y(SPEED.raw[peak]) + 4);
      ctx.font = `10px ${MONO}`; ctx.fillStyle = "#707070"; ctx.textAlign = "right";
      ctx.fillText(lang() === "en" ? "frame →" : "image →", w - pad.r, h - 6);
      // tête de lecture synchronisée avec la vidéo
      const f = frameNow();
      ctx.strokeStyle = head; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(f), pad.t - 6); ctx.lineTo(X(f), h - pad.b); ctx.stroke();
      ctx.fillStyle = head; ctx.beginPath(); ctx.arc(X(f), Y(SPEED.smooth[f]), 4, 0, Math.PI * 2); ctx.fill();
      read.textContent = `frame ${String(f).padStart(3, "0")} · t = ${(f / FPS).toFixed(2)} s · v = ${SPEED.smooth[f].toFixed(1)} px/f (${lang() === "en" ? "smoothed" : "lissée"})`;
    }
    function tick() { draw(); raf = video.paused ? 0 : requestAnimationFrame(tick); }
    video.addEventListener("play", () => { if (!raf) raf = requestAnimationFrame(tick); });
    video.addEventListener("seeked", draw);
    video.addEventListener("loadedmetadata", draw);

    function seekFrom(e) {
      const r = canvas.getBoundingClientRect();
      const f = Math.round(((e.clientX - r.left - pad.l) / (r.width - pad.l - pad.r)) * (N - 1));
      hover = Math.max(0, Math.min(N - 1, f));
      if (video.readyState >= 1) video.currentTime = hover / FPS;
      draw();
    }
    canvas.addEventListener("pointerenter", () => { wasPlaying = !video.paused; video.pause(); });
    canvas.addEventListener("pointermove", seekFrom);
    canvas.addEventListener("pointerdown", seekFrom);
    canvas.addEventListener("pointerleave", () => { hover = null; if (wasPlaying && !reduce) video.play().catch(() => {}); draw(); });

    // Lecture seulement quand la vidéo est à l'écran (et jamais si « réduire les animations »)
    if (!reduce && "IntersectionObserver" in window) {
      new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting && hover === null) video.play().catch(() => {}); else video.pause();
      }), { threshold: 0.25 }).observe(video);
    }
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(canvas); else window.addEventListener("resize", fit);
    document.addEventListener("pp:lang", draw);
    onColor(root, () => { hue = hueOf(root); head = accent(hue); draw(); });
    fit();
  }

  // ====================================================================== fonction Gamma
  function gamma(canvas) {
    const ctx = canvas.getContext("2d");
    const G = 7, C = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    function Γ(x) {
      if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * Γ(1 - x)); // formule des compléments
      x -= 1;
      let a = C[0];
      const t = x + G + 0.5;
      for (let i = 1; i < G + 2; i++) a += C[i] / (x + i);
      return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
    }
    const X0 = -4.6, X1 = 5.2, Y0 = -6.5, Y1 = 8;
    let w = 0, h = 0, prog = reduce ? 1 : 0, cursor = null, started = false, hue = hueOf(canvas), dot = accent(hue);
    const X = (x) => ((x - X0) / (X1 - X0)) * w, Y = (y) => h - ((y - Y0) / (Y1 - Y0)) * h;

    function draw() {
      if (!w) return;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      for (let x = Math.ceil(X0); x <= X1; x++) { ctx.strokeStyle = "#efefef"; ctx.beginPath(); ctx.moveTo(X(x) + 0.5, 0); ctx.lineTo(X(x) + 0.5, h); ctx.stroke(); }
      for (let y = Math.ceil(Y0); y <= Y1; y += 2) { ctx.strokeStyle = "#efefef"; ctx.beginPath(); ctx.moveTo(0, Y(y) + 0.5); ctx.lineTo(w, Y(y) + 0.5); ctx.stroke(); }
      ctx.strokeStyle = "#0d0d0d";
      ctx.beginPath(); ctx.moveTo(0, Y(0) + 0.5); ctx.lineTo(w, Y(0) + 0.5); ctx.moveTo(X(0) + 0.5, 0); ctx.lineTo(X(0) + 0.5, h); ctx.stroke();
      ctx.setLineDash([3, 5]); ctx.strokeStyle = "#b5b5b5";
      for (let n = -4; n <= -1; n++) { ctx.beginPath(); ctx.moveTo(X(n) + 0.5, 0); ctx.lineTo(X(n) + 0.5, h); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.font = `10px ${MONO}`; ctx.fillStyle = "#707070"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      for (let x = -4; x <= 5; x++) if (x) ctx.fillText(String(x), X(x), Y(0) + 14);
      const xEnd = X0 + (X1 - X0) * prog;
      ctx.strokeStyle = ink(hue); ctx.lineWidth = 2.2; ctx.beginPath();
      let pen = false;
      for (let px = 0; px <= w; px++) {
        const x = X0 + (px / w) * (X1 - X0);
        if (x > xEnd) break;
        const y = Γ(x);
        if (!isFinite(y) || y > Y1 + 4 || y < Y0 - 4 || (x <= 0 && Math.abs(x - Math.round(x)) < 0.004)) { pen = false; continue; }
        pen ? ctx.lineTo(px, Y(y)) : ctx.moveTo(px, Y(y));
        pen = true;
      }
      ctx.stroke();
      ctx.font = `500 14px ${SANS}`; ctx.textAlign = "left";
      for (let n = 1; n <= 4; n++) {
        if (n > xEnd) break;
        const v = [1, 1, 2, 6][n - 1];
        ctx.fillStyle = "#0d0d0d"; ctx.beginPath(); ctx.arc(X(n), Y(v), 3.5, 0, Math.PI * 2); ctx.fill();
        const lab = `${n - 1}! = ${v}`, lw = ctx.measureText(lab).width;
        ctx.fillText(lab, X(n) + 7 + lw > w - 4 ? X(n) - 7 - lw : X(n) + 7, Y(v) - 8); // jamais coupée au bord
      }
      ctx.font = `600 20px ${SANS}`; ctx.fillStyle = "#0d0d0d"; ctx.fillText("Γ(x)", X(2.6), Y(7.1));
      if (cursor !== null && prog >= 1) {
        const v = Γ(cursor);
        if (isFinite(v) && v < Y1 && v > Y0) {
          ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(X(cursor), Y(v), 5, 0, Math.PI * 2); ctx.fill();
          const txt = `Γ(${cursor.toFixed(2)}) = ${v.toFixed(3)}`, right = X(cursor) > w * 0.7;
          ctx.font = `12px ${MONO}`; const tw = ctx.measureText(txt).width;
          const tx = right ? X(cursor) - 10 - tw : X(cursor) + 10, ty = Math.max(16, Y(v) - 14);
          ctx.fillStyle = "rgba(255, 255, 255, 0.92)"; ctx.fillRect(tx - 4, ty - 12, tw + 8, 17); // fond blanc : lisible par-dessus les étiquettes
          ctx.fillStyle = "#0d0d0d"; ctx.textAlign = "left"; ctx.fillText(txt, tx, ty);
        }
      }
    }
    function fit() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }
    function play() {
      if (started) return;
      started = true;
      const t0 = performance.now();
      const step = (now) => { prog = Math.min(1, (now - t0) / 2600); draw(); if (prog < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    const follow = (e) => { const r = canvas.getBoundingClientRect(); cursor = X0 + ((e.clientX - r.left) / r.width) * (X1 - X0); draw(); };
    canvas.addEventListener("pointerdown", follow); // au doigt : toucher ou glisser à l'horizontale affiche Γ(x)
    canvas.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); cursor = X0 + ((e.clientX - r.left) / r.width) * (X1 - X0); draw(); });
    canvas.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "touch") { cursor = null; draw(); } // au doigt : la valeur reste affichée…
    });
    document.addEventListener("pp:tap", (e) => { // … jusqu'au prochain toucher ailleurs
      if (cursor !== null && !canvas.contains(e.detail)) { cursor = null; draw(); }
    });
    onColor(canvas, () => { hue = hueOf(canvas); dot = accent(hue); draw(); });
    if (!reduce && "IntersectionObserver" in window) {
      new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) play(); }), { threshold: 0.4 }).observe(canvas);
    } else prog = 1;
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(canvas); else window.addEventListener("resize", fit);
    fit();
  }

  document.querySelectorAll("[data-cm]").forEach(confusion);
  document.querySelectorAll("[data-pose]").forEach(pose);
  document.querySelectorAll('canvas[data-viz="gamma"]').forEach(gamma);
})();
