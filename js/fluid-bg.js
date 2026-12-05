/**
 * 流动背景（克制版）
 * - 固定在最底层，低透明度柔光色块缓慢流动
 * - 30fps 节流、半分辨率绘制，几乎不吃 GPU/CPU
 * - 尊重 prefers-reduced-motion（只画静态一帧）
 * - 自动跟随 Butterfly 明暗模式，标签页隐藏时暂停
 */
(function () {
  'use strict';

  if (window.__fluidBgLoaded) return;
  window.__fluidBgLoaded = true;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isSmall = window.innerWidth < 768;

  var PALETTE = {
    light: {
      base: '#F4F6FB',
      blobs: [
        [91, 124, 250, 0.17],
        [20, 184, 166, 0.12],
        [139, 124, 246, 0.15],
        [56, 92, 200, 0.10]
      ]
    },
    dark: {
      base: '#0B0D11',
      blobs: [
        [91, 124, 250, 0.22],
        [20, 184, 166, 0.14],
        [139, 124, 246, 0.20],
        [56, 80, 160, 0.17]
      ]
    }
  };

  var SHAPES = [
    { x: 0.16, y: 0.20, r: 0.66, ax: 0.10, ay: 0.07, sp: 0.00016, ph: 0.0, c: 0 },
    { x: 0.84, y: 0.28, r: 0.58, ax: 0.08, ay: 0.10, sp: 0.00021, ph: 2.1, c: 1 },
    { x: 0.56, y: 0.80, r: 0.74, ax: 0.12, ay: 0.06, sp: 0.00013, ph: 4.2, c: 2 },
    { x: 0.30, y: 0.62, r: 0.48, ax: 0.09, ay: 0.09, sp: 0.00025, ph: 1.2, c: 3 }
  ];

  var activeShapes = isSmall ? SHAPES.slice(0, 3) : SHAPES;

  var canvas = document.createElement('canvas');
  canvas.id = 'fluid-bg';
  canvas.setAttribute('aria-hidden', 'true');

  function mount() {
    if (document.getElementById('fluid-bg')) return true;
    if (!document.body) return false;
    document.body.appendChild(canvas);
    return true;
  }

  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, scale = 1;
  var rafId = null, last = 0;
  var FRAME_MS = 1000 / 30;
  var start = 0;

  function isDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function resize() {
    var w = window.innerWidth || document.documentElement.clientWidth || 1024;
    var h = window.innerHeight || document.documentElement.clientHeight || 768;
    scale = isSmall ? 0.5 : 0.6;
    W = Math.max(1, Math.round(w * scale));
    H = Math.max(1, Math.round(h * scale));
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    if (reduceMotion) draw(0);
  }

  function draw(t) {
    var dark = isDark();
    var pal = dark ? PALETTE.dark : PALETTE.light;

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = pal.base;
    ctx.fillRect(0, 0, W, H);

    var maxSide = Math.max(W, H);
    for (var i = 0; i < activeShapes.length; i++) {
      var s = activeShapes[i];
      var col = pal.blobs[s.c];
      var x = (s.x + s.ax * Math.sin(t * s.sp + s.ph)) * W;
      var y = (s.y + s.ay * Math.cos(t * s.sp * 1.3 + s.ph)) * H;
      var r = s.r * maxSide * (1 + 0.07 * Math.sin(t * s.sp * 0.7 + s.ph));

      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + col[3] + ')');
      g.addColorStop(0.55, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (col[3] * 0.45).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(now) {
    rafId = window.requestAnimationFrame(loop);
    if (document.hidden) return;
    if (!last) last = now;
    if (now - last < FRAME_MS) return;
    last = now;
    draw(now - start);
  }

  function startLoop() {
    if (reduceMotion || rafId) return;
    start = performance.now();
    last = 0;
    rafId = window.requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function init() {
    if (!mount()) {
      document.addEventListener('DOMContentLoaded', init, { once: true });
      return;
    }
    resize();
    if (!reduceMotion) startLoop();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 180);
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    });

    // Butterfly 切换明暗模式时无需重建，绘制循环会读取最新 data-theme
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) {
        mq.addEventListener('change', function () { if (reduceMotion) draw(0); });
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
