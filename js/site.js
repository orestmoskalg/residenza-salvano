// Residenza Salvano: mobile menu, day / evening switch, gallery tabs, apartment filter, CSV download, enquiry form (mailto), lightbox, reveal.
(() => {
  const root = document.documentElement;
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  // mobile menu
  const t = document.querySelector(".nav__toggle"), m = document.getElementById("menu");
  if (t && m) t.addEventListener("click", () => { const o = m.classList.toggle("open"); t.setAttribute("aria-expanded", String(o)); });

  // day / evening: [data-sera-*] carries the evening version, the day version is kept in data-giorno-* on first switch
  const dnBtns = $$(".dn button");
  const swap = (el, attr, key, mode) => {
    const sera = el.getAttribute("data-sera-" + key); if (sera === null) return;
    if (!el.hasAttribute("data-giorno-" + key)) el.setAttribute("data-giorno-" + key, el.getAttribute(attr) || "");
    el.setAttribute(attr, mode === "sera" ? sera : el.getAttribute("data-giorno-" + key));
  };
  const applyMode = (mode) => {
    root.setAttribute("data-mode", mode);
    dnBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.dn === mode)));
    $$("img[data-sera-src]").forEach(el => { swap(el, "srcset", "srcset", mode); swap(el, "src", "src", mode); swap(el, "alt", "alt", mode); });
    $$("a[data-sera-href]").forEach(el => { swap(el, "href", "href", mode); swap(el, "data-pswp-width", "w", mode); swap(el, "data-pswp-height", "h", mode); });
    $$("[data-sera-cap]").forEach(el => {
      if (!el.hasAttribute("data-giorno-cap")) el.setAttribute("data-giorno-cap", el.textContent);
      el.textContent = el.getAttribute(mode === "sera" ? "data-sera-cap" : "data-giorno-cap");
    });
    $$("video[data-sera-src]").forEach(v => {
      const at = v.currentTime, playing = !v.paused;
      swap(v, "poster", "poster", mode); swap(v, "src", "src", mode);
      v.addEventListener("loadedmetadata", () => { try { v.currentTime = at; } catch (e) {} if (playing) v.play().catch(() => {}); }, { once: true });
    });
    $$("[data-dn-only]").forEach(el => { el.hidden = el.getAttribute("data-dn-only") !== mode; });
    try { localStorage.setItem("salvano-mode", mode); } catch (e) {}
  };
  if (dnBtns.length) {
    dnBtns.forEach(b => b.addEventListener("click", () => applyMode(b.dataset.dn)));
    // the HTML is built in data-built mode; a saved choice (head script) may differ -> switch once on load
    const built = root.getAttribute("data-built") || "giorno", cur = root.getAttribute("data-mode");
    if (cur !== built) applyMode(cur);
  }

  // hero loop: respect reduced motion
  const loop = document.querySelector(".hero__film");
  if (loop && matchMedia("(prefers-reduced-motion: reduce)").matches) { loop.removeAttribute("autoplay"); loop.pause(); }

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

  // apartment filter
  const fb = $$(".filters button");
  fb.forEach(b => b.addEventListener("click", () => {
    fb.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    const f = b.dataset.f;
    $$("tr[data-status], .apt").forEach(el => {
      const ok = f === "all" || el.dataset.status === f || el.dataset.floor === f;
      el.classList.toggle("hide", !ok);
    });
  }));

  // apartment table as CSV (semicolon separated, opens in Excel with Italian settings)
  const dl = document.getElementById("dl-csv");
  if (dl) dl.addEventListener("click", () => {
    const rows = $$(".table tr").map(tr => Array.from(tr.children).slice(0, 5).map(c => '"' + c.textContent.trim().replace(/"/g, '""') + '"').join(";"));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "residenza-salvano-appartamenti.csv"; document.body.appendChild(a); a.click(); a.remove();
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
      const body = `Nome: ${d.get("nome")}\nEmail: ${d.get("email")}\nTelefono: ${d.get("tel")}\nAppartamento: ${d.get("app") || "qualsiasi"}\n\n${d.get("msg")}`;
      location.href = `mailto:${to}?subject=${encodeURIComponent("Residenza Salvano - richiesta informazioni")}&body=${encodeURIComponent(body)}`;
    });
  }

  // lightbox (PhotoSwipe) for every .lb group
  if (document.querySelector(".lb")) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "vendor/photoswipe.css"; document.head.appendChild(l);
    import("../vendor/photoswipe-lightbox.esm.js").then(({ default: PhotoSwipeLightbox }) => {
      $$(".lb").forEach(g => {
        const lb = new PhotoSwipeLightbox({ gallery: "#" + g.id, children: "a.gal__item:not([hidden])", pswpModule: () => import("../vendor/photoswipe.esm.js"),
          bgOpacity: 0.94, showHideAnimationType: "fade" });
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
