(() => {
  "use strict";

  const SPRITE_SIZE = 96;
  const SPRITE_SCALE = 36;
  const SPRITE_VARIANTS = 8;
  const MARGIN = 48;
  const WAKE_RADIUS = 105;

  const PALETTES = {
    light: [
      { tip: "#fdeaf0", mid: "#f9ccd9", base: "#ee9fb7", stroke: "rgba(216, 128, 154, 0.28)" },
      { tip: "#fbe2ea", mid: "#f5c0d0", base: "#e892ad", stroke: "rgba(210, 118, 146, 0.26)" },
      { tip: "#fef0f4", mid: "#fbd6e1", base: "#f1adc2", stroke: "rgba(218, 138, 162, 0.24)" },
      { tip: "#fad9e3", mid: "#f2b4c7", base: "#e486a4", stroke: "rgba(204, 112, 140, 0.28)" }
    ],
    dark: [
      { tip: "#fdecf1", mid: "#f4bfd0", base: "#df8fa9", stroke: "rgba(250, 220, 230, 0.20)" },
      { tip: "#fbe3eb", mid: "#eeb1c5", base: "#d6829f", stroke: "rgba(244, 208, 220, 0.18)" },
      { tip: "#fff2f6", mid: "#f7cad8", base: "#e59cb4", stroke: "rgba(252, 228, 236, 0.18)" },
      { tip: "#f7d5e0", mid: "#e8a4ba", base: "#cd7694", stroke: "rgba(238, 196, 212, 0.20)" }
    ]
  };

  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
  const isDarkTheme = () => document.body.getAttribute("theme") === "dark";

  function buildSprite(colors, i) {
    const sprite = document.createElement("canvas");
    sprite.width = SPRITE_SIZE;
    sprite.height = SPRITE_SIZE;
    const ctx = sprite.getContext("2d");
    const asym = (i % 2 === 0 ? 1 : -1) * (0.018 + (i % 3) * 0.01);
    const notch = -0.34 - (i % 3) * 0.015;

    ctx.translate(SPRITE_SIZE / 2, SPRITE_SIZE / 2);
    ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
    ctx.beginPath();
    ctx.moveTo(0, 0.56);
    ctx.bezierCurveTo(0.28 + asym, 0.40, 0.50 + asym, 0.04, 0.36, -0.34);
    ctx.bezierCurveTo(0.29, -0.51, 0.15, -0.54, 0.075, -0.47);
    ctx.lineTo(0, notch);
    ctx.lineTo(-0.075, -0.47);
    ctx.bezierCurveTo(-0.15, -0.54, -0.29, -0.51, -0.36 + asym, -0.34);
    ctx.bezierCurveTo(-0.50 + asym, 0.04, -0.28 + asym, 0.40, 0, 0.56);
    ctx.closePath();

    const gradient = ctx.createLinearGradient(0, -0.52, 0, 0.56);
    gradient.addColorStop(0, colors.tip);
    gradient.addColorStop(0.62, colors.mid);
    gradient.addColorStop(1, colors.base);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = 1 / SPRITE_SCALE;
    ctx.strokeStyle = colors.stroke;
    ctx.stroke();
    return sprite;
  }

  function buildSprites() {
    const palette = dark ? PALETTES.dark : PALETTES.light;
    return Array.from({ length: SPRITE_VARIANTS }, (_, i) => buildSprite(palette[i % palette.length], i));
  }

  function createPetal(anywhere) {
    const depth = 0.28 + 0.72 * Math.pow(Math.random(), 1.35);
    return {
      x: rand(-MARGIN, width + MARGIN),
      y: anywhere ? rand(-MARGIN, height + MARGIN) : rand(-MARGIN * 1.4, -14),
      depth,
      size: 11 + depth * 12 + rand(-1.5, 1.5),
      variant: Math.floor(Math.random() * SPRITE_VARIANTS),
      vy: (22 + depth * 28) * rand(0.88, 1.12),
      windFactor: 0.65 + depth * 0.55,
      swayPhase: rand(0, Math.PI * 2),
      swayFreq: rand(0.65, 1.35),
      swayAmp: (10 + depth * 18) * rand(0.8, 1.25),
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-1.05, 1.05),
      tilt: rand(0, Math.PI * 2),
      tiltSpeed: rand(1.1, 2.3),
      vxWake: 0,
      vyWake: 0
    };
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.id = "sakura-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let dark = isDarkTheme();
  let sprites = buildSprites();
  let petals = [];
  let frame = 0;
  let lastTime = 0;
  let elapsed = 0;
  let pointer = null;
  let resizeTimer = 0;

  function resize() {
    // Scatter again when the width changes, or petals beyond the new edge wrap to the left all at once.
    if (window.innerWidth !== width) petals = [];
    width = window.innerWidth;
    height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(46, Math.max(16, Math.round((width * height) / 36000)));
    petals.length = Math.min(petals.length, count);
    while (petals.length < count) petals.push(createPetal(true));
  }

  function movePetal(p, dt, wind) {
    p.swayPhase += p.swayFreq * dt;
    p.rot += p.rotSpeed * dt;
    p.tilt += p.tiltSpeed * dt;

    const flat = Math.abs(Math.cos(p.tilt));
    const vx = wind * p.windFactor + Math.cos(p.swayPhase) * p.swayAmp * (0.85 + 0.3 * flat) + p.vxWake;
    const vy = p.vy * (1 - 0.26 * flat) + p.vyWake;
    p.x += vx * dt;
    p.y += vy * dt;

    const wakeDecay = Math.exp(-dt * 3.2);
    p.vxWake *= wakeDecay;
    p.vyWake *= wakeDecay;

    if (p.x > width + MARGIN) p.x = -MARGIN;
    else if (p.x < -MARGIN) p.x = width + MARGIN;
  }

  function drawPetal(p) {
    const cosTilt = Math.cos(p.tilt);
    const alpha = dark ? 0.24 + p.depth * 0.28 : 0.42 + p.depth * 0.36;
    ctx.save();
    ctx.globalAlpha = cosTilt >= 0 ? alpha : alpha * 0.86;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, (cosTilt >= 0 ? 1 : -1) * (0.18 + 0.82 * Math.abs(cosTilt)));
    ctx.drawImage(sprites[p.variant], -p.size / 2, -p.size / 2, p.size, p.size);
    ctx.restore();
  }

  function step(now) {
    const dt = Math.min((now - (lastTime || now)) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;
    const wind = 11 * Math.sin(elapsed * 0.17) + 6 * Math.cos(elapsed * 0.073) + 5;

    ctx.clearRect(0, 0, width, height);
    petals.forEach((petal, i) => {
      movePetal(petal, dt, wind);
      if (petal.y > height + MARGIN) petals[i] = createPetal(false);
      drawPetal(petals[i]);
    });
    frame = requestAnimationFrame(step);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // sakura.css hides the canvas when reduced motion is on.
  function update() {
    if (reducedMotion.matches || document.hidden) {
      stop();
    } else if (!frame) {
      lastTime = 0;
      canvas.classList.add("is-ready");
      frame = requestAnimationFrame(step);
    }
  }

  // A moving mouse pushes nearby petals along with it.
  function pushPetals(event) {
    if (!frame || event.pointerType === "touch") return;
    const last = pointer;
    pointer = { x: event.clientX, y: event.clientY };
    if (!last) return;

    const dx = pointer.x - last.x;
    const dy = pointer.y - last.y;
    const speed = Math.hypot(dx, dy);
    if (speed < 1) return;
    const scale = Math.min(speed, 45) / speed;

    for (const p of petals) {
      const distance = Math.hypot(p.x - pointer.x, p.y - pointer.y);
      if (distance >= WAKE_RADIUS) continue;
      const impulse = (1 - distance / WAKE_RADIUS) * 0.45 * p.depth * scale;
      p.vxWake = clamp(p.vxWake + dx * impulse, 45);
      p.vyWake = clamp(p.vyWake + dy * impulse * 0.6, 30);
    }
  }

  resize();
  update();

  new MutationObserver(() => {
    dark = isDarkTheme();
    sprites = buildSprites();
  }).observe(document.body, { attributes: true, attributeFilter: ["theme"] });
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });
  window.addEventListener("pointermove", pushPetals, { passive: true });
  document.addEventListener("visibilitychange", update);
  reducedMotion.addEventListener("change", update);
})();
