import * as THREE from '../vendor/three/build/three.module.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';

(function () {
  var canvases = document.querySelectorAll('.glbcanvas');
  if (!canvases.length) return;

  function showFallback(canvas, src) {
    var img = document.createElement('img');
    img.src = src;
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
      var w = Math.max(1, canvas.clientWidth);
      var h = Math.max(1, canvas.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    size();
    window.addEventListener('resize', size);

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
    }, undefined, function (err) {
      console.error('GLB load failed:', src, err);
      if (fallback) showFallback(canvas, fallback);
    });

    var t = 0;
    var userRot = 0; // drag offset, added on top of the auto-rotation
    var dragging = false;
    var lastX = 0;
    var running = true;
    var rafId = null;
    function frame() {
      if (!running || document.hidden) { rafId = null; return; }
      if (!dragging) t += 0.01;
      if (root) root.rotation.y = t * 0.6 + userRot;
      renderer.render(scene, camera);
      if (running && !document.hidden) rafId = requestAnimationFrame(frame);
    }
    // Drag to rotate: pointer-captured, works with mouse, pen and touch.
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      userRot += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    });
    function endDrag() { dragging = false; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', function () { if (dragging) endDrag(); });
    function start() { if (rafId === null && running && !document.hidden) rafId = requestAnimationFrame(frame); }
    function stop() { if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } }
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
