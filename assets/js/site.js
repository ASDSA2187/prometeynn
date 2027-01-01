// Прометей — поведение сайта: меню, кадр камеры, форма заявки, подбор сервера.
(() => {
  // меню на телефоне
  const burger = document.querySelector(".burger");
  const menu = document.getElementById("menu");
  if (burger && menu) {
    burger.addEventListener("click", () => {
      const open = menu.classList.toggle("open");
      burger.setAttribute("aria-expanded", String(open));
    });
  }

  // кадр камеры: при наведении плавно приближается и чуть сдвигается за курсором
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll(".cam-frame").forEach((frame) => {
    const move = frame.querySelector(".cam-move");
    if (!move || still) return;
    frame.addEventListener("mousemove", (e) => {
      const r = frame.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;   // -0.5 … 0.5
      const y = (e.clientY - r.top) / r.height - 0.5;
      move.style.setProperty("--px", `${(-x * 2.4).toFixed(2)}%`);
      move.style.setProperty("--py", `${(-y * 2.4).toFixed(2)}%`);
    });
    frame.addEventListener("mouseleave", () => {
      move.style.setProperty("--px", "0");
      move.style.setProperty("--py", "0");
    });
  });

  // форма заявки: data-post — отправка через сервер сайта (server/zayavka.py);
  // если его нет или он не ответил, письмо собирается в почтовой программе посетителя
  const solve = async (t) => { // число n, для которого sha256(salt + n) равен hash
    const enc = new TextEncoder();
    for (let from = 0; from <= t.max; from += 500) {
      const part = await Promise.all(Array.from({ length: 500 }, (_, i) => crypto.subtle.digest("SHA-256", enc.encode(t.salt + (from + i)))));
      const i = part.findIndex((d) => Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("") === t.hash);
      if (i >= 0) return [t.salt, t.until, t.hash, t.sign, from + i].join(".");
    }
    throw new Error("zadacha");
  };
  // показывает окно и возвращает пропуск; null — посетитель закрыл окно
  const puzzle = (box, url) => new Promise((done, fail) => {
    const bar = box.querySelector("input"), pic = box.querySelector(".pz-pic"), note = box.querySelector(".pz-msg");
    const [back, piece] = pic.querySelectorAll("img");
    const end = new AbortController(), on = (el, name, fn) => el.addEventListener(name, fn, { signal: end.signal });
    let task = null, answer = null, pass = null, moves = 0, grab = null;
    const move = () => { if (task) piece.style.left = `${(bar.value / task.w) * 100}%`; };
    const load = async (text) => {
      task = null;
      bar.disabled = true;
      const r = await fetch(url, { cache: "no-store" });
      if (r.status === 429) { note.textContent = "Слишком много попыток. Подождите 10 минут или напишите нам на почту."; return; }
      if (!r.ok) throw new Error(r.status);
      const t = await r.json();
      answer = solve(t);
      answer.catch(() => {});
      back.src = t.back;
      piece.src = t.piece;
      piece.style.top = `${(t.y / t.h) * 100}%`;
      bar.max = t.w - t.p;
      bar.value = 0;
      task = t;
      move();
      bar.disabled = false;
      bar.focus({ preventScroll: true });
      note.textContent = text;
    };
    const broken = (e) => { fail(e); box.close(); };
    const check = async () => {
      if (!task || bar.value < 10) return;
      const x = bar.value;
      task = null;
      bar.disabled = true;
      note.textContent = "Проверяем…";
      try {
        const r = await fetch(url, { method: "POST", body: new URLSearchParams({ robot: await answer, x }) });
        if (r.status === 403) return await load("Не совпало. Попробуйте на новой картинке.");
        if (!r.ok) throw new Error(r.status);
        pass = (await r.json()).robot;
        box.close();
      } catch (e) { broken(e); }
    };
    on(box, "close", () => { end.abort(); done(pass); });
    on(box.querySelector("[data-close]"), "click", () => box.close());
    on(box.querySelector("[data-new]"), "click", () => load("").catch(broken));
    // ползунок: отпустили после перетаскивания — проверяем; с клавиатуры — по Enter
    on(bar, "pointerdown", () => { moves = 0; });
    on(bar, "keydown", (e) => { moves = -1e6; if (e.key === "Enter") { e.preventDefault(); check(); } });
    on(bar, "input", () => { moves += 1; move(); });
    on(bar, "change", () => { if (moves > 1) check(); });
    // кусочек можно тянуть и за саму картинку
    on(pic, "pointerdown", (e) => {
      if (!task) return;
      e.preventDefault();
      grab = { from: e.clientX, value: Number(bar.value) };
      pic.setPointerCapture(e.pointerId);
    });
    on(pic, "pointermove", (e) => {
      if (!grab || !task) return;
      bar.value = grab.value + ((e.clientX - grab.from) / pic.clientWidth) * task.w;
      move();
    });
    on(pic, "pointerup", (e) => { if (grab && Math.abs(e.clientX - grab.from) > 4) check(); grab = null; });
    on(pic, "pointercancel", () => { grab = null; });
    note.textContent = "";
    box.showModal();
    load("").catch(broken);
  });
  document.querySelectorAll("form[data-mailto]").forEach((form) => {
    const show = (name) => form.querySelectorAll(".formmsg").forEach((m) => m.classList.toggle("on", m.classList.contains(name)));
    // «Я не робот»: окно с картинкой, кусочек нужно сдвинуть на место (проверяет server/zayavka.py); pass — пропуск на одну заявку
    const robot = form.querySelector("[data-robot]"), box = document.querySelector("dialog.puzzle");
    let pass = null;
    const mark = () => {
      if (robot) robot.closest("label").querySelector('[role="status"]').textContent = robot.checked && pass ? "— проверено" : "";
    };
    const prove = async () => {
      pass = await puzzle(box, `${form.dataset.post}/zadacha`);
      robot.checked = Boolean(pass);
      mark();
      return pass;
    };
    robot?.addEventListener("change", () => {
      if (robot.checked && !pass) prove().catch(mark); // сервер не ответил: галочка остаётся, заявка уйдёт письмом
      else mark();
    });
    const mail = () => {
      const lines = [];
      for (const [k, v] of new FormData(form).entries()) {
        const label = form.querySelector(`[name="${k}"]`)?.dataset.label;
        if (label && String(v).trim()) lines.push(`${label}: ${v}`);
      }
      const subject = form.dataset.subject || "Заявка с сайта Прометея";
      location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
      show("mail");
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (!form.dataset.post) return mail();
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const send = () => {
          const data = new URLSearchParams(new FormData(form));
          data.set("robot", pass);
          pass = null;
          return fetch(form.dataset.post, { method: "POST", body: data });
        };
        if (!pass && !(await prove())) return;
        let r = await send();
        if (r.status === 403) { // страница была открыта долго — пропуск устарел
          if (!(await prove())) return;
          r = await send();
        }
        if (!r.ok) throw new Error(r.status);
        form.reset();
        show("sent");
      } catch {
        mail();
      } finally {
        robot.checked = Boolean(pass);
        mark();
        button.disabled = false;
      }
    });
  });

  // подбор сервера: данные из таблиц инструкции по установке, раздел 2.1
  const calc = document.getElementById("calc");
  if (calc) {
    // [название, камер гарантированно, камер типично] — без видеокарты, с INT8-моделью, 1080p H.264 15 к/с
    const cpu = [
      ["Мини-ПК на Intel N100", 2, 3, "8 ГБ, SSD 256 ГБ"],
      ["Core i3-12100 / 13100", 5, 8, "8 ГБ, SSD 256 ГБ"],
      ["Core i5-12400 / 13400", 7, 12, "16 ГБ, SSD 256 ГБ"],
      ["Core i5-13500 / 14500", 14, 21, "16 ГБ, SSD 512 ГБ"],
      ["Core i7-13700 / 14700", 16, 26, "16 ГБ, SSD 512 ГБ"],
      ["Ryzen 9 7950X", 26, 41, "32 ГБ, SSD 1 ТБ"],
      ["Сервер 2× Xeon Silver (16 ядер каждый)", 36, 54, "32 ГБ, SSD 1 ТБ"],
    ];
    // с видеокартой: [название, 1080p гарант., 1080p типично, 720p гарант., 720p типично]
    const gpu = [
      ["Core i5-12400 + RTX 3050 8 ГБ", 20, 23, 20, 48, "16 ГБ, SSD 512 ГБ"],
      ["Core i7-13700 + RTX 3060 12 ГБ", 27, 50, 27, 68, "32 ГБ, SSD 512 ГБ"],
      ["Core i7-13700 + RTX 4060 Ti 16 ГБ", 34, 50, 34, 85, "32 ГБ, SSD 1 ТБ"],
    ];
    const out = calc.querySelector("output");
    const nOut = calc.querySelector("#n-val");
    const update = () => {
      const f = new FormData(calc);
      const n = Number(f.get("n"));
      const far = Math.min(Number(f.get("far")) || 0, n);
      const busy = f.get("scene") === "busy";
      const s720 = f.get("stream") === "720";
      const h265 = f.get("codec") === "h265";
      const useGpu = f.get("gpu") === "yes";
      nOut.textContent = n;
      // камера с «Дальними очагами» считается за 3 обычных
      const load = n + far * 2;
      let k = 1;
      if (s720) k *= 1.15;
      if (h265) k *= 0.83;
      let pick = null;
      if (useGpu) {
        pick = gpu.find((g) => Math.floor((s720 ? (busy ? g[3] : g[4]) : (busy ? g[1] : g[2])) * (h265 ? 0.83 : 1)) >= load);
        if (pick) pick = [pick[0], pick[5]];
      } else {
        pick = cpu.find((c) => Math.floor((busy ? c[1] : c[2]) * k) >= load);
        if (pick) pick = [pick[0], pick[3]];
      }
      out.innerHTML = pick
        ? `<h3>${pick[0]}</h3><p class="kit">Память и диск: ${pick[1]}</p>
           <p>Нагрузка: ${n} ${n === 1 ? "камера" : n < 5 ? "камеры" : "камер"}${far ? `, из них ${far} с «Дальними очагами» (считаются втрое)` : ""}.</p>
           <p class="muted small">Расчёт по таблицам инструкции, точность ±20 %. Установщик в конце измеряет производительность компьютера и показывает, сколько камер он обслужит.</p>`
        : `<h3>Нужно несколько серверов</h3><p>Один компьютер не справится с таким числом камер. Разделите объект на несколько серверов по 50–80 камер — все подключаются к одному Прометей Центру.</p>`;
    };
    calc.addEventListener("input", update);
    update();
  }
  // объекты: выбор места в списке меняет ролик; ролики грузятся и играют, только пока видны
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const whenSeen = (v, on) => new IntersectionObserver(([e]) => on(e.isIntersecting), { threshold: 0.25 }).observe(v);
  const player = document.getElementById("player");
  if (player) {
    const v = player.querySelector("video"), btn = player.querySelector(".pl-btn");
    const name = player.querySelector(".cam-name"), items = [...player.querySelectorAll("[data-v]")];
    let now = "stellazhi", want = !calm, seen = false;
    const run = () => {
      if (want && seen) {
        const src = `assets/video/${now}.mp4`;
        if (v.getAttribute("src") !== src) v.src = src;
        v.play().catch(() => { want = false; label(); });
      } else v.pause();
    };
    const label = () => { btn.textContent = want ? "Пауза" : "Смотреть"; };
    items.forEach((b) => b.addEventListener("click", () => {
      now = b.dataset.v;
      items.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      name.textContent = b.dataset.cam;
      v.removeAttribute("src"); v.load();
      v.poster = `assets/video/${now}.webp`;
      run();
    }));
    btn.addEventListener("click", () => { want = !want; label(); run(); });
    whenSeen(player, (s) => { seen = s; run(); });
    label();
  }
  // ролик о Прометее: большая кнопка по центру; после запуска — обычные кнопки плеера
  const rolik = document.getElementById("rolik");
  if (rolik) {
    const v = rolik.querySelector("video"), go = rolik.querySelector(".rolik-play");
    go.addEventListener("click", () => { v.controls = true; v.play().catch(() => {}); });
    v.addEventListener("play", () => rolik.classList.add("on"));
    v.addEventListener("pause", () => { if (!v.seeking) rolik.classList.remove("on"); });
    v.addEventListener("ended", () => rolik.classList.remove("on"));
  }
  document.querySelectorAll("video[data-auto]").forEach((v) => {
    if (!calm) whenSeen(v, (s) => (s ? v.play().catch(() => {}) : v.pause()));
  });

  // «1 камера, 2 камеры, 5 камер»
  const word = (n, one, few, many) => {
    const d = n % 10, h = n % 100;
    return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  };

  // цены: каждая строка — ключ одной камеры, длина — срок; сумма в камеро-месяцах
  const keys = document.getElementById("keys");
  if (keys) {
    const $ = (id) => document.getElementById(id);
    const draw = () => {
      const f = new FormData(keys);
      const n = Number(f.get("cams")), m = Number(f.get("months"));
      $("keys-n").textContent = n;
      $("keys-sum").textContent = `${n * m} ${word(n * m, "камеро-месяц", "камеро-месяца", "камеро-месяцев")}`;
      $("keys-how").textContent = `${n} ${word(n, "камера", "камеры", "камер")} × ${m} ${word(m, "месяц", "месяца", "месяцев")}`;
      $("keys-go").href = `kontakty.html?kamer=${n}&srok=${m}#demo`;
      const rows = $("keys-rows");
      rows.style.setProperty("--n", n);
      rows.style.setProperty("--m", m);
      while (rows.children.length < n) rows.append(document.createElement("i"));
      while (rows.children.length > n) rows.lastChild.remove();
    };
    keys.addEventListener("input", draw);
    keys.addEventListener("submit", (e) => e.preventDefault());
    draw();
  }

  // партнёрам: рамка — объект, клетка — камера; сумма в камеро-месяцах за год
  const fleet = document.getElementById("fleet");
  if (fleet) {
    const $ = (id) => document.getElementById(id);
    const draw = () => {
      const f = new FormData(fleet);
      const o = Number(f.get("objs")), c = Number(f.get("cams")), all = o * c;
      $("fleet-o").textContent = o;
      $("fleet-c").textContent = c;
      $("fleet-sum").textContent = `${(all * 12).toLocaleString("ru")} ${word(all * 12, "камеро-месяц", "камеро-месяца", "камеро-месяцев")} в год`;
      $("fleet-how").textContent = `${all} ${word(all, "камера", "камеры", "камер")} × 12 месяцев`;
      $("fleet-go").href = `kontakty.html?tema=partner&obektov=${o}&kamer=${c}#demo`;
      const pic = $("fleet-pic");
      pic.innerHTML = `<span>${"<i></i>".repeat(c)}</span>`.repeat(o);
      // самая крупная клетка, при которой все объекты помещаются в отведённое место
      for (let s = innerWidth <= 900 ? 18 : 34; s >= 6; s--) {
        pic.style.setProperty("--s", `${s}px`);
        if (pic.scrollHeight <= pic.clientHeight) break;
      }
    };
    fleet.addEventListener("input", draw);
    addEventListener("resize", draw);
    fleet.addEventListener("submit", (e) => e.preventDefault());
    draw();
  }

  // кнопка «Скопировать текст»
  document.querySelectorAll("[data-copy]").forEach((b) => {
    const src = document.getElementById(b.dataset.copy), was = b.textContent;
    b.addEventListener("click", async () => {
      const text = [...src.children].map((p) => p.textContent.trim()).join("\n\n");
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = "Скопировано";
      } catch { // браузер не дал доступ к буферу: выделяем, чтобы человек скопировал сам
        getSelection().selectAllChildren(src);
        b.textContent = "Текст выделен, нажмите Ctrl+C";
      }
      setTimeout(() => { b.textContent = was; }, 3000);
    });
  });

  // заявка: подставить то, что человек уже выбрал на странице цен или партнёров
  const ask = document.querySelector("form[data-mailto]");
  if (ask) {
    const q = new URLSearchParams(location.search);
    const n = parseInt(q.get("kamer"), 10), m = parseInt(q.get("srok"), 10);
    if (n > 0 && m > 0) {
      ask.elements.topic.value = "Расчёт стоимости";
      ask.elements.msg.value = `Камер: ${n}. Срок: ${m} мес. Объект: `;
    } else if (q.get("tema") === "partner") {
      ask.elements.topic.value = "Стать партнёром";
      const o = parseInt(q.get("obektov"), 10);
      if (o > 0 && n > 0) ask.elements.msg.value = `Объектов: ${o}. Камер на объекте в среднем: ${n}. Город: `;
    } else if (q.get("tema") === "podbor") ask.elements.topic.value = "Подбор сервера и камер";
  }

  // пульт охраны: шаги в тексте переключают состояние стены камер
  const wall = document.querySelector(".post-wall");
  const steps = document.querySelectorAll(".step");
  if (wall && steps.length) {
    const set = (n) => {
      for (let i = 1; i <= steps.length; i++) wall.classList.toggle("s" + i, i <= n);
      steps.forEach((s) => s.classList.toggle("on", Number(s.dataset.step) === n));
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) set(Number(e.target.dataset.step)); });
    }, { rootMargin: innerWidth <= 900 ? "-64% 0px -26% 0px" : "-45% 0px -45% 0px" }); // на телефоне верх экрана занят стеной камер
    steps.forEach((s) => io.observe(s));
    set(1);
  }
})();
