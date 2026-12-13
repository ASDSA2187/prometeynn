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
  const END = 0.84; // к этой доле прокрутки монитор на месте, а ролик дошёл до конца
  const frames = new Array(N);
  // рамки с кадра 29: углы в точках картинки 1088×800 (x1, y1, x2, y2).
  // FIRE — находка модели v9 на участке 256×256 вокруг очага, пятое число — её уверенность.
  // SMOKE — нарисована по видимому облаку, это не находка модели.
  const FROM = 28;
  const FIRE = [[621,560,649,586,0.8],[621,562,650,587,0.73],[621,557,650,586,0.81],[621,549,650,586,0.78],[621,548,650,586,0.81],[621,550,650,587,0.84],[620,543,650,586,0.83],[620,535,650,587,0.85],[618,547,651,587,0.85],[618,548,651,587,0.82],[618,547,650,587,0.86],[619,540,650,587,0.84],[618,532,651,587,0.85],[619,538,650,587,0.84],[619,550,651,587,0.83],[618,542,650,587,0.83],[618,540,651,587,0.83],[618,543,650,588,0.81],[618,539,651,588,0.83],[617,543,651,588,0.82]];
  const SMOKE = [[560,285,697,530],[558,272,705,530],[556,258,713,530],[550,248,716,530],[543,238,719,530],[537,228,722,530],[534,218,726,530],[531,208,731,530],[528,198,735,530],[525,181,738,530],[523,164,742,530],[520,147,745,530],[518,133,746,530],[516,119,747,530],[514,105,748,530],[510,91,749,530],[506,78,751,530],[502,64,752,530],[499,53,752,530],[496,42,752,530]];
  const fireBox = film.querySelector(".film-fire"), smokeBox = film.querySelector(".film-smoke");
  const fireTag = fireBox.querySelector("span");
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

  // картинка в мониторе обрезана как object-fit: cover (62% 78%) — рамки считаем так же
  function put(el, b, k, ox, oy) {
    const top = Math.max(6, oy + b[1] * k);
    el.style.left = `${ox + b[0] * k}px`;
    el.style.top = `${top}px`;
    el.style.width = `${(b[2] - b[0]) * k}px`;
    el.style.height = `${oy + b[3] * k - top}px`;
  }
  function boxes(w, h) {
    const i = want - FROM;
    stick.classList.toggle("seen", i >= 0);
    if (i < 0) return;
    const k = Math.max(w / canvas.width, h / canvas.height);
    const ox = (w - canvas.width * k) * 0.62, oy = (h - canvas.height * k) * 0.78;
    const f = FIRE[Math.min(i, FIRE.length - 1)];
    put(fireBox, f, k, ox, oy);
    put(smokeBox, SMOKE[Math.min(i, SMOKE.length - 1)], k, ox, oy);
    fireTag.textContent = `FIRE ${f[4].toFixed(2).replace(".", ",")}`;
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
  const ease = (x) => x + x * x - x * x * x; // трогается сразу с первым поворотом колеса, останавливается мягко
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
    want = Math.round(Math.pow(clamp(p / END), 0.72) * (N - 1)); // в начале ролика дым слабый — проходим его быстрее
    draw();
    const e = ease(clamp(p / END));
    const [x, y, w, h] = target(vw, vh);
    const X = x * e, Y = y * e, W = mix(vw, w, e), H = mix(vh, h, e);
    mon.style.left = `${X}px`;
    mon.style.top = `${Y}px`;
    mon.style.width = `${W}px`;
    mon.style.height = `${H}px`;
    boxes(canvas.clientWidth, canvas.clientHeight);
    // размыта та часть картинки, которая сейчас под текстом: слева, на телефоне снизу
    const cut = vw <= 900 ? (Y + H - vh * 0.48) / H * (1 - e) : (vw * 0.47 - X) / W - 0.08 * e;
    mon.style.setProperty("--cut", `${(cut * 100).toFixed(1)}%`);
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
