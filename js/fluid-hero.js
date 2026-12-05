/**
 * 首页 Hero 流体特效（模仿 cfd.university）
 * - 鼠标在 Hero 区域悬停/滑动 → 产生湍流并带出流动的色彩
 * - 只在首页、且设备有精确指针（鼠标）时启用；触屏自动跳过，避免干扰滑动
 * - 尊重 prefers-reduced-motion，WebGL 不可用时退回纯 CSS 渐变
 * - 重库按需加载：只有首页才会请求 webgl-fluid.js
 * - Hero 滚出视口 / 标签页隐藏时自动挂起渲染循环，不空转 GPU
 */
(function () {
  'use strict';

  if (window.__fluidHeroLoaded) return;
  window.__fluidHeroLoaded = true;

  var header = document.getElementById('page-header');
  if (!header || !header.classList.contains('full_page')) return;

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // 仅鼠标 / 触控板等精确指针启用
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!finePointer || window.innerWidth < 768) return;

  function supportsWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) {
      return false;
    }
  }
  if (!supportsWebGL()) return;

  var canvas = document.createElement('canvas');
  canvas.id = 'fluid-hero';
  canvas.setAttribute('aria-hidden', 'true');
  header.appendChild(canvas);

  /* ------------------------------------------------------------------
   * 渲染循环挂起：
   * webgl-fluid 内部用 requestAnimationFrame 驱动主循环，且没有对外暴露
   * pause 接口。这里只拦截“由流体自己排队的 rAF 链”，页面其余动画不受影响。
   * 挂起时不排队 = 完全不消耗帧，恢复时把挂起的那一帧接回去。
   * ------------------------------------------------------------------ */
  var realRaf = window.requestAnimationFrame.bind(window);
  var inFluid = false;    // 正在执行流体回调
  var initPhase = false;  // 正在初始化流体库
  var paused = false;
  var pendingCb = null;

  function runFluid(cb, t) {
    var prev = inFluid;
    inFluid = true;
    try {
      cb(t);
    } finally {
      inFluid = prev;
    }
  }

  window.requestAnimationFrame = function (cb) {
    if (!inFluid && !initPhase) return realRaf(cb);
    if (paused) {
      pendingCb = cb;
      return 0;
    }
    return realRaf(function (t) {
      if (paused) {
        pendingCb = cb;
        return;
      }
      runFluid(cb, t);
    });
  };

  function pauseFluid() {
    if (paused) return;
    paused = true;
    canvas.dataset.paused = '1';
  }

  function resumeFluid() {
    if (!paused) return;
    paused = false;
    canvas.dataset.paused = '0';
    if (pendingCb) {
      var cb = pendingCb;
      pendingCb = null;
      realRaf(function (t) {
        runFluid(cb, t);
      });
    }
  }

  function updateVisibility() {
    if (document.hidden) {
      pauseFluid();
      return;
    }
    var rect = header.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) {
      resumeFluid();
    } else {
      pauseFluid();
    }
  }

  function watchVisibility() {
    var lastCheck = 0;
    function onScroll() {
      var now = Date.now();
      if (now - lastCheck < 80) return;
      lastCheck = now;
      updateVisibility();
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    document.addEventListener('visibilitychange', updateVisibility);

    updateVisibility();
    canvas.dataset.paused = paused ? '1' : '0';
  }

  function start() {
    if (typeof window.WebGLFluid !== 'function') return;
    initPhase = true;
    try {
      window.WebGLFluid(canvas, {
        IMMEDIATE: true,
        TRIGGER: 'hover',
        AUTO: true,
        INTERVAL: 4000,
        SIM_RESOLUTION: 128,
        DYE_RESOLUTION: 1024,
        DENSITY_DISSIPATION: 1,
        VELOCITY_DISSIPATION: 0.2,
        PRESSURE: 0.8,
        PRESSURE_ITERATIONS: 20,
        CURL: 38,
        SPLAT_RADIUS: 0.3,
        SPLAT_FORCE: 6000,
        SPLAT_COUNT: 6,
        COLORFUL: true,
        COLOR_UPDATE_SPEED: 10,
        SHADING: true,
        TRANSPARENT: false,
        BLOOM: true,
        BLOOM_INTENSITY: 0.9,
        BLOOM_THRESHOLD: 0.55,
        SUNRAYS: false
      });
      header.classList.add('fluid-ready');
      watchVisibility();
    } catch (e) {
      // 初始化失败就静默退回 CSS 渐变
      canvas.remove();
    } finally {
      initPhase = false;
    }
  }

  function loadLib() {
    var s = document.createElement('script');
    s.src = '/js/webgl-fluid.js';
    s.async = true;
    s.onload = start;
    s.onerror = function () { canvas.remove(); };
    document.head.appendChild(s);
  }

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(loadLib, { timeout: 1500 });
  } else {
    setTimeout(loadLib, 300);
  }
})();
