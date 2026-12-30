import * as THREE from '../vendor/three/build/three.module.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';

(function () {
  var canvases = document.querySelectorAll('.glbcanvas');
  if (!canvases.length) return;
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function showFallback(canvas, src) {
    var img = document.createElement('img');
    img.src = src;
    img.width = 360;
    img.height = 240;
    img.decoding = 'async';
    img.alt = canvas.getAttribute('aria-label') || 'Ganesha form';
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.display = 'block';
    canvas.replaceWith(img);
  }

  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) {
      return false;
    }
  }

  if (!hasWebGL()) {
    canvases.forEach(function (canvas) {
      var fb = canvas.getAttribute('data-fallback');
      if (fb) showFallback(canvas, fb);
    });
    return;
  }

  function initView(canvas) {
    if (canvas.dataset.loaded) return;
    canvas.dataset.loaded = '1';
    var src = canvas.getAttribute('data-src');
    var fallback = canvas.getAttribute('data-fallback');
    if (!src) return;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    } catch (e) {
      console.error('WebGL renderer failed', e);
      if (fallback) showFallback(canvas, fallback);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 1.2, 3.2);
    camera.lookAt(0, 0.8, 0);

    var hemi = new THREE.HemisphereLight(0xffe8b0, 0x2a1a08, 0.9);
    scene.add(hemi);
    var dir = new THREE.DirectionalLight(0xffd27a, 1.1);
    dir.position.set(2, 3, 2);
    scene.add(dir);

    function size() {
      var w = canvas.clientWidth;
      var h = canvas.clientHeight;
      if (w < 2 || h < 2) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    size();
    window.addEventListener('resize', size);
    if ('ResizeObserver' in window) {
      new ResizeObserver(size).observe(canvas);
    }

    var root = null;
    var loader = new GLTFLoader();
    loader.load(src, function (gltf) {
      root = gltf.scene;
      var box = new THREE.Box3().setFromObject(root);
      var sizev = box.getSize(new THREE.Vector3());
      var center = box.getCenter(new THREE.Vector3());
      var scale = 1.6 / Math.max(sizev.x, sizev.y, sizev.z);
      root.scale.setScalar(scale);
      root.position.sub(center.multiplyScalar(scale));
      root.position.y += 0.8;
      scene.add(root);
      start();
    }, undefined, function (err) {
      console.error('GLB load failed:', src, err);
      if (fallback) showFallback(canvas, fallback);
    });

    var t = 0;
    var userRot = 0; // drag/keyboard offset, added on top of the auto-rotation
    var dragging = false;
    var lastX = 0;
    var running = true;
    var rafId = null;
    var reduceMotion = motionQuery.matches;
    function wantsLoop() {
      return running && !document.hidden && (!reduceMotion || dragging);
    }
    function frame() {
      rafId = null;
      if (!running || document.hidden) return;
      if (!dragging && !reduceMotion) t += 0.01;
      if (root) root.rotation.y = t * 0.6 + userRot;
      renderer.render(scene, camera);
      if (wantsLoop()) rafId = requestAnimationFrame(frame);
    }
    function start() {
      if (rafId === null && running && !document.hidden) rafId = requestAnimationFrame(frame);
    }
    function stop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }

    // Drag to rotate: pointer-captured, works with mouse, pen and touch.
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      try { canvas.focus({ preventScroll: true }); } catch (err) {}
      start();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      userRot += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
      start();
    });
    function endDrag() { dragging = false; start(); }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', function () { if (dragging) endDrag(); });
    // Keyboard rotation: arrow keys turn the model, Home resets the view.
    canvas.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { userRot -= 0.18; e.preventDefault(); start(); }
      else if (e.key === 'ArrowRight') { userRot += 0.18; e.preventDefault(); start(); }
      else if (e.key === 'Home') { userRot = 0; t = 0; e.preventDefault(); start(); }
    });
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener('change', function (e) { reduceMotion = e.matches; start(); });
    } else if (motionQuery.addListener) {
      motionQuery.addListener(function (e) { reduceMotion = e.matches; start(); });
    }
    start();

    // Stop rendering when canvas leaves viewport or tab is hidden to save GPU/CPU.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        var next = !!en[0].isIntersecting;
        if (next === running) return;
        running = next;
        if (running) start(); else stop();
      }, { threshold: 0 }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          initView(e.target);
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '200px' });
    canvases.forEach(function (c) { io.observe(c); });
  } else {
    canvases.forEach(initView);
  }
})();
