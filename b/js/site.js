// Residence site: mobile menu, day / evening switch, videos (hero loops, film with chapters, drive-in), gallery tabs, apartment filter,
// CSV download, enquiry form (mailto), lightbox, reveal.
(() => {
  const root = document.documentElement;
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  // words of the script in the language of the page (it / en / de / fr): play video, pause video, pause, play, CSV name, mail labels, "any", mail subject
  const W = {
    it: ["Riproduci il video", "Metti in pausa il video", "Pausa", "Riproduci", "appartamenti", "Nome", "Telefono", "Appartamento", "qualsiasi", "richiesta informazioni"],
    en: ["Play the video", "Pause the video", "Pause", "Play", "apartments", "Name", "Phone", "Apartment", "any", "enquiry"],
    de: ["Video abspielen", "Video anhalten", "Pause", "Abspielen", "wohnungen", "Name", "Telefon", "Wohnung", "beliebig", "Anfrage"],
    fr: ["Lire la vidéo", "Mettre la vidéo en pause", "Pause", "Lire", "appartements", "Nom", "Téléphone", "Appartement", "indifférent", "demande d'informations"]
  }[root.lang];

  // mobile menu
  const t = document.querySelector(".nav__toggle"), m = document.getElementById("menu");
  if (t && m) {
    const menu = o => { m.classList.toggle("open", o); t.setAttribute("aria-expanded", String(o)); };
    t.addEventListener("click", () => menu(!m.classList.contains("open")));
    // Escape, a tap beside the menu or a link of the menu closes it
    document.addEventListener("keydown", e => { if (e.key === "Escape" && m.classList.contains("open")) { menu(false); t.focus(); } });
    document.addEventListener("click", e => { if (m.classList.contains("open") && !t.contains(e.target) && (!m.contains(e.target) || e.target.closest("a"))) menu(false); });
  }

  // another language: the same place of the page
  $$(".lang a").forEach(a => a.addEventListener("click", () => { a.href = a.getAttribute("href").split(/[?#]/)[0] + location.search + location.hash; }));

  // day / evening: [data-sera-*] carries the evening version, the day version is kept in data-giorno-* on first switch
  const dnBtns = $$(".dn button");
  const swap = (el, attr, key, mode) => {
    const sera = el.getAttribute("data-sera-" + key); if (sera === null) return;
    if (!el.hasAttribute("data-giorno-" + key)) el.setAttribute("data-giorno-" + key, el.getAttribute(attr) || "");
    const v = mode === "sera" ? sera : el.getAttribute("data-giorno-" + key);
    if (el.getAttribute(attr) !== v) el.setAttribute(attr, v);     // the same picture is not loaded again
  };
  const applyMode = (mode) => {
    root.setAttribute("data-mode", mode);
    dnBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.dn === mode)));
    $$("source[data-sera-srcset]").forEach(el => swap(el, "srcset", "srcset", mode));
    $$("img[data-sera-src]").forEach(el => { swap(el, "srcset", "srcset", mode); swap(el, "src", "src", mode); swap(el, "alt", "alt", mode); });
    $$("a[data-sera-href]").forEach(el => { swap(el, "href", "href", mode); swap(el, "data-pswp-srcset", "set", mode); swap(el, "data-pswp-width", "w", mode); swap(el, "data-pswp-height", "h", mode); });
    $$("[data-sera-cap]").forEach(el => {
      if (!el.hasAttribute("data-giorno-cap")) el.setAttribute("data-giorno-cap", el.textContent);
      el.textContent = el.getAttribute(mode === "sera" ? "data-sera-cap" : "data-giorno-cap");
    });
    // videos keep the file of each mode in data-src / data-sera-src / data-giorno-src; the video block below reloads the ones already loaded
    $$("video[data-sera-src]").forEach(v => { swap(v, "poster", "poster", mode); swap(v, "data-src", "src", mode); });
    $$("[data-dn-only]").forEach(el => { el.hidden = el.getAttribute("data-dn-only") !== mode; });
    try { localStorage.setItem("salvano-mode", mode); } catch (e) {}
    document.dispatchEvent(new CustomEvent("salvano:mode", { detail: mode }));
  };
  if (dnBtns.length) {
    dnBtns.forEach(b => b.addEventListener("click", () => applyMode(b.dataset.dn)));
    // the HTML is built in data-built mode; a saved choice (head script) may differ -> switch once on load
    const built = root.getAttribute("data-built") || "giorno", cur = root.getAttribute("data-mode");
    if (cur !== built) applyMode(cur);
  }

  // videos: H.264 mp4, src set only when needed; reduced motion / data saver -> loops stay on their still
  {
    const lite = matchMedia("(prefers-reduced-motion: reduce)").matches || !!(navigator.connection && navigator.connection.saveData);
    const play = v => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    const load = v => { if (v.getAttribute("src") !== v.dataset.src) { v.src = v.dataset.src; v.preload = "auto"; } };
    const loaded = v => !!v.getAttribute("src");
    // reload after the day / evening switch; "keep" = same camera path (film, drive-in): stay at the same moment
    // a quick second switch before the new file is ready keeps the first record (v._sw): one listener, the moment and play state survive
    const reload = (v, keep) => {
      if (!loaded(v) || v.getAttribute("src") === v.dataset.src) return;
      if (!v._sw) {
        v._sw = { at: v.currentTime, was: !v.paused };
        v.addEventListener("loadedmetadata", () => {
          const s = v._sw; v._sw = null;
          if (keep) { try { v.currentTime = s.at; } catch (e) {} }
          if (s.was) play(v);
        }, { once: true });
      }
      v.src = v.dataset.src;
    };
    // loops: load and play while on screen, pause when off screen
    // 13.12: the pictures of the page come first, a loop starts loading only after the page has loaded
    const ready = new Promise(r => { if (document.readyState === "complete") r(); else addEventListener("load", r, { once: true }); });
    const onScreen = (v, hold) => {
      if (!("IntersectionObserver" in window)) return;
      ready.then(() => new IntersectionObserver(es => {
        if (es[es.length - 1].isIntersecting) { if (hold && hold()) return; load(v); play(v); } else if (loaded(v)) v.pause();
      }, { rootMargin: "150px 0px" }).observe(v));
    };
    const loops = $$(".hero__film, .chap video");
    // the loop fades in over its still once playing; a clip that opens from black (data-in = its baked fade, s) only once the picture is up
    const live = v => {
      const box = v.closest(".hero__media, .chap"), fin = +v.dataset.in || 0;
      if (!fin) { v.addEventListener("playing", () => box.classList.add("is-live"), { once: true }); return; }
      box.classList.remove("is-live");
      const on = () => { if (v.currentTime >= fin) { box.classList.add("is-live"); v.removeEventListener("timeupdate", on); } };
      v.addEventListener("timeupdate", on);
    };
    loops.forEach(live);
    document.addEventListener("salvano:mode", () => loops.forEach(v => {
      if (v.dataset.in && loaded(v) && v.getAttribute("src") !== v.dataset.src) live(v);   // the new file restarts from black: back to the still meanwhile
      reload(v, false);
    }));
    if (!lite) {
      const hb = $$(".hero__play")[0], hv = $$(".hero__film")[0];
      $$(".hero__film").forEach(v => onScreen(v, () => v === hv && hb && hb.classList.contains("is-paused")));
      if (hv && hb) {
        hv.addEventListener("playing", () => { hb.hidden = false; }, { once: true });
        hb.addEventListener("click", () => {
          const stop = !hv.paused; if (stop) hv.pause(); else play(hv);
          hb.classList.toggle("is-paused", stop); hb.setAttribute("aria-label", stop ? W[0] : W[1]);
        });
      }
      $$(".chap video").forEach(v => onScreen(v));
    }

    // the film: own player, chapter captions over the picture, chapter tiles jump the film
    const cine = document.getElementById("cine");
    if (cine) {
      const q = s => cine.querySelector(s);
      const cv = q(".cine__v"), cap = q(".cine__cap"), fill = q(".cine__fill"), track = q(".cine__track"), tEl = q(".cine__time"), pp = q(".cine__pp");
      const chaps = $$(".chap"), CH = chaps.map(b => ({ t: +b.dataset.t, title: b.dataset.title, line: b.dataset.line }));
      const dur0 = +track.getAttribute("aria-valuemax") || 1;
      let cur = -1, capTimer = 0;
      const mmss = x => { x = Math.max(0, Math.floor(x)); return Math.floor(x / 60) + ":" + String(x % 60).padStart(2, "0"); };
      const ready = fn => { if (cv.readyState >= 1) fn(); else cv.addEventListener("loadedmetadata", fn, { once: true }); };
      const showCap = i => {
        const c = CH[i]; if (!c) return;
        q(".cine__no").textContent = String(i + 1).padStart(2, "0") + " / " + String(CH.length).padStart(2, "0");
        q(".cine__t").textContent = c.title; q(".cine__l").textContent = c.line;
        cap.classList.remove("is-on"); void cap.offsetWidth; cap.classList.add("is-on");
        clearTimeout(capTimer); capTimer = setTimeout(() => cap.classList.remove("is-on"), 5200);
      };
      const start = t => { load(cv); cine.classList.add("is-on"); ready(() => { if (t != null) cv.currentTime = t; play(cv); }); };
      const playPause = () => { if (cv.paused) start(null); else cv.pause(); };
      q(".cine__play").addEventListener("click", () => start(null));
      pp.addEventListener("click", playPause);
      cv.addEventListener("click", playPause);
      cv.addEventListener("play", () => { cine.classList.add("is-playing"); pp.setAttribute("aria-label", W[2]); });
      cv.addEventListener("pause", () => { cine.classList.remove("is-playing"); pp.setAttribute("aria-label", W[3]); });
      cv.addEventListener("ended", () => { cine.classList.remove("is-on"); cur = -1; chaps.forEach(b => b.classList.remove("is-active")); });
      cv.addEventListener("timeupdate", () => {
        if (cv._sw) return;                                   // day / evening file still loading: keep bar, caption and tile as they are
        const d = cv.duration || dur0, t = cv.currentTime;
        let i = 0; CH.forEach((c, k) => { if (t >= c.t) i = k; });
        fill.style.width = (t / d * 100) + "%"; tEl.textContent = mmss(t) + " / " + mmss(d); track.setAttribute("aria-valuenow", String(Math.round(t)));
        if (i !== cur) { cur = i; showCap(i); chaps.forEach((b, k) => b.classList.toggle("is-active", k === i)); }
      });
      track.addEventListener("click", e => {
        const r = track.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        load(cv); cine.classList.add("is-on"); ready(() => { cv.currentTime = f * (cv.duration || dur0); });
      });
      track.addEventListener("keydown", e => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); load(cv); cine.classList.add("is-on"); ready(() => { cv.currentTime += e.key === "ArrowRight" ? 10 : -10; }); }
      });
      q(".cine__fs").addEventListener("click", () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (cine.requestFullscreen) cine.requestFullscreen(); else if (cv.webkitEnterFullscreen) cv.webkitEnterFullscreen();
      });
      chaps.forEach(b => b.addEventListener("click", () => {
        start(+b.dataset.t);
        window.scrollTo({ top: cine.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" });
      }));
      $$("[data-watch]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); if (chaps[0]) chaps[0].click(); else start(0); }));
      document.addEventListener("salvano:mode", () => reload(cv, true));      // the evening film = the same camera path
      if ("IntersectionObserver" in window)
        new IntersectionObserver(es => { if (!es[0].isIntersecting && !cv.paused && !document.fullscreenElement) cv.pause(); }, { threshold: 0.15 }).observe(cine);
    }

    // drive-in: native controls; the file is attached when the block comes near, the switch keeps the moment
    const dv = document.querySelector(".drive__v");
    if (dv) {
      if ("IntersectionObserver" in window) new IntersectionObserver(es => {
        if (es[0].isIntersecting) { if (!loaded(dv)) { dv.preload = "metadata"; dv.src = dv.dataset.src; } }
        else if (!dv.paused) dv.pause();
      }, { rootMargin: "300px 0px" }).observe(dv);
      else dv.src = dv.dataset.src;
      document.addEventListener("salvano:mode", () => reload(dv, true));
    }
  }

  // gallery tabs (hash #esterni / #interni / #planimetrie opens a tab)
  $$(".tabs").forEach(bar => {
    const tabs = $$('[role="tab"]', bar);
    const show = (tab) => tabs.forEach(x => {
      const on = x === tab; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
      const p = document.getElementById(x.getAttribute("aria-controls")); if (p) p.hidden = !on;
    });
    tabs.forEach(x => x.addEventListener("click", () => { show(x); history.replaceState(null, "", "#" + x.id.replace("tab-", "")); }));
    const want = document.getElementById("tab-" + location.hash.slice(1));
    show(want && tabs.includes(want) ? want : tabs[0]);
  });

  // small tab groups (plan views of an apartment; apartments on the home page): [data-tabs] > role=tab buttons, .tp panels
  $$("[data-tabs]").forEach(g => {
    const tabs = $$('[role="tab"]', g).filter(t => t.closest("[data-tabs]") === g);
    if (!tabs.length) return;
    const show = t => tabs.forEach(x => {
      const on = x === t; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
      const p = document.getElementById(x.getAttribute("aria-controls")); if (p) p.classList.toggle("is-on", on);
    });
    tabs.forEach((x, i) => {
      x.addEventListener("click", () => show(x));
      x.addEventListener("keydown", e => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (d) { e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; show(n); n.focus(); }
      });
    });
    g.classList.add("tabs-js");
    show(tabs.find(x => x.getAttribute("aria-selected") === "true") || tabs[0]);
  });

  // apartment filter
  const fb = $$(".filters button");
  fb.forEach(b => b.addEventListener("click", () => {
    fb.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    const f = b.dataset.f;
    $$("tr[data-status], .apt, .sold__item").forEach(el => {
      const ok = f === "all" || el.dataset.status === f || el.dataset.floor === f;
      el.classList.toggle("hide", !ok);
    });
    const sv = document.getElementById("venduti");
    if (sv) sv.hidden = !$$(".sold__item", sv).some(x => !x.classList.contains("hide"));
  }));

  // apartment table as CSV (semicolon separated, opens in Excel with Italian settings)
  const dl = document.getElementById("dl-csv");
  if (dl) dl.addEventListener("click", () => {
    const rows = $$(".table tr").map(tr => Array.from(tr.children).slice(0, -1).map(c => '"' + c.textContent.trim().replace(/"/g, '""') + '"').join(";"));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = (document.documentElement.dataset.brand || "residenza").toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + W[4] + ".csv"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  // enquiry form: opens the mail client
  const form = document.getElementById("form");
  if (form) {
    const q = new URLSearchParams(location.search).get("app");
    if (q && form.app) form.app.value = q;
    form.addEventListener("submit", e => {
      e.preventDefault();
      const d = new FormData(form), to = form.dataset.email || "";
      const body = `${W[5]}: ${d.get("nome")}\nEmail: ${d.get("email")}\n${W[6]}: ${d.get("tel")}\n${W[7]}: ${d.get("app") || W[8]}\n\n${d.get("msg")}`;
      location.href = `mailto:${to}?subject=${encodeURIComponent((document.documentElement.dataset.brand || "Residenza") + " - " + W[9])}&body=${encodeURIComponent(body)}`;
    });
  }

  // rooms of an apartment (home page): full-width slider; the names on the frame and the numbers on the drawing switch the same slides.
  // It turns by itself only while it is in view and until the first action of the visitor (never with reduced motion).
  $$("[data-rooms]").forEach(g => {
    const box = $$("[data-slider]", g)[0], slides = $$(".axs", box), marks = $$("button[data-room]", g), num = $$(".axl__n b", box)[0];
    if (slides.length < 2) return;
    let cur = 0, shown = 0, timer = 0, seen = false, hover = false, done = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 22.12: the next picture is fetched in advance; a frame waits for its picture at most .3 s and then opens on its small blurred copy (the slide background): never an empty slide.
    // The name, the number and the frame change together, so on a slow line a room is never signed with the name of another one
    const fetchPic = i => { const p = $$("img", slides[(i + slides.length) % slides.length])[0]; p.loading = "eager"; return p; };
    const picReady = i => { const p = fetchPic(i);
      return (p.complete ? Promise.resolve() : new Promise(r => ["load", "error"].forEach(e => p.addEventListener(e, r, { once: true })))).then(() => p.decode()).catch(() => {}); };
    const show = i => {
      if (i !== cur || i === shown) return;                          // another room was chosen meanwhile
      const old = slides[shown]; shown = i;
      slides.forEach((s, k) => { s.classList.toggle("was", s === old); s.classList.toggle("is-on", k === i); });
      num.textContent = i + 1;
      marks.forEach(m => { const on = m.dataset.room === slides[i].dataset.room; m.classList.toggle("is-on", on); on ? m.setAttribute("aria-current", "true") : m.removeAttribute("aria-current"); });
      setTimeout(() => { if (slides[shown] !== old) old.classList.remove("was"); }, 950);
      fetchPic(i + 1);
    };
    const go = i => {
      i = (i + slides.length) % slides.length; if (i === cur) return;
      cur = i; Promise.race([picReady(i), new Promise(r => setTimeout(r, 300))]).then(() => show(i));
    };
    const plan = () => { clearInterval(timer); timer = 0; if (!done && seen && !hover) timer = setInterval(() => { const p = fetchPic(cur + 1); if (!document.hidden && cur === shown && p.complete && p.naturalWidth) go(cur + 1); }, 6000); };
    const hand = i => { done = true; plan(); go(i); };
    marks.forEach(m => m.addEventListener("click", () => {
      hand(slides.findIndex(s => s.dataset.room === m.dataset.room));
      if (m.classList.contains("pin")) {
        if (window.__lenis) window.__lenis.scrollTo(box); else box.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }));
    $$("[data-go]", box).forEach(b => b.addEventListener("click", () => hand(cur + (b.dataset.go === "n" ? 1 : -1))));
    box.addEventListener("keydown", e => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); hand(cur + d); } });
    let x0 = null, y0 = 0, swiped = false;
    box.addEventListener("touchstart", e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; swiped = false; }, { passive: true });
    box.addEventListener("touchend", e => {
      if (x0 === null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; hand(cur + (dx < 0 ? 1 : -1)); }
    }, { passive: true });
    // the same drag with a mouse
    let mx = null, my = 0;
    box.addEventListener("dragstart", e => e.preventDefault());
    box.addEventListener("mousedown", e => { if (e.button === 0) { mx = e.clientX; my = e.clientY; swiped = false; } });
    addEventListener("mouseup", e => {
      if (mx === null) return; const dx = e.clientX - mx, dy = e.clientY - my; mx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; setTimeout(() => { swiped = false; }, 0); hand(cur + (dx < 0 ? 1 : -1)); }
    });
    box.addEventListener("click", e => { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } else if (e.target.closest(".axs")) { done = true; plan(); } }, true);
    box.addEventListener("mouseenter", () => { hover = true; plan(); }); box.addEventListener("mouseleave", () => { hover = false; plan(); });
    box.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) { done = true; plan(); } });
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; if (seen) fetchPic(shown + 1); plan(); }, { threshold: .5 }).observe(box);
  });
  // the first room of every apartment is fetched as the section comes near: a tab never opens on an empty frame
  const firsts = $$("[data-rooms]").map(g => $$(".axs.is-on img", g)[0]).filter(Boolean);
  if (firsts.length && "IntersectionObserver" in window) {
    const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); firsts.forEach(i => { i.loading = "eager"; }); } }, { rootMargin: "1200px 0px" });
    near.observe(document.getElementById("interni") || firsts[0]);
  }
  // lightbox (PhotoSwipe) for every .lb group; data-pswp-srcset holds AVIF files up to 3840, a browser without AVIF gets the JPG of the link
  let avif = true;
  { const i = new Image(); i.onerror = () => { avif = false; }; i.src = "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAJQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAABAAAAAQAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAALW1kYXQSAAoIGAR9ogIaDQgyFxTHh4ZlAgggnlAAAAD2b2M9SPG6ZHSs"; }
  if (document.querySelector(".lb")) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "vendor/photoswipe.css"; document.head.appendChild(l);
    import("../vendor/photoswipe-lightbox.esm.js").then(({ default: PhotoSwipeLightbox }) => {
      $$(".lb").forEach(g => {
        const lb = new PhotoSwipeLightbox({ gallery: "#" + g.id, children: "a.gal__item:not([hidden])", pswpModule: () => import("../vendor/photoswipe.esm.js"),
          bgOpacity: 0.94, showHideAnimationType: "fade" });
        lb.addFilter("itemData", d => { if (!avif) { delete d.srcset; } return d; });
        lb.init();
      });
    }).catch(() => {});
  }

  // reveal on scroll
  const rv = $$(".reveal");
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
    rv.forEach(el => io.observe(el));
  } else rv.forEach(el => el.classList.add("is-in"));
})();
