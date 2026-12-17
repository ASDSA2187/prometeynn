// Образец: эффекты пакета shaders (MIT) на первом экране, с переключателем вариантов.
// Отправка статистики разработчикам пакета отключена (disableTelemetry).
const V = {
  dymka: [
    { type: "FractalNoise", props: { colorA: "#000000", colorB: "#B4BBC1", octaves: 5, detail: 2.4, contrast: 1, speed: 0.16, angle: 75, seed: 3 } },
    { type: "FloatingParticles", props: { particleColor: "#C9CFD4", count: 160, particleSize: 0.7, softness: 0.6, speed: 0.05, angle: 95, angleVariance: 40, randomness: 0.6, twinkle: 0.2, cursorStrength: 0.4, opacity: 0.45 } },
  ],
  iskry: [
    { type: "RadialGradient", props: { colorA: "#8A1A12", colorB: "#000000", center: { x: 0.7, y: 1.0 }, radius: 0.6, colorSpace: "oklab", opacity: 0.6 } },
    { type: "FloatingParticles", props: { particleColor: "#FF7A30", shape: "glow", count: 160, particleSize: 1.9, softness: 0.5, speed: 0.15, angle: 92, angleVariance: 20, speedVariance: 0.6, randomness: 0.55, twinkle: 0.9, cursorStrength: 0.6 } },
    { type: "FloatingParticles", props: { particleColor: "#FFD08A", count: 70, particleSize: 1.0, softness: 0.1, speed: 0.21, angle: 90, angleVariance: 14, randomness: 0.4, twinkle: 1, cursorStrength: 0.6, opacity: 0.8 } },
  ],
  fonar: [
    { type: "RadialGradient", props: { colorA: "#FFFFFF", colorB: "#25292D", center: { type: "mouse-position", smoothing: 0.12, momentum: 0.15 }, radius: 0.36, colorSpace: "oklab" } },
    { type: "FilmGrain", props: { strength: 0.1, animated: true } },
  ],
};
const box = document.querySelector(".film-fx");
const state = document.getElementById("fx-state");
const btns = [...document.querySelectorAll("[data-fx]")];
let lib = null, inst = null, ok = null, turn = 0;

async function support() {
  if (!navigator.gpu) return false;
  const a = await navigator.gpu.requestAdapter().catch(() => null);
  return !!a;
}
async function show(name) {
  const my = ++turn;
  btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.fx === name)));
  try { inst?.destroy?.(); } catch {}
  inst = null;
  box.classList.remove("ready");
  box.dataset.v = name;
  box.querySelector("canvas")?.remove();
  if (!V[name] || !ok) return;
  const c = document.createElement("canvas");
  box.append(c);
  lib ??= await import("https://cdn.jsdelivr.net/npm/shaders@5.1.0/dist/js/bundle.js");
  if (my !== turn) return;
  inst = await lib.createShader(c, { components: V[name] }, { disableTelemetry: true });
  if (my !== turn) { try { inst?.destroy?.(); } catch {} return; }
  box.classList.add("ready");
}
const pick = () => { const h = location.hash.slice(1); return h in V || h === "net" ? h : "iskry"; };
btns.forEach((b) => b.addEventListener("click", () => { location.hash = b.dataset.fx; }));
addEventListener("hashchange", () => show(pick()));
(async () => {
  ok = await support();
  state.textContent = ok
    ? "Этот браузер показывает эффекты. Наведите мышь на склад и поводите ею."
    : "Этот браузер не умеет показывать эффекты (нет WebGPU), посетители с таким браузером увидят первый экран без изменений. Откройте страницу в свежем Chrome или Edge.";
  state.className = ok ? "ok" : "no";
  show(pick());
})();
