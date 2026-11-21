// Side-by-side layout diff used to verify the replica against the live Webflow
// site in Chrome (run via the browser tool's JavaScript runner).
//   1. On the local site (http://127.0.0.1:4399): paste this file, then
//      `await __H.go("/", "https://partnersforpetsal.com")` — captures the page at
//      1920×1080 and 390×844 in same-origin iframes and navigates to the live
//      site carrying the snapshots AND this harness's source in the URL hash
//      (never sent to a server).
//   2. On the live page: `eval(decodeURIComponent(location.hash).split("#src=")[1].split("#data=")[0]); await __H.diff()`
//      — measures the live page the same way and lists every visible text/image
//      element whose position, size, font or color differs by more than 2px.
// Both sides scroll through the page (lazy images), transitions are disabled,
// and entrances are forced to their end state (local: .ix-in; live: IX2's inline
// opacity/transform removed), so the Chrome extension's throttled timers don't
// show up as differences. The header's scroll state is not compared reliably
// (IX2 smoothing under throttling) — check it by eye.
window.__H = {
  snap(win) {
    const d = win.document, out = [], w = d.createTreeWalker(d.body, 1); let e;
    const col = (c) => { const m = c.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/); return m ? `rgb(${[1, 2, 3].map((i) => Math.round(m[i] * 255)).join(", ")})` : c; };
    while ((e = w.nextNode())) {
      if (e.closest(".uwy, .w-nav-overlay, astro-dev-toolbar, script, style, noscript, iframe, .skip-link")) continue;
      const cs = win.getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) continue;
      const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
      const isImg = ["IMG", "VIDEO", "IFRAME"].includes(e.tagName); if (!own && !isImg) continue;
      out.push([isImg ? e.tagName : own.replace(/\s+/g, " ").slice(0, 24), Math.round(r.left), Math.round(r.top + win.scrollY), Math.round(r.width), Math.round(r.height), cs.fontSize, cs.fontWeight, col(cs.color), cs.fontFamily.split(",")[0].replace(/"/g, ""), cs.textTransform, cs.letterSpacing, cs.lineHeight, col(cs.backgroundColor)].join("|"));
    }
    return out;
  },
  async frame(path, W, H, live) {
    const f = document.createElement("iframe");
    f.style.cssText = `position:fixed;top:0;left:0;width:${W}px;height:${H}px;z-index:2147483647;border:0;background:#fff`;
    f.src = location.origin + path; document.body.appendChild(f);
    await new Promise((r) => (f.onload = r));
    const win = f.contentWindow, doc = win.document, sl = (ms) => new Promise((r) => setTimeout(r, ms));
    const st = doc.createElement("style"); st.textContent = "*{transition:none!important}"; doc.head.appendChild(st);
    await sl(1500);
    for (let y = 0; y < doc.documentElement.scrollHeight; y += 400) { win.scrollTo(0, y); await sl(150); }
    await sl(live ? 3000 : 800);
    // don't trust timers alone (a hidden/throttled browser stretches them): wait
    // until fonts are ready and every image has loaded (lazy ones forced eager)
    doc.querySelectorAll("img[loading=lazy]").forEach((i) => (i.loading = "eager"));
    await doc.fonts.ready;
    await Promise.all([...doc.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 8000); }))));
    if (live) doc.querySelectorAll("[data-w-id][style]:not(.rm-widget *)").forEach((el) => { for (const p of ["opacity", "transform", "-webkit-transform"]) el.style.removeProperty(p); });
    else doc.querySelectorAll("[data-ix]").forEach((el) => el.classList.add("ix-in"));
    win.scrollTo(0, 0); win.dispatchEvent(new Event("scroll"));
    await sl(live ? 4000 : 1500);
    const s = this.snap(win); f.remove(); return s;
  },
  compare(L, M) {
    L = L.map((x) => x.split("|")); M = M.map((x) => x.split("|"));
    const used = new Set(), diffs = [], labels = ["k", "x", "y", "w", "h", "fs", "fw", "color", "font", "tt", "ls", "lh", "bg"];
    for (const a of L) {
      const bi = M.findIndex((b, i) => !used.has(i) && b[0] === a[0] && (a[0].length > 6 || Math.abs(+b[2] - +a[2]) < 80));
      if (bi < 0) { diffs.push(`MISSING ${a[0]} @${a[1]},${a[2]} ${a[3]}x${a[4]}`); continue; }
      used.add(bi); const b = M[bi], d = [];
      for (let i = 1; i < a.length; i++) if (a[i] !== b[i] && !(i <= 4 && Math.abs(+a[i] - +b[i]) <= 2)) d.push(`${labels[i]}:${a[i]}→${b[i]}`);
      if (d.length) diffs.push(`${a[0]}@${a[2]} :: ${d.join(" ")}`);
    }
    M.forEach((b, i) => { if (!used.has(i)) diffs.push(`EXTRA ${b[0]} @${b[1]},${b[2]}`); });
    return diffs;
  },
  async go(path, liveOrigin) {
    const d = await this.frame(path, 1920, 1080, false), m = await this.frame(path, 390, 844, false);
    const src = "window.__H=" + this.toSource();
    location.href = liveOrigin + path + "#src=" + encodeURIComponent(src) + "#data=" + encodeURIComponent(JSON.stringify({ path, d, m }));
    return [d.length, m.length];
  },
  // Batch mode: snapshot many paths locally (desktop 1920; `mobile` paths also at
  // 390), carry them all to the live site in the hash, then `await __H.diffMany()`
  // there — results in window.__res[path] = { d, m }.
  async goMany(paths, liveOrigin, mobile = []) {
    const all = {};
    for (const p of paths) all[p] = { d: await this.frame(p, 1920, 1080, false), m: mobile.includes(p) ? await this.frame(p, 390, 844, false) : null };
    const src = "window.__H=" + this.toSource();
    location.href = liveOrigin + "/#src=" + encodeURIComponent(src) + "#data=" + encodeURIComponent(JSON.stringify({ many: all }));
    return Object.keys(all).length;
  },
  async diffMany() {
    const { many } = JSON.parse(decodeURIComponent(location.hash.split("#data=")[1]));
    history.replaceState(null, "", "/");
    window.__res = {};
    for (const [p, s] of Object.entries(many)) {
      const d = this.compare(await this.frame(p, 1920, 1080, true), s.d);
      const m = s.m ? this.compare(await this.frame(p, 390, 844, true), s.m) : null;
      window.__res[p] = { d, m, n: s.d.length };
    }
    return Object.fromEntries(Object.entries(window.__res).map(([p, r]) => [p, [r.n, r.d.length, r.m ? r.m.length : "-"]]));
  },
  async diff() {
    const local = JSON.parse(decodeURIComponent(location.hash.split("#data=")[1]));
    history.replaceState(null, "", local.path);
    const ld = await this.frame(local.path, 1920, 1080, true), lm = await this.frame(local.path, 390, 844, true);
    window.__res = { d: this.compare(ld, local.d), m: this.compare(lm, local.m), nd: ld.length, nm: lm.length };
    return [__res.nd, __res.nm, __res.d.length, __res.m.length];
  },
  toSource() {
    return "{" + Object.entries(this).map(([k, v]) => `${k}: ${v.toString().replace(/^async /, "async function ").replace(/^(?!async)(\w+)\(/, "function(").replace(/^async function (\w+)\(/, "async function(")}`).join(",") + "}";
  },
};
