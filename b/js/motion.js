// Residence site, 11.12: motion layer on top of site.js (which keeps videos, day / evening, lightbox, filters, form).
// Lenis smooth scroll + GSAP ScrollTrigger when present; every effect degrades to IntersectionObserver or to nothing.
// Without JS (or with reduced motion) the page is complete and static.
(() => {
  const root = document.documentElement, body = document.body;
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const G = window.gsap, ST = window.ScrollTrigger;
  const io = (els, fn, opts) => {
    if (!("IntersectionObserver" in window)) { els.forEach(el => fn(el)); return; }
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { fn(e.target); o.unobserve(e.target); } }), opts || { rootMargin: "0px 0px -8% 0px" });
    els.forEach(el => o.observe(el));
  };

  // ---- smooth scroll
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.1, wheelMultiplier: 0.95, anchors: { offset: -90 } });
    window.__lenis = lenis;
    if (G && ST) { G.registerPlugin(ST); lenis.on("scroll", ST.update); G.ticker.add(t => lenis.raf(t * 1000)); G.ticker.lagSmoothing(0); }
    else { const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  } else if (G && ST) G.registerPlugin(ST);

  // ---- nav: solid after the hero, hides on the way down, back on the way up; menu overlay
  const nav = document.getElementById("nav"), hasHero = body.classList.contains("has-hero");
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    if (nav) {
      if (hasHero) nav.classList.toggle("is-solid", y > innerHeight * 0.72);
      nav.classList.toggle("is-hidden", y > 260 && y > lastY + 2 && !nav.classList.contains("menu-open"));
      if (y < lastY - 2) nav.classList.remove("is-hidden");
    }
    lastY = y;
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const tg = document.querySelector(".nav__toggle"), menu = document.getElementById("menu");
  if (tg && nav && menu) tg.addEventListener("click", () => {
    const open = menu.classList.contains("open");                 // site.js already toggled it
    nav.classList.toggle("menu-open", open); tg.textContent = open ? ({ en: "Close", de: "Schließen", fr: "Fermer" }[document.documentElement.lang] || "Chiudi") : "Menu";
    if (lenis) open ? lenis.stop() : lenis.start();
  });
  $$("#menu a").forEach(a => a.addEventListener("click", () => { if (lenis) lenis.start(); }));

  // ---- headings: words rise from a mask
  const split = el => {
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
            const ln = document.createElement("span"); ln.className = "ln";
            const w = document.createElement("span"); w.className = "w"; w.textContent = p; ln.appendChild(w); frag.appendChild(ln);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    $$(".w", el).forEach((w, i) => { w.style.transitionDelay = (i * 0.045).toFixed(3) + "s"; });
  };
  const rises = $$(".rise");
  if (!reduce) { rises.forEach(split); io(rises, el => el.classList.add("is-in")); } else rises.forEach(el => el.classList.add("is-in"));

  // ---- image masks
  const clips = $$(".clip");
  if (!reduce) io(clips, el => el.classList.add("is-in"), { rootMargin: "0px 0px -12% 0px" }); else clips.forEach(el => el.classList.add("is-in"));

  // ---- statement: words light up while it scrolls through
  $$("[data-words]").forEach(el => {
    const ws = [];
    const walk = node => Array.from(node.childNodes).forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(" ")); return; }
          const w = document.createElement("span"); w.className = "w"; w.textContent = p; frag.appendChild(w); ws.push(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
    if (reduce || !(G && ST)) { ws.forEach(w => w.style.opacity = 1); return; }
    G.to(ws, { opacity: 1, stagger: 0.08, ease: "none", scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true } });
  });

  // ---- numbers count up once
  const counts = $$("[data-count]");
  if (!reduce) io(counts, el => {
    const to = +el.dataset.count, t0 = performance.now(), d = 1400;
    const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(step); };
    el.textContent = "0"; requestAnimationFrame(step);
  });

  // ---- parallax: hero media, full-bleed frames, CTA background
  if (!reduce && G && ST) {
    const hm = document.querySelector(".hero:not(.phero) .hero__media, .phero .hero__media");
    if (hm) G.to(hm, { yPercent: 14, scale: 1.06, ease: "none", scrollTrigger: { trigger: hm.parentElement, start: "top top", end: "bottom top", scrub: true } });
    const hb = document.querySelector(".hero__body");
    if (hb) G.to(hb, { yPercent: -18, opacity: 0.2, ease: "none", scrollTrigger: { trigger: hb.closest(".hero"), start: "top top", end: "bottom top", scrub: true } });
    $$("[data-par]").forEach(f => {
      const im = f.querySelector("img"); if (!im) return;
      G.fromTo(im, { yPercent: -7, scale: 1.14 }, { yPercent: 7, scale: 1.14, ease: "none", scrollTrigger: { trigger: f, start: "top bottom", end: "bottom top", scrub: true } });
    });
  }

  // ---- architecture: index follows the step on screen
  const steps = $$(".step"), items = $$(".arch__nav li");
  if (steps.length && items.length && "IntersectionObserver" in window) {
    const o = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { const i = +e.target.dataset.step; items.forEach((li, k) => li.classList.toggle("is-on", k === i)); }
    }), { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(s => o.observe(s));
    items[0].classList.add("is-on");
  }

  // ---- floors explorer
  const fxt = $$(".fx__tab");
  if (fxt.length) {
    root.classList.add("fx-js");
    const show = b => fxt.forEach(x => {
      const on = x === b; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
      const p = document.getElementById(x.getAttribute("aria-controls")); if (p) p.classList.toggle("is-on", on);
    });
    fxt.forEach((b, i) => {
      b.addEventListener("click", () => show(b));
      b.addEventListener("keydown", e => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault(); const n = fxt[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : fxt.length - 1)) % fxt.length]; show(n); n.focus();
      });
    });
    show(fxt[0]);
  }

  // ---- day / evening compare
  $$(".cmp").forEach(c => {
    const r = c.querySelector("input"); if (!r) return;
    const set = () => c.style.setProperty("--x", r.value + "%"); r.addEventListener("input", set); set();
    if (!reduce && G && ST) {                                  // a short hint sweep the first time it comes into view
      const o = { v: 50 };
      ST.create({ trigger: c, start: "top 70%", once: true, onEnter: () => G.fromTo(o, { v: 78 }, { v: 50, duration: 1.6, ease: "power3.inOut", onUpdate: () => { r.value = o.v; set(); } }) });
    }
  });

  // ---- interiors: horizontal track pinned on desktop, native swipe elsewhere
  const hs = document.querySelector(".hs"), track = hs && hs.querySelector(".hs__track");
  if (hs && track && !reduce && G && ST && matchMedia("(min-width: 981px)").matches) {
    root.classList.add("js-pin");
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    G.to(track, { x: () => -dist(), ease: "none",
      scrollTrigger: { trigger: hs, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 } });
  }

  // ---- page change: a short curtain between pages of the site
  const cur = document.querySelector(".curtain");
  if (cur && !reduce) {
    root.classList.add("is-entering");
    requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.remove("is-entering"); root.classList.add("is-entered"); }));
    addEventListener("pageshow", e => { if (e.persisted) { cur.classList.remove("is-out"); root.classList.remove("is-entering"); } });
    document.addEventListener("click", e => {
      const a = e.target.closest("a"); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const href = a.getAttribute("href") || "";
      if (a.target || a.hasAttribute("download") || a.classList.contains("gal__item") || !/^[\w-]+\.html([?#].*)?$/.test(href)) return;
      if (href.split("#")[0] === location.pathname.split("/").pop()) return;
      e.preventDefault(); cur.classList.add("is-out"); setTimeout(() => { location.href = href; }, 520);
    });
  }

  // images and fonts change heights: let ScrollTrigger measure again
  if (ST) { addEventListener("load", () => ST.refresh()); if (document.fonts) document.fonts.ready.then(() => ST.refresh()); }
})();
