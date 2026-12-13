// Первый экран: отрендеренные кадры наезда по проходу склада, листаются прокруткой.
// <section class="film" data-frames="48" data-src="assets/film/f_{n}.jpg" data-det="assets/film/det.json">
// Тексты .film-copy[data-from][data-to] появляются в своём отрезке прокрутки (0..1).
// Рамки из det.json нарисовала модель Прометея v9 на этих самых кадрах.
(() => {
  const film = document.querySelector(".film");
  if (!film) return;
  const canvas = film.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const N = Number(film.dataset.frames) || 1;
  const src = (n) => film.dataset.src.replace("{n}", String(n).padStart(4, "0"));
  const copies = [...film.querySelectorAll(".film-copy")];
  const alarm = film.querySelector(".film-alarm");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frames = new Array(N);
  let det = {}, cur = -1, want = 0, showDet = false;
  const detFrom = Number(film.dataset.detFrom || 0);

  if (film.dataset.det) fetch(film.dataset.det).then((r) => r.json()).then((d) => { det = d; draw(cur, true); }).catch(() => {});

  // первый кадр сразу, остальные — по порядку в фоне
  const load = (i) => new Promise((ok) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => { frames[i] = im; if (i === want) draw(i, true); ok(); };
    im.onerror = ok;
    im.src = src(i + 1);
  });
  load(0).then(async () => { if (!reduce) for (let i = 1; i < N; i++) await load(i); });

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    draw(cur, true);
  }

  function draw(i, force) {
    if (i < 0) i = 0;
    let k = i;
    while (k > 0 && !frames[k]) k--; // пока кадр не загрузился — ближайший готовый
    const im = frames[k];
    if (!im || (k === cur && !force)) return;
    cur = k;
    const cw = canvas.width, ch = canvas.height;
    const s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
    const w = im.naturalWidth * s, h = im.naturalHeight * s, x = (cw - w) / 2, y = (ch - h) / 2;
    ctx.drawImage(im, x, y, w, h);
    // рамки модели для этого кадра: [класс, уверенность, x1, y1, x2, y2] в долях кадра
    const boxes = showDet ? det[String(k + 1)] || [] : [];
    const dpr = cw / canvas.clientWidth;
    ctx.lineWidth = 2 * dpr;
    ctx.font = `700 ${12 * dpr}px "JetBrains Mono", monospace`;
    for (const [cls, conf, x1, y1, x2, y2] of boxes) {
      const bx = x + x1 * w, by = y + y1 * h, bw = (x2 - x1) * w, bh = (y2 - y1) * h;
      ctx.strokeStyle = "#FF3B30";
      ctx.strokeRect(bx, by, bw, bh);
      const label = `${cls === "fire" ? "ОГОНЬ" : "ДЫМ"} ${conf.toFixed(2).replace(".", ",")}`;
      const tw = ctx.measureText(label).width + 12 * dpr;
      // у верхнего края кадра подпись уходит под шапку сайта — тогда ставим её под рамку
      const ly = by < 90 * dpr ? by + bh + 2 * dpr : by - 22 * dpr;
      const lx = by < 90 * dpr ? bx + bw - tw + dpr : bx - dpr; // под рамкой — справа, чтобы не задеть заголовок
      ctx.fillStyle = "#FF3B30";
      ctx.fillRect(lx, ly, tw, 20 * dpr);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, lx + 6 * dpr, ly + 15 * dpr);
    }
  }

  function onScroll() {
    const r = film.getBoundingClientRect();
    const total = film.offsetHeight - window.innerHeight;
    const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    want = Math.round(p * (N - 1));
    const sd = p >= detFrom, changed = sd !== showDet;
    showDet = sd;
    draw(want, changed);
    for (const c of copies) c.classList.toggle("on", p >= Number(c.dataset.from) && p < Number(c.dataset.to));
    if (alarm) alarm.classList.toggle("on", p >= Number(alarm.dataset.from));
  }

  new ResizeObserver(size).observe(canvas);
  if (reduce) { film.classList.add("still"); copies.forEach((c, i) => c.classList.toggle("on", i === 0)); return; }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
