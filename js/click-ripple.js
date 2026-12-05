/**
 * 点击涟漪
 * - 点击页面任意位置（含空白处）扩散两圈水波
 * - 覆盖层 pointer-events:none，不阻挡任何交互
 * - 仅在鼠标点击时触发，触屏不触发（不干扰滑动）
 * - 尊重 prefers-reduced-motion
 */
(function () {
  'use strict';

  if (window.__clickRippleLoaded) return;
  window.__clickRippleLoaded = true;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

  var DURATION = 820;
  var MAX_RADIUS = 132;
  var RING_DELAY = 90;

  var canvas = document.createElement('canvas');
  canvas.id = 'click-ripple';
  canvas.setAttribute('aria-hidden', 'true');

  function mount() {
    if (!document.body) return false;
    document.body.appendChild(canvas);
    return true;
  }

  if (!mount()) return;

  var ctx = canvas.getContext('2d');
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0;
  var ripples = [];
  var rafId = null;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function color() {
    return document.documentElement.getAttribute('data-theme') === 'dark'
      ? '143, 168, 255'
      : '91, 124, 250';
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function frame(now) {
    ctx.clearRect(0, 0, W, H);
    var alive = false;
    var rgb = color();

    for (var i = 0; i < ripples.length; i++) {
      var r = ripples[i];
      var elapsed = now - r.t;
      if (elapsed < 0) { alive = true; continue; }
      if (elapsed > DURATION + RING_DELAY) continue;
      alive = true;

      for (var k = 0; k < 2; k++) {
        var e = elapsed - k * RING_DELAY;
        if (e < 0 || e > DURATION) continue;
        var p = e / DURATION;
        var radius = 6 + easeOutCubic(p) * (MAX_RADIUS - 6) * (1 - k * 0.28);
        var alpha = (1 - p) * (k === 0 ? 0.42 : 0.24);

        // 水滴入水：先铺一层柔和光晕
        if (k === 0) {
          var glow = ctx.createRadialGradient(r.x, r.y, radius * 0.15, r.x, r.y, radius * 1.1);
          glow.addColorStop(0, 'rgba(' + rgb + ',' + (alpha * 0.45).toFixed(3) + ')');
          glow.addColorStop(1, 'rgba(' + rgb + ',0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(r.x, r.y, radius * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')';
        ctx.lineWidth = (k === 0 ? 2 : 1.4) * (1 - p * 0.6);
        ctx.stroke();
      }
    }

    if (alive) {
      rafId = window.requestAnimationFrame(frame);
    } else {
      ripples.length = 0;
      ctx.clearRect(0, 0, W, H);
      rafId = null;
    }

    // 清理已结束的
    ripples = ripples.filter(function (r) { return now - r.t <= DURATION + RING_DELAY; });
  }

  function trigger(x, y) {
    ripples.push({ x: x, y: y, t: performance.now() });
    if (!rafId) rafId = window.requestAnimationFrame(frame);
  }

  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    if (e.button !== 0) return;
    trigger(e.clientX, e.clientY);
  }, { passive: true });

  resize();
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 180);
  }, { passive: true });
})();
