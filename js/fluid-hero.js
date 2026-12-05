/**
 * 首页 Hero 流体特效（模仿 cfd.university）
 * - 鼠标在 Hero 区域悬停/滑动 → 产生湍流并带出流动的色彩
 * - 只在首页、且设备有精确指针（鼠标）时启用；触屏自动跳过，避免干扰滑动
 * - 尊重 prefers-reduced-motion，WebGL 不可用时退回纯 CSS 渐变
 * - 重库按需加载：只有首页才会请求 webgl-fluid.js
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

  function start() {
    if (typeof window.WebGLFluid !== 'function') return;
    try {
      window.WebGLFluid(canvas, {
        IMMEDIATE: true,
        TRIGGER: 'hover',
        AUTO: false,
        SIM_RESOLUTION: 96,
        DYE_RESOLUTION: 640,
        DENSITY_DISSIPATION: 1.15,
        VELOCITY_DISSIPATION: 0.3,
        PRESSURE: 0.8,
        PRESSURE_ITERATIONS: 20,
        CURL: 34,
        SPLAT_RADIUS: 0.4,
        SPLAT_FORCE: 6200,
        SPLAT_COUNT: 5,
        COLORFUL: true,
        COLOR_UPDATE_SPEED: 10,
        SHADING: true,
        TRANSPARENT: true,
        BLOOM: true,
        BLOOM_INTENSITY: 0.7,
        BLOOM_THRESHOLD: 0.55,
        SUNRAYS: false
      });
      header.classList.add('fluid-ready');
    } catch (e) {
      // 初始化失败就静默退回 CSS 渐变
      canvas.remove();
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
