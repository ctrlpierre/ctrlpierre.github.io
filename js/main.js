/* Interface du portfolio : langue, menu, titre lettre par lettre, apparitions, texte « lu » au défilement,
   couleurs aléatoires au survol, bandeau défilant, agrandissement du CV. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Le stockage peut être bloqué (navigation privée, page isolée) : jamais d'erreur bloquante.
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* rien */ } },
  };

  // État partagé avec les animations de fond : une section claire est-elle visible ?
  window.PP = { lightVisible: true, reduceMotion };

  // ------------------------------------------------------------ titre lettre par lettre (P rouge)
  function splitName() {
    const h = $(".hero__name");
    const words = h.textContent.trim().split(/\s+/);
    h.textContent = "";
    words.forEach((word, wi) => {
      const w = document.createElement("span");
      w.style.whiteSpace = "nowrap";
      [...word].forEach((ch, i) => {
        const s = document.createElement("span");
        s.className = "hero-letter";
        s.textContent = ch;
        s.setAttribute("aria-hidden", "true");
        w.appendChild(s);
      });
      h.appendChild(w);
      if (wi < words.length - 1) h.appendChild(document.createTextNode(" "));
    });
    h.addEventListener("pointerover", (e) => {
      const l = e.target.closest(".hero-letter");
      if (!l) return;
      l.style.color = vivid(null).text;
      l.style.transform = "translateY(-3px)";
    });
    h.addEventListener("pointerout", (e) => {
      const l = e.target.closest(".hero-letter");
      if (l) { l.style.color = ""; l.style.transform = ""; }
    });
    // Au doigt : les lettres effleurées en glissant s'allument un instant ; une lettre touchée (sans glisser)
    // reste colorée jusqu'au prochain toucher ailleurs (voir onTap).
    let lastLetter = null;
    h.addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      const el = t && document.elementFromPoint(t.clientX, t.clientY);
      const l = el && el.closest && el.closest(".hero-letter");
      if (!l || l === lastLetter || !h.contains(l) || l.dataset.sticky) return;
      lastLetter = l;
      l.style.color = vivid(null).text;
      l.style.transform = "translateY(-3px)";
      setTimeout(() => { if (!l.dataset.sticky) { l.style.color = ""; l.style.transform = ""; } if (lastLetter === l) lastLetter = null; }, 700);
    }, { passive: true });
  }

  // ------------------------------------------------------------ couleur vive aléatoire au survol (héritage du site)
  // Le site est en noir, blanc et gris : la couleur n'apparaît qu'au survol. Chaque survol tire une teinte
  // saturée, éloignée d'au moins 70° de la précédente et du halo de la section en cours.
  let lastHue = null;
  const hueDist = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  function vivid(avoid) {
    let h, tries = 0;
    do {
      h = Math.floor(Math.random() * 360);
      tries++;
    } while (tries < 60 && ((lastHue !== null && hueDist(h, lastHue) < 70) || (avoid !== null && avoid !== undefined && hueDist(h, avoid) < 45)));
    lastHue = h;
    const pale = h >= 40 && h <= 195; // jaunes, verts, cyans : texte sombre par-dessus, teinte plus sombre en texte seul
    return {
      bg: `hsl(${h}, 100%, 50%)`,
      fg: pale ? "#0d0d0d" : "#ffffff",
      text: `hsl(${h}, 100%, ${pale ? 36 : 48}%)`,
      onDark: `hsl(${h}, 100%, ${h >= 200 && h <= 290 ? 74 : 62}%)`,
      glow: `hsla(${h}, 100%, 55%, 0.6)`,
      hue: h,
    };
  }
  window.PP.vivid = vivid;

  const HOV = ".btn, .chips li, .tags li, .status, .cm__tabs button, .cm__cell, .cv-modal__close, .burger, .hdr__nav a, .lang button, " +
    ".menu nav a, .menu__foot a, .foot__cols a, .workbench a, .timeline__w a, .foot__mail, .hdr__logo, .foot__sig, .hdr__social a";
  function hovOn(el) {
    const sec = el.closest(".project");
    if (sec && el.classList.contains("detail")) return; // les détails des travaux ont leur propre zone colorée
    // dans les travaux : la couleur du rond de la section ; ailleurs : une teinte vive au hasard
    // visuels des travaux : couleurs vives au hasard, comme quand les couleurs étaient visibles partout
    // visuels des travaux : une variante proche de la couleur du rond ; reste des travaux : la couleur du rond ; ailleurs : au hasard
    const c = sec && sec.__color ? (el.closest(".panel") ? harmonize(sec.__color.hue) : sec.__color) : vivid(null);
    lastHue = c.hue;
    // texte seul (liens) : teinte assombrie sur blanc, éclaircie sur les fonds gris foncé
    const textOnly = el.matches(".hdr__nav a, .hdr__social a, .lang button, .foot__cols a, .workbench a, .timeline__w a, .foot__mail");
    el.style.setProperty("--hov", textOnly ? (sec ? c.onDark : c.text) : c.bg);
    el.style.setProperty("--hov-fg", c.fg);
    el.style.setProperty("--hov-on-dark", c.onDark);
    el.classList.add("is-hov");
  }
  function hovOff(el) { el.classList.remove("is-hov"); }

  // ------------------------------------------------------------ travaux : rond de couleur qui suit la souris
  // Fond gris foncé. En entrant dans une section, une teinte vive est tirée au hasard (très différente de la
  // précédente) : un petit rond cerclé de noir suit le pointeur. Sur un « détail » (texte, chiffres, étiquettes,
  // boutons, visuel…), le rond disparaît et une zone de la même couleur, au même trait noir, apparaît sous le détail ;
  // le rond revient, de la même couleur, quand on quitte le détail.
  const DETAIL = ".project__idx, .project__ctx, .project__desc, .quote, .figures > div, .tags li, .project__links .btn, .workbench li";
  let lastGlow = null;
  // Variante « en raccord » d'une teinte : même famille de couleur, décalée de 12 à 35°
  function harmonize(base) {
    const off = (12 + Math.random() * 23) * (Math.random() < 0.5 ? -1 : 1);
    const h = Math.round((base + off + 360) % 360);
    const pale = h >= 40 && h <= 195;
    return { hue: h, bg: `hsl(${h}, 100%, 50%)`, fg: pale ? "#0d0d0d" : "#ffffff", text: `hsl(${h}, 100%, ${pale ? 36 : 48}%)`, onDark: `hsl(${h}, 100%, 62%)` };
  }
  // Encre lisible sur blanc pour une teinte donnée (tracés des visuels)
  const inkOf = (h) => `hsl(${h}, 100%, ${h >= 40 && h <= 195 ? 34 : 45}%)`;
  window.PP.harmonize = harmonize;
  window.PP.inkOf = inkOf;
  function setSectionColor(sec) {
    let c;
    do { c = vivid(null); } while (lastGlow !== null && hueDist(c.hue, lastGlow) < 90);
    lastGlow = c.hue;
    sec.__color = c;
    sec.style.setProperty("--sec-color", c.bg);
    sec.style.setProperty("--sec-fg", c.fg);
    sec.dispatchEvent(new CustomEvent("pp:seccolor", { detail: c })); // les visuels se recolorent
  }
  function initGlow() {
    // chaque section a une couleur dès le chargement (les visuels en dépendent) ; elle sert à la première entrée
    const secs = $$(".project");
    secs.forEach((sec) => { setSectionColor(sec); sec.__fresh = true; });
    secs.forEach((sec) => $$(DETAIL, sec).forEach((d) => d.classList.add("detail")));
    const works = $(".works");
    if (!works) return;
    // Un seul rond pour tout le bloc : il n'est jamais coupé entre deux projets
    const dot = document.createElement("span");
    dot.className = "cursor-dot";
    dot.setAttribute("aria-hidden", "true");
    works.appendChild(dot); // après les projets : peint au-dessus de leurs fonds, sous leur contenu
    let curSec = null, current = null;
    const place = (e) => {
      const r = works.getBoundingClientRect();
      works.style.setProperty("--mx", `${e.clientX - r.left}px`);
      works.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    const setDetail = (d) => {
      if (d === current) return;
      if (current) current.classList.remove("is-zone");
      current = d;
      if (d) d.classList.add("is-zone");
      works.classList.toggle("on-detail", !!d);
    };
    // Entrée dans un projet : nouvelle couleur (sauf la toute première, tirée au chargement), appliquée immédiatement
    const enter = (sec) => {
      if (sec === curSec) return;
      curSec = sec;
      if (!sec) return;
      if (sec.__fresh) sec.__fresh = false; else setSectionColor(sec);
      works.style.setProperty("--dot-color", sec.__color.bg);
    };
    const track = (e) => {
      place(e);
      enter(e.target.closest(".project"));
      const d = e.target.closest(DETAIL);
      setDetail(d && curSec && curSec.contains(d) ? d : null);
      // sur les visuels (images, animations) : pas de zone colorée, le rond s'efface simplement
      works.classList.toggle("on-panel", !!e.target.closest(".panel"));
      works.classList.add("is-lit");
    };
    works.addEventListener("pointerover", (e) => { if (e.pointerType !== "touch") track(e); });
    works.addEventListener("pointermove", (e) => { if (e.pointerType !== "touch") track(e); });
    works.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "touch") return;
      setDetail(null); curSec = null;
      works.classList.remove("is-lit", "on-panel");
    });
    // Au doigt : pas de rond (réservé à l'ordinateur). Toucher un détail allume sa zone (couleur de la section),
    // qui reste allumée jusqu'au prochain toucher ailleurs (voir onTap).
    touchDetail = (sec, d) => {
      if (sec && sec !== curSec) { curSec = null; enter(sec); }
      setDetail(d);
    };
  }
  let touchDetail = null;
  // Teinte du rond de la section qui contient el (pour les visuels)
  window.PP.sectionHue = (el) => {
    const sec = el && el.closest(".project");
    return sec && sec.__color ? sec.__color.hue : 230;
  };

  // ------------------------------------------------------------ titres : la police se soulève avec une ombre nette colorée
  const TITLES = ".big-title, .project__title, .timeline__t, .path__h, .rack__mod h3, .foot__cols h3, .hero__tagline, .foot__ask";
  function initTitles() {
    $$(TITLES).forEach((t) => {
      t.classList.add("title-fx");
      t.addEventListener("pointerenter", () => {
        const sec = t.closest(".project");
        t.style.setProperty("--ts", sec && sec.__color ? sec.__color.bg : vivid(null).bg);
        t.classList.add("is-up");
      });
      t.addEventListener("pointerleave", () => t.classList.remove("is-up"));
    });
    // Sur écran tactile (pas de survol) : le titre se soulève quand il traverse le milieu de l'écran pendant le défilement
    if (window.matchMedia("(hover: none)").matches && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((en) => {
        const t = en.target;
        if (en.isIntersecting) {
          const sec = t.closest(".project");
          t.style.setProperty("--ts", sec && sec.__color ? sec.__color.bg : vivid(null).bg);
          t.classList.add("is-up");
        } else t.classList.remove("is-up");
      }), { rootMargin: "-40% 0px -40% 0px" });
      $$(TITLES).forEach((t) => io.observe(t));
    }
  }
  // Souris : couleur au survol. Au doigt, pas de survol : c'est le gestionnaire de « toucher » ci-dessous qui colore.
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const el = e.target.closest(HOV);
    if (el && !el.contains(e.relatedTarget)) hovOn(el);
  });
  document.addEventListener("pointerout", (e) => {
    if (e.pointerType === "touch") return;
    const el = e.target.closest(HOV);
    if (el && !el.contains(e.relatedTarget)) hovOff(el);
  });

  // ------------------------------------------------------------ au doigt : ce qu'on touche reste coloré
  // Un « toucher » = doigt posé puis levé sans glisser (un défilement ne compte pas). L'élément touché se colore
  // et le reste jusqu'au prochain toucher ailleurs ; toucher à nouveau le même élément ne l'éteint pas.
  let sticky = null;          // { el, clear }
  let tapStart = null;
  function onTap(tgt) {
    if (!tgt || !tgt.closest) return;
    if (sticky && sticky.el.contains(tgt)) return;
    if (sticky) { sticky.clear(); sticky = null; }
    document.dispatchEvent(new CustomEvent("pp:tap", { detail: tgt })); // les visuels effacent leurs marques ailleurs
    const letter = tgt.closest(".hero-letter");
    if (letter) {
      letter.dataset.sticky = "1";
      letter.style.color = vivid(null).text; letter.style.transform = "translateY(-3px)";
      sticky = { el: letter, clear: () => { delete letter.dataset.sticky; letter.style.color = ""; letter.style.transform = ""; } };
      return;
    }
    const sec = tgt.closest(".project"), det = tgt.closest(DETAIL);
    if (sec && det && touchDetail) {
      touchDetail(sec, det);
      sticky = { el: det, clear: () => touchDetail(null, null) };
      return;
    }
    const h = tgt.closest(HOV);
    if (h) { hovOn(h); sticky = { el: h, clear: () => hovOff(h) }; }
  }
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    tapStart = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, target: e.target } : null;
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    if (tapStart && Math.hypot(t.clientX - tapStart.x, t.clientY - tapStart.y) > 10) tapStart = null;
  }, { passive: true });
  document.addEventListener("touchend", () => {
    if (tapStart) onTap(tapStart.target);
    tapStart = null;
  }, { passive: true });

  // ------------------------------------------------------------ texte qui s'allume au fil de la lecture
  const scrubBlocks = $$("[data-scrub]");
  function splitWords() {
    scrubBlocks.forEach((b) => $$("p", b).forEach((p) => {
      const words = p.textContent.replace(/[ \t\r\n]+/g, " ").trim().split(" "); // garde les espaces insécables (« : »)
      p.innerHTML = words.map((w) => `<span class="w">${w.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join(" ");
    }));
    updateScrub();
  }
  function updateScrub() {
    const vh = window.innerHeight;
    scrubBlocks.forEach((b) => {
      const r = b.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      // 0 quand le haut du bloc arrive aux 3/4 de l'écran, 1 quand son bas atteint 40 % de l'écran
      const start = vh * 0.78, end = vh * 0.42;
      const p = Math.min(1, Math.max(0, (start - r.top) / (r.height + start - end)));
      const words = $$(".w", b);
      const lit = p * (words.length + 6);
      words.forEach((w, i) => w.style.setProperty("--o", Math.max(0.13, Math.min(1, (lit - i) / 6)).toFixed(3)));
    });
  }

  // ------------------------------------------------------------ bandeau « hors-champ » : contenu doublé pour boucler
  function fillMarquee() {
    const t = $(".marquee__track");
    if (t && !reduceMotion) t.innerHTML = t.innerHTML + t.innerHTML;
  }

  // Défilement du bandeau : dérive lente et continue. Quand le curseur est sur le bandeau, la page se fige et
  // la molette pousse le bandeau (vers la gauche en descendant, vers la droite en remontant), qui ralentit
  // ensuite jusqu'à sa vitesse normale. En dehors du bandeau, la page défile normalement.
  function initMarquee() {
    const box = $(".marquee"), track = $(".marquee__track");
    if (!box || !track || reduceMotion) return;
    const DRIFT = 60;            // px/s, vitesse de croisière
    let x = 0, push = 0, last = 0, visible = true;
    box.addEventListener("wheel", (e) => {
      e.preventDefault();      // la page ne défile pas tant que la souris est sur le bandeau
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1; // lignes / pages → pixels
      const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit; // pavé tactile : geste horizontal accepté
      push += d * 9;           // impulsion en px/s, proportionnelle au défilement
      push = Math.max(-4000, Math.min(4000, push));
    }, { passive: false });
    // Au doigt : glisser sur le bandeau le fait défiler (la page ne bouge pas, comme la molette sur ordinateur).
    // Glisser vers le haut = défiler vers le bas = bandeau vers la gauche ; glisser à l'horizontale le fait suivre le doigt.
    // Au lâcher, il garde l'élan puis reprend sa dérive.
    let drag = null, vel = 0;
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch") return;
      drag = { x: e.clientX, y: e.clientY, t: performance.now() };
      vel = 0; push = 0;
      try { box.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerType !== "touch") return;
      const now = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      x += d;
      const dt = Math.max(1, now - drag.t) / 1000;
      vel = 0.7 * vel + 0.3 * (d / dt);
      drag = { x: e.clientX, y: e.clientY, t: now };
    });
    const endDrag = () => { if (!drag) return; drag = null; push = Math.max(-4000, Math.min(4000, -vel - DRIFT)); };
    box.addEventListener("pointerup", endDrag);
    box.addEventListener("pointercancel", endDrag);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(box);
    }
    const frame = (now) => {
      requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!visible || document.hidden) return;
      const half = track.scrollWidth / 2; // contenu doublé : on boucle sur une moitié
      if (!half) return;
      if (!drag) x -= (DRIFT + push) * dt; // pendant un glisser au doigt, le bandeau suit le doigt
      push *= Math.pow(0.04, dt);         // l'impulsion retombe en ~1 s
      x = ((x % half) - half) % half;     // reste dans ]-half, 0]
      track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
    };
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ langue FR / EN
  function applyLang(lang) {
    // L'anglais (langue principale) est dans la page ; le français vient de js/i18n.js
    const fr = window.I18N_FR || {};
    $$("[data-i18n]").forEach((el) => {
      const k = el.dataset.i18n;
      if (el.__base === undefined) el.__base = el.innerHTML;
      el.innerHTML = lang === "fr" && fr[k] !== undefined ? fr[k] : el.__base;
    });
    document.documentElement.lang = lang;
    $$(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
    splitWords();
    fillMarquee();
    store.set("pp.lang", lang);
    document.dispatchEvent(new Event("pp:lang")); // les visuels se retraduisent
  }
  // Le bandeau et la présentation sont réécrits par applyLang : on mémorise leur anglais AVANT toute modification.
  function initLang() {
    // Anglais par défaut pour tout le monde ; un visiteur qui choisit le français le retrouve à sa prochaine visite
    const lang = store.get("pp.lang") === "fr" ? "fr" : "en";
    $$("[data-i18n]").forEach((el) => { el.__base = el.innerHTML; });
    applyLang(lang);
    $$(".lang button").forEach((b) => b.addEventListener("click", () => applyLang(b.dataset.lang)));
  }

  // ------------------------------------------------------------ menu mobile
  function initMenu() {
    const btn = $(".burger"), menu = $("#menu");
    const set = (open) => {
      btn.setAttribute("aria-expanded", String(open));
      menu.hidden = !open;
      document.body.style.overflow = open ? "hidden" : "";
    };
    btn.addEventListener("click", () => set(menu.hidden));
    menu.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) set(false); });
    window.addEventListener("resize", () => { if (window.innerWidth > 900 && !menu.hidden) set(false); });
  }

  // ------------------------------------------------------------ apparitions
  function initReveal() {
    const groups = [".project__text > *", ".project__visual", ".workbench li", ".timeline li", ".rack__mod",
      ".big-title", ".lede", ".cv__preview", ".foot__cols > div", ".foot__ask", ".foot__mail", ".offstage__txt"];
    const els = $$(groups.join(","));
    els.forEach((el) => {
      el.setAttribute("data-reveal", "");
      const sib = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      el.style.setProperty("--d", `${Math.min(sib, 6) * 0.07}s`);
    });
    if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("is-in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
    }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    els.forEach((el) => io.observe(el));
  }

  // Sections claires visibles ? (les fonds animés se mettent en pause derrière les scènes de nuit)
  function initLightWatch() {
    if (!("IntersectionObserver" in window)) return;
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => (en.isIntersecting ? visible.add(en.target) : visible.delete(en.target)));
      window.PP.lightVisible = visible.size > 0;
    });
    $$(".hero, .manifesto, .projects__head, .path, .tools, .cv").forEach((s) => io.observe(s));
  }

  // ------------------------------------------------------------ CV : modale + zoom centré sur le point touché
  function initCv() {
    const open = $(".cv__preview"), modal = $("#cv-modal"), img = $("#cv-modal-img"), close = $(".cv-modal__close");
    if (!open || !modal) return;
    let frame = null, lastFocus = null;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const clearSizes = () => { img.style.width = ""; img.style.maxWidth = ""; img.style.maxHeight = ""; };
    const measure = (zoomed) => {
      const saved = [img.style.width, img.style.maxWidth, img.style.maxHeight];
      clearSizes(); img.classList.toggle("zoomed-in", zoomed);
      const w = parseFloat(getComputedStyle(img).width);
      [img.style.width, img.style.maxWidth, img.style.maxHeight] = saved;
      return w;
    };
    const show = () => {
      lastFocus = document.activeElement;
      img.src = $("img", open).src;
      cancelAnimationFrame(frame); clearSizes(); img.classList.remove("zoomed-in");
      modal.hidden = false; document.body.style.overflow = "hidden"; close.focus();
    };
    const hide = () => { modal.hidden = true; document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); };
    open.addEventListener("click", show);
    close.addEventListener("click", hide);
    modal.addEventListener("click", (e) => { if (e.target === modal) hide(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) hide(); });
    img.addEventListener("click", (e) => {
      e.stopPropagation(); cancelAnimationFrame(frame);
      const zoomIn = !img.classList.contains("zoomed-in");
      const cx = e.clientX, cy = e.clientY, r = img.getBoundingClientRect();
      const fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
      const w0 = parseFloat(getComputedStyle(img).width), w1 = measure(zoomIn);
      img.style.maxWidth = "none"; img.style.maxHeight = "none"; img.style.width = w0 + "px";
      const dur = reduceMotion ? 0 : 420, t0 = performance.now();
      const step = (now) => {
        const t = dur === 0 ? 1 : Math.min((now - t0) / dur, 1);
        img.style.width = w0 + (w1 - w0) * ease(t) + "px";
        const q = img.getBoundingClientRect();
        modal.scrollTop += q.top + fy * q.height - cy;
        modal.scrollLeft += q.left + fx * q.width - cx;
        if (t < 1) frame = requestAnimationFrame(step); else clearSizes();
      };
      frame = requestAnimationFrame(step);
    });
  }

  // ------------------------------------------------------------ e-mail protégé contre les robots
  // L'adresse n'apparaît nulle part dans la page : elle est reconstituée (morceaux à l'envers) seulement
  // quand une personne clique. « Écrivez-moi » ouvre directement la messagerie ; dans le pied de page,
  // « Afficher l'adresse e-mail » remplace le lien par l'adresse, cliquable.
  function initMail() {
    const addr = () => ["idorap.erreip", "rf.7n-pni.ute"].map((s) => [...s].reverse().join("")).join(String.fromCharCode(64));
    $$("[data-mail-open]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      window.location.href = "mailto:" + addr();
    }));
    $$("[data-mail-reveal]").forEach((a) => a.addEventListener("click", (e) => {
      if (!a.hasAttribute("data-mail-reveal")) return; // déjà affichée : lien mailto normal
      e.preventDefault();
      a.removeAttribute("data-mail-reveal");
      a.removeAttribute("data-i18n"); // ne plus être réécrit au changement de langue
      a.removeAttribute("role");
      a.textContent = addr();
      a.href = "mailto:" + addr();
    }));
  }

  // ------------------------------------------------------------ démarrage
  splitName();
  initLang();
  initMenu();
  initReveal();
  initLightWatch();
  initCv();
  initGlow();
  initTitles();
  initMarquee();
  initMail();
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateScrub(); ticking = false; });
  }, { passive: true });
  window.addEventListener("resize", updateScrub);
})();
