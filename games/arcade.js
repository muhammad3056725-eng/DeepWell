// Turns the list of game cards into a game-select carousel. Without this script the cards still list normally.
(() => {
  const ring = document.querySelector(".picker"), cards = [...ring.querySelectorAll(".card")], hud = document.querySelector(".hud"), n = cards.length;
  const slots = hud.querySelector(".slots"), soundBtn = document.getElementById("sound");
  let pos = 0, target = 0, current = -1, drag = null, moved = false, audio = null, raf = 0;
  document.body.classList.add("arcade"); hud.hidden = false;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // short synth blips, silent until the visitor switches sound on
  const beep = (from, to, len = .09) => { if (!audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = "square"; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len); };

  const front = () => ((Math.round(target) % n) + n) % n;
  const chips = cards.map((c, i) => { const b = document.createElement("button"); b.className = "slot"; b.textContent = c.dataset.name;
    b.style.setProperty("--game", c.dataset.color); b.onclick = () => go(i); slots.append(b); return b; });

  function select() {
    const i = front(); if (i === current) return; current = i;
    const c = cards[i];
    cards.forEach((x, k) => { x.classList.toggle("front", k === i); x.inert = false; x.querySelector(".cta").tabIndex = k === i ? 0 : -1; x.setAttribute("aria-hidden", k !== i); });
    chips.forEach((b, k) => b.setAttribute("aria-pressed", k === i));
    document.body.style.setProperty("--game", c.dataset.color);
    window.fx?.pick(c.dataset.shape, c.dataset.color);
  }
  function layout() {
    const R = Math.min(innerWidth * .62, 520);
    cards.forEach((c, i) => {
      const a = (i - pos) / n * Math.PI * 2, depth = (Math.cos(a) + 1) / 2;
      c.style.transform = `translateX(-50%) translate3d(${Math.sin(a) * R}px,0,${(depth - 1) * 420}px) rotateY(${Math.sin(a) * -38}deg)`;
      c.style.opacity = Math.max(0, depth * depth * 1.15 - .08); c.style.zIndex = Math.round(depth * 100);
    });
    ring.style.height = Math.max(...cards.map(c => c.offsetHeight)) + 20 + "px";
  }
  function tick() {
    pos += (target - pos) * (calm ? 1 : .14);
    if (Math.abs(target - pos) < .001) pos = target;
    layout(); raf = pos === target && !drag ? 0 : requestAnimationFrame(tick);
  }
  const run = () => { raf = raf || requestAnimationFrame(tick); };
  const step = d => { target = Math.round(target) + d; beep(d > 0 ? 440 : 660, d > 0 ? 880 : 330); select(); run(); };
  const go = i => { let d = i - front(); if (d > n / 2) d -= n; if (d < -n / 2) d += n; if (d) step(d); };

  function play() {
    const link = cards[current].querySelector(".cta");
    if (calm) return void (location.href = link.href);
    beep(180, 1400, .5); window.fx?.warp(); document.body.classList.add("launch");
    setTimeout(() => location.href = link.href, 650);
  }
  addEventListener("pageshow", () => document.body.classList.remove("launch"));

  ring.addEventListener("pointerdown", e => { drag = { x: e.clientX, from: pos, id: e.pointerId }; moved = false; });
  addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 8) moved = true;
    if (moved) { target = pos = drag.from - dx / Math.min(innerWidth * .6, 420); select(); layout(); } });
  const end = () => { if (!drag) return; const way = Math.sign(pos - drag.from); drag = null;
    if (moved) { target = Math.abs(pos - Math.round(pos)) > .15 ? (way > 0 ? Math.ceil(pos) : Math.floor(pos)) : Math.round(pos); beep(500, 700); select(); run(); } };
  addEventListener("pointerup", end); addEventListener("pointercancel", end);
  ring.addEventListener("click", e => {
    const card = e.target.closest(".card"); if (moved || !card) { e.preventDefault(); return; }
    const i = cards.indexOf(card);
    if (i !== current) { e.preventDefault(); go(i); } else if (e.target.closest(".cta") && !e.ctrlKey && !e.metaKey) { e.preventDefault(); play(); }
  });
  document.getElementById("prev").onclick = () => step(-1);
  document.getElementById("next").onclick = () => step(1);
  document.getElementById("lucky").onclick = () => step(n + 1 + Math.floor(Math.random() * (n - 1)));
  soundBtn.onclick = () => { if (audio) { audio.close(); audio = null; } else { audio = new AudioContext(); beep(523, 1046, .2); }
    soundBtn.textContent = audio ? "Sound on" : "Sound off"; soundBtn.setAttribute("aria-pressed", !!audio); };
  addEventListener("keydown", e => {
    if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "Enter" && !e.target.closest("a,button")) play();
    else if (e.key >= "1" && e.key <= String(n)) go(e.key - 1);
  });
  addEventListener("gamepadconnected", () => { let was = {}; (function poll() {
    const p = navigator.getGamepads()[0]; if (p) { const now = { l: p.buttons[14]?.pressed || p.axes[0] < -.6, r: p.buttons[15]?.pressed || p.axes[0] > .6, a: p.buttons[0]?.pressed };
      if (now.l && !was.l) step(-1); if (now.r && !was.r) step(1); if (now.a && !was.a) play(); was = now; }
    requestAnimationFrame(poll); })(); });
  addEventListener("resize", layout);
  select(); layout(); document.fonts?.ready.then(layout);
})();
