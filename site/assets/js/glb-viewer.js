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
    img.style.height = '240px';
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
    console.warn('WebGL not available; showing fallback images.');
    return;
  }

  canvases.forEach(function (canvas) {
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
      console.log('GLB loaded:', src);
    }, undefined, function (err) {
      console.error('GLB load failed:', src, err);
      if (fallback) showFallback(canvas, fallback);
    });

    var t = 0;
    function loop() {
      requestAnimationFrame(loop);
      t += 0.01;
      if (root) root.rotation.y = t * 0.6;
      renderer.render(scene, camera);
    }
    loop();
  });
})();
