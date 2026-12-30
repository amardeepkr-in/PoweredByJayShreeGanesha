import * as THREE from '../vendor/three/build/three.module.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';

(function () {
  var canvases = Array.prototype.slice.call(document.querySelectorAll('.glbcanvas'));
  if (!canvases.length) return;
  var motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduceMotion = motionQuery.matches;

  function showFallback(canvas, src) {
    if (!canvas || !canvas.parentNode) return;
    if (canvas.parentNode.querySelector('.stage-poster')) {
      canvas.remove();
      return;
    }
    if (!src) return;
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

  function showAllFallbacks() {
    canvases.forEach(function (canvas) {
      showFallback(canvas, canvas.getAttribute('data-fallback'));
    });
  }

  var glCanvas = document.createElement('canvas');
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
  } catch (e) {
    console.error('WebGL renderer failed', e);
    showAllFallbacks();
    return;
  }

  var loader = new GLTFLoader();
  var views = [];
  var rafId = null;
  var prevTs = 0;
  var loadQueue = [];
  var activeLoads = 0;
  var MAX_CONCURRENT_LOADS = 3;

  function pumpLoads() {
    while (activeLoads < MAX_CONCURRENT_LOADS && loadQueue.length) {
      // Prioritize cards currently visible in viewport
      var idx = 0;
      for (var k = 0; k < loadQueue.length; k++) {
        if (loadQueue[k].view.visible) { idx = k; break; }
      }
      var job = loadQueue.splice(idx, 1)[0];
      activeLoads++;
      (function (j) {
        loader.load(j.src, function (gltf) {
          activeLoads--;
          pumpLoads();
          var root = gltf.scene;
          var box = new THREE.Box3().setFromObject(root);
          var sizev = box.getSize(new THREE.Vector3());
          var center = box.getCenter(new THREE.Vector3());
          var maxDim = Math.max(sizev.x, sizev.y, sizev.z) || 1;
          var scale = 2.0 / maxDim;
          root.scale.setScalar(scale);
          root.position.sub(center.multiplyScalar(scale));
          j.view.scene.add(root);
          j.view.root = root;
          j.view.dirty = true;
          kick();
        }, undefined, function (err) {
          activeLoads--;
          pumpLoads();
          console.error('GLB load failed:', j.src, err);
          if (j.fallback) showFallback(j.view.canvas, j.fallback);
        });
      })(job);
    }
  }

  glCanvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    views.forEach(function (v) {
      if (v.fallback) showFallback(v.canvas, v.fallback);
    });
  });

  function updateCameraDist(view) {
    var w = view.w, h = view.h;
    if (w < 2 || h < 2) return;
    var aspect = w / h;
    view.camera.aspect = aspect;
    // Frame 2.0-wide x 1.125-tall centered relief cleanly (~84% width) across desktop and mobile aspects
    var halfFovRad = THREE.MathUtils.degToRad(view.camera.fov * 0.5);
    var distH = 0.72 / Math.tan(halfFovRad);
    var distW = (1.18 / Math.max(0.5, aspect)) / Math.tan(halfFovRad);
    view.camera.position.set(0, 0.16, Math.max(distH, distW));
    view.camera.lookAt(0, 0, 0);
    view.camera.updateProjectionMatrix();
  }

  function wantsLoop() {
    if (document.hidden) return false;
    return views.some(function (v) {
      return v.visible && v.root && (!reduceMotion || v.dragging || v.dirty);
    });
  }

  function renderView(v, dpr) {
    var pw = Math.max(1, Math.round(v.w * dpr));
    var ph = Math.max(1, Math.round(v.h * dpr));
    if (glCanvas.width !== pw || glCanvas.height !== ph) {
      renderer.setSize(pw, ph, false);
    }
    if (v.canvas.width !== pw || v.canvas.height !== ph) {
      v.canvas.width = pw;
      v.canvas.height = ph;
    }
    v.root.rotation.y = v.t * 0.55 + v.userRot;
    v.root.rotation.x = v.pitch;
    renderer.render(v.scene, v.camera);
    v.ctx.clearRect(0, 0, pw, ph);
    v.ctx.drawImage(glCanvas, 0, 0, pw, ph, 0, 0, pw, ph);
    if (!v.ready) {
      v.ready = true;
      if (v.canvas.parentNode) v.canvas.parentNode.classList.add('gl-ready');
    }
    v.dirty = false;
  }

  function tick(now) {
    rafId = null;
    if (document.hidden) return;
    var dt = prevTs ? Math.min(0.1, (now - prevTs) / 1000) : 0.016;
    prevTs = now;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    for (var i = 0; i < views.length; i++) {
      var v = views[i];
      if (!v.visible || !v.root || v.w < 2 || v.h < 2) continue;
      if (!v.dragging && !reduceMotion) {
        v.t += dt;
        v.dirty = true;
      } else if (v.dragging) {
        v.dirty = true;
      }
      if (v.dirty) renderView(v, dpr);
    }

    if (wantsLoop()) {
      rafId = requestAnimationFrame(tick);
    } else {
      prevTs = 0;
    }
  }

  function kick() {
    if (rafId === null && wantsLoop()) {
      prevTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  }

  var ro = 'ResizeObserver' in window ? new ResizeObserver(function (entries) {
    entries.forEach(function (entry) {
      var v = entry.target._pbView;
      if (!v) return;
      v.w = entry.contentRect.width;
      v.h = entry.contentRect.height;
      updateCameraDist(v);
      v.dirty = true;
    });
    kick();
  }) : null;

  var visObserver = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var v = entry.target._pbView;
      if (!v) return;
      v.visible = !!entry.isIntersecting;
      if (v.visible) v.dirty = true;
    });
    kick();
  }, { threshold: 0 }) : null;

  function initView(canvas) {
    if (canvas.dataset.loaded) return;
    canvas.dataset.loaded = '1';
    var src = canvas.getAttribute('data-src');
    var fallback = canvas.getAttribute('data-fallback');
    if (!src) return;

    var ctx = canvas.getContext('2d');
    if (!ctx) {
      if (fallback) showFallback(canvas, fallback);
      return;
    }

    var scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff8eb, 0x26143b, 1.35));
    var dir = new THREE.DirectionalLight(0xfff2d6, 1.25);
    dir.position.set(1.5, 2.2, 4.0);
    scene.add(dir);
    var rim = new THREE.DirectionalLight(0xd9b8ff, 0.35);
    rim.position.set(-2.0, 1.0, -2.0);
    scene.add(rim);

    var camera = new THREE.PerspectiveCamera(36, 1.5, 0.1, 50);
    var view = {
      canvas: canvas, ctx: ctx, fallback: fallback,
      scene: scene, camera: camera, root: null,
      w: canvas.clientWidth || 360, h: canvas.clientHeight || 240,
      t: 0, userRot: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0,
      visible: true, dirty: true, ready: false
    };
    canvas._pbView = view;
    updateCameraDist(view);
    views.push(view);

    if (ro) ro.observe(canvas);
    if (visObserver) visObserver.observe(canvas);

    loadQueue.push({ src: src, fallback: fallback, view: view });
    pumpLoads();

    canvas.addEventListener('pointerdown', function (e) {
      view.dragging = true;
      view.lastX = e.clientX;
      view.lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      try { canvas.focus({ preventScroll: true }); } catch (err) {}
      kick();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!view.dragging) return;
      view.userRot += (e.clientX - view.lastX) * 0.012;
      view.pitch = Math.max(-0.38, Math.min(0.38, view.pitch + (e.clientY - view.lastY) * 0.008));
      view.lastX = e.clientX;
      view.lastY = e.clientY;
      view.dirty = true;
      kick();
    });
    function endDrag() { view.dragging = false; view.dirty = true; kick(); }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', function () { if (view.dragging) endDrag(); });
    canvas.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { view.userRot -= 0.18; e.preventDefault(); view.dirty = true; kick(); }
      else if (e.key === 'ArrowRight') { view.userRot += 0.18; e.preventDefault(); view.dirty = true; kick(); }
      else if (e.key === 'ArrowUp') { view.pitch = Math.max(-0.38, view.pitch - 0.12); e.preventDefault(); view.dirty = true; kick(); }
      else if (e.key === 'ArrowDown') { view.pitch = Math.min(0.38, view.pitch + 0.12); e.preventDefault(); view.dirty = true; kick(); }
      else if (e.key === 'Home') { view.userRot = 0; view.pitch = 0; view.t = 0; e.preventDefault(); view.dirty = true; kick(); }
    });
  }

  function onMotionChange(e) { reduceMotion = e.matches; views.forEach(function (v) { v.dirty = true; }); kick(); }
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
  else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden) {
      views.forEach(function (v) { v.dirty = true; });
      kick();
    }
  });

  if (!ro) {
    window.addEventListener('resize', function () {
      views.forEach(function (v) {
        v.w = v.canvas.clientWidth;
        v.h = v.canvas.clientHeight;
        updateCameraDist(v);
        v.dirty = true;
      });
      kick();
    });
  }

  if ('IntersectionObserver' in window) {
    var loadObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          initView(entry.target);
          loadObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '200px' });
    canvases.forEach(function (c) { loadObserver.observe(c); });
  } else {
    canvases.forEach(initView);
  }

  window.addEventListener('pagehide', function () {
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    if (ro) ro.disconnect();
    if (visObserver) visObserver.disconnect();
    if (loadObserver) loadObserver.disconnect();
    views.forEach(function (v) {
      if (!v.root) return;
      v.root.traverse(function (obj) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(function (m) {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
    });
    renderer.dispose();
  });
})();
