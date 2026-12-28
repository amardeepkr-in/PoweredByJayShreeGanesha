// three.js gold-particle field behind the hero. Self-hosted (no CDN), CSP-safe.
// Follows threejs-scene-setup patterns (r188): scene, camera, renderer, Timer loop,
// resize, pixel-ratio budget, visibility/reduced-motion handling.
import * as THREE from '../vendor/three/build/three.module.js';

(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var canvas = document.getElementById('webgl');
  if (!canvas) return;

  // --- Scene, camera, renderer ---------------------------------------------
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); // starting budget; profile on target hardware
  function sizeRenderer() {
    var w = Math.max(1, canvas.clientWidth);
    var h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  camera.position.set(0, 0, 4);
  camera.lookAt(0, 0, 0);

  // --- Gold particle field --------------------------------------------------
  var N = 220;
  var pos = new Float32Array(N * 3);
  var seed = new Float32Array(N);
  for (var i = 0; i < N; i++) {
    pos[i * 3] = Math.random() * 2 - 1;
    pos[i * 3 + 1] = Math.random() * 2 - 1;
    pos[i * 3 + 2] = Math.random() * 2 - 1;
    seed[i] = Math.random() * 6.28;
  }
  var pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  var pMat = new THREE.PointsMaterial({ color: 0xffc84d, size: 0.05, transparent: true, opacity: 0.85, sizeAttenuation: true });
  var points = new THREE.Points(pGeo, pMat);
  scene.add(points);

  // --- Loop ----------------------------------------------------------------
  var timer = new THREE.Timer();
  timer.connect(document); // avoid huge delta after a hidden tab
  var running = true;
  var visible = true;
  var raf = null;
  var mx = 0, my = 0;

  window.addEventListener('pointermove', function (e) {
    mx = (e.clientX / window.innerWidth) * 2 - 1;
    my = -(e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    kick();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; kick(); }, { threshold: 0 }).observe(canvas);
  }

  function kick() {
    if (!raf && running && visible) raf = requestAnimationFrame(loop);
  }

  function loop() {
    raf = null;
    if (!running || !visible) return;
    timer.update(); // no arg: connected to document
    var dt = Math.min(Math.max(timer.getDelta(), 0), 0.1); // seconds; bound stalls
    var t = performance.now() * 0.001;
    var arr = points.geometry.attributes.position.array;
    for (var i = 0; i < N; i++) {
      arr[i * 3] = (pos[i * 3]) + Math.sin(t * 0.6 + seed[i]) * 0.06;
      arr[i * 3 + 1] = (pos[i * 3 + 1]) + Math.cos(t * 0.4 + seed[i]) * 0.05;
      arr[i * 3] += mx * 0.08 * pos[i * 3 + 2];
      arr[i * 3 + 1] += my * 0.08 * pos[i * 3 + 2];
    }
    points.geometry.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  sizeRenderer();
  window.addEventListener('resize', sizeRenderer);
  Object.assign(window, { renderer: renderer, scene: scene, camera: camera });

  kick();
})();
