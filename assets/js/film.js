// Первый экран: склад во весь экран, коробка дымит и загорается, а картинка
// отъезжает вправо и становится монитором видеонаблюдения. Всё листается прокруткой.
// <section class="film" data-frames="48" data-base="…/fon.webp" data-src="…/o_{n}.webp">
// Камера в ролике неподвижна, поэтому фон один (fon), а o_NN — прозрачные «заплатки»
// с дымом и огнём, они кладутся в точку PATCH.
(() => {
  const film = document.querySelector(".film");
  if (!film) return;
  const stick = film.querySelector(".film-stick");
  const mon = film.querySelector(".film-mon");
  const canvas = film.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const copies = [...film.querySelectorAll(".film-copy")];
  const N = Number(film.dataset.frames) || 1;
  const PATCH = [432, 0];
  const RATIO = canvas.width / canvas.height;
  const FIRE_END = 0.84, MOVE_FROM = 0.46, MOVE_TO = 0.84; // доли прокрутки
  const frames = new Array(N);
  let base = null, cur = -1, want = 0;

  const image = (src) => new Promise((ok) => {
    const im = new Image();
    im.decoding = "async";
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = src;
  });

  function draw(force) {
    if (!base) return;
    let k = want;
    while (k > 0 && !frames[k]) k--; // пока кадр не загрузился — ближайший готовый
    if (k === cur && !force) return;
    cur = k;
    ctx.drawImage(base, 0, 0);
    if (frames[k]) ctx.drawImage(frames[k], PATCH[0], PATCH[1]);
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  image(film.dataset.base).then(async (im) => {
    base = im;
    draw(true);
    if (reduce) return;
    // сначала каждый четвёртый кадр, потом промежуточные
    const order = [];
    for (const step of [4, 2, 1]) for (let i = 0; i < N; i += step) if (!order.includes(i)) order.push(i);
    const next = async () => {
      while (order.length) {
        const i = order.shift();
        frames[i] = await image(film.dataset.src.replace("{n}", String(i + 1).padStart(2, "0")));
        draw(i === want);
      }
    };
    await Promise.all([next(), next(), next(), next()]);
  });
  if (reduce) { film.classList.add("still"); return; } // без анимации: неподвижный склад и первый текст

  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const mix = (a, b, t) => a + (b - a) * t;
  let pos = scrollY, raf = 0;

  // где монитор стоит в конце: справа, на телефоне сверху
  function target(vw, vh) {
    if (vw <= 900) {
      const w = Math.min(vw - 48, (vh * 0.42) * RATIO);
      return [(vw - w) / 2, 92, w, w / RATIO];
    }
    const w = Math.min(vw * 0.42, (vh - 230) * RATIO);
    const h = w / RATIO;
    return [vw * 0.94 - w, 68 + (vh - 68 - h) / 2 - 14, w, h];
  }

  function apply() {
    const vw = stick.clientWidth, vh = stick.clientHeight;
    const top = film.getBoundingClientRect().top + scrollY;
    const p = clamp((pos - top) / (film.offsetHeight - vh));
    want = Math.round(clamp(p / FIRE_END) * (N - 1));
    draw();
    const e = ease(clamp((p - MOVE_FROM) / (MOVE_TO - MOVE_FROM)));
    const [x, y, w, h] = target(vw, vh);
    mon.style.left = `${x * e}px`;
    mon.style.top = `${y * e}px`;
    mon.style.width = `${mix(vw, w, e)}px`;
    mon.style.height = `${mix(vh, h, e)}px`;
    stick.style.setProperty("--e", e.toFixed(4));
    stick.classList.toggle("landed", e > 0.995);
    stick.classList.toggle("moving", p > 0.02);
    for (const c of copies) c.classList.toggle("on", p >= Number(c.dataset.from) && p < Number(c.dataset.to));
  }

  // колесо мыши крутит рывками: положение догоняет прокрутку плавно
  function tick() {
    const d = scrollY - pos;
    pos = Math.abs(d) < 0.5 || Math.abs(d) > innerHeight * 3 ? scrollY : pos + d * 0.18;
    apply();
    raf = pos === scrollY ? 0 : requestAnimationFrame(tick);
  }
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  addEventListener("resize", () => { pos = scrollY; apply(); });
  apply();
})();
