(function () {
  "use strict";

  var SPRITE_SIZE = 96;
  var SPRITE_SCALE = 36;
  var SPRITE_VARIANTS = 8;

  var PALETTES = {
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

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function isDarkTheme() {
    return document.body && document.body.getAttribute("theme") === "dark";
  }

  function buildSprites(dark) {
    var palette = dark ? PALETTES.dark : PALETTES.light;
    var sprites = [];

    for (var i = 0; i < SPRITE_VARIANTS; i++) {
      var off = document.createElement("canvas");
      off.width = SPRITE_SIZE;
      off.height = SPRITE_SIZE;
      var octx = off.getContext("2d");
      if (!octx) continue;

      var colors = palette[i % palette.length];
      var asym = (i % 2 === 0 ? 1 : -1) * (0.018 + (i % 3) * 0.01);
      var notch = -0.34 - (i % 3) * 0.015;

      octx.save();
      octx.translate(SPRITE_SIZE / 2, SPRITE_SIZE / 2);
      octx.scale(SPRITE_SCALE, SPRITE_SCALE);

      octx.beginPath();
      octx.moveTo(0, 0.56);
      octx.bezierCurveTo(0.28 + asym, 0.40, 0.50 + asym, 0.04, 0.36, -0.34);
      octx.bezierCurveTo(0.29, -0.51, 0.15, -0.54, 0.075, -0.47);
      octx.lineTo(0, notch);
      octx.lineTo(-0.075, -0.47);
      octx.bezierCurveTo(-0.15, -0.54, -0.29, -0.51, -0.36 + asym, -0.34);
      octx.bezierCurveTo(-0.50 + asym, 0.04, -0.28 + asym, 0.40, 0, 0.56);
      octx.closePath();

      var grad = octx.createLinearGradient(0, -0.52, 0, 0.56);
      grad.addColorStop(0, colors.tip);
      grad.addColorStop(0.62, colors.mid);
      grad.addColorStop(1, colors.base);

      octx.fillStyle = grad;
      octx.fill();

      octx.lineWidth = 1 / SPRITE_SCALE;
      octx.strokeStyle = colors.stroke;
      octx.stroke();

      octx.restore();
      sprites.push(off);
    }

    return sprites;
  }

  function createPetal(width, height, randomY) {
    var depth = 0.28 + 0.72 * Math.pow(Math.random(), 1.35);
    var size = 11 + depth * 12 + rand(-1.5, 1.5);
    var margin = 48;

    return {
      x: rand(-margin, width + margin),
      y: randomY ? rand(-margin, height + margin) : rand(-margin * 1.4, -14),
      depth: depth,
      size: size,
      spriteIndex: Math.floor(Math.random() * SPRITE_VARIANTS),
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

  function targetPetalCount(width, height) {
    return Math.min(46, Math.max(16, Math.round((width * height) / 36000)));
  }

  function initSakura() {
    if (!document.body) return;

    var motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var canvas = document.getElementById("sakura-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "sakura-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.prepend(canvas);
    }

    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var width = window.innerWidth;
    var height = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var dark = isDarkTheme();
    var sprites = buildSprites(dark);
    var petals = [];
    var rafId = 0;
    var lastTime = 0;
    var elapsed = 0;
    var running = false;

    var pointerX = 0;
    var pointerY = 0;
    var lastPointerX = 0;
    var lastPointerY = 0;
    var hasPointer = false;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var desired = targetPetalCount(width, height);
      while (petals.length < desired) {
        petals.push(createPetal(width, height, true));
      }
      if (petals.length > desired) {
        petals.length = desired;
      }
    }

    function seed() {
      petals = [];
      var count = targetPetalCount(width, height);
      for (var i = 0; i < count; i++) {
        petals.push(createPetal(width, height, true));
      }
    }

    function step(now) {
      if (!running) return;
      if (!lastTime) lastTime = now;
      var dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      var globalWind = 11 * Math.sin(elapsed * 0.17) + 6 * Math.cos(elapsed * 0.073) + 5;
      var wakeDecay = Math.exp(-dt * 3.2);
      var margin = 48;

      for (var i = 0; i < petals.length; i++) {
        var p = petals[i];

        p.swayPhase += p.swayFreq * dt;
        p.rot += p.rotSpeed * dt;
        p.tilt += p.tiltSpeed * dt;

        var cosTilt = Math.cos(p.tilt);
        var flatFactor = Math.abs(cosTilt);
        var glideFactor = 1.0 - 0.26 * flatFactor;

        var vx = globalWind * p.windFactor + Math.cos(p.swayPhase) * p.swayAmp * (0.85 + 0.3 * flatFactor) + p.vxWake;
        var vy = p.vy * glideFactor + p.vyWake;

        p.x += vx * dt;
        p.y += vy * dt;

        p.vxWake *= wakeDecay;
        p.vyWake *= wakeDecay;

        if (p.y > height + margin) {
          var reset = createPetal(width, height, false);
          petals[i] = reset;
          p = reset;
        } else {
          if (p.x > width + margin) p.x = -margin;
          else if (p.x < -margin) p.x = width + margin;
        }

        var sprite = sprites[p.spriteIndex];
        if (!sprite) continue;

        var sy = (cosTilt >= 0 ? 1 : -1) * (0.18 + 0.82 * flatFactor);
        var baseAlpha = dark ? (0.24 + p.depth * 0.28) : (0.42 + p.depth * 0.36);
        var faceAlpha = cosTilt >= 0 ? baseAlpha : baseAlpha * 0.86;

        ctx.save();
        ctx.globalAlpha = faceAlpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, sy);
        ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(step);
    }

    function start() {
      if (running || (motionQuery && motionQuery.matches) || document.hidden) return;
      running = true;
      lastTime = 0;
      canvas.classList.add("is-ready");
      rafId = window.requestAnimationFrame(step);
    }

    function stop() {
      running = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function handleThemeChange() {
      var nextDark = isDarkTheme();
      if (nextDark !== dark) {
        dark = nextDark;
        sprites = buildSprites(dark);
      }
    }

    function handlePointerMove(event) {
      if (!running || event.pointerType === "touch") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!hasPointer) {
        lastPointerX = pointerX;
        lastPointerY = pointerY;
        hasPointer = true;
        return;
      }

      var dx = pointerX - lastPointerX;
      var dy = pointerY - lastPointerY;
      lastPointerX = pointerX;
      lastPointerY = pointerY;

      var speed = Math.hypot(dx, dy);
      if (speed < 1) return;

      var clampedScale = Math.min(speed, 45) / speed;
      var ndx = dx * clampedScale;
      var ndy = dy * clampedScale;
      var radius = 105;
      var radiusSq = radius * radius;

      for (var i = 0; i < petals.length; i++) {
        var p = petals[i];
        var px = p.x - pointerX;
        var py = p.y - pointerY;
        var distSq = px * px + py * py;
        if (distSq < radiusSq) {
          var falloff = 1 - Math.sqrt(distSq) / radius;
          var impulse = falloff * 0.45 * p.depth;
          p.vxWake = Math.max(-45, Math.min(45, p.vxWake + ndx * impulse));
          p.vyWake = Math.max(-30, Math.min(30, p.vyWake + ndy * impulse * 0.6));
        }
      }
    }

    function handleMotionChange() {
      if (motionQuery && motionQuery.matches) {
        stop();
        canvas.classList.remove("is-ready");
        ctx.clearRect(0, 0, width, height);
      } else {
        if (!petals.length) seed();
        start();
      }
    }

    resize();
    seed();

    if (typeof MutationObserver === "function") {
      var observer = new MutationObserver(handleThemeChange);
      observer.observe(document.body, { attributes: true, attributeFilter: ["theme"] });
    }

    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 120);
    }, { passive: true });

    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else start();
    });

    if (motionQuery) {
      if (typeof motionQuery.addEventListener === "function") {
        motionQuery.addEventListener("change", handleMotionChange);
      } else if (typeof motionQuery.addListener === "function") {
        motionQuery.addListener(handleMotionChange);
      }
    }

    start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSakura, { once: true });
  } else {
    initSakura();
  }
})();
