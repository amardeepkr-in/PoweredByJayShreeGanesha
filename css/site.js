// Shared chrome + 4D tesseract emblem for standalone utility pages.
(function () {
  "use strict";

  // Mobile nav toggle.
  var nav = document.querySelector(".nav");
  var burger = document.getElementById("nav-burger");
  if (nav && burger) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () {
        nav.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
        burger.focus();
      }
    });
  }

  // Scrolled nav background.
  if (nav) {
    var onScroll = function () {
      nav.classList.toggle("scrolled", window.scrollY > 16);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Mark the current page in nav + footer links.
  var here = location.pathname.replace(/\/$/, "").replace(/\.html$/, "") || "/";
  document.querySelectorAll(".nav-links a, .footer-links a").forEach(function (a) {
    try {
      var u = new URL(a.href, location.href);
      var p = u.pathname.replace(/\/$/, "").replace(/\.html$/, "") || "/";
      if (p === here && u.origin === location.origin) {
        a.setAttribute("aria-current", "page");
      }
    } catch (e) {
      /* ignore */
    }
  });

  // Live 4D Tesseract emblem canvas on utility pages.
  var canvas = document.getElementById("emblem-4d-canvas");
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var size = 120;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    var verts = [];
    for (var i = 0; i < 16; i++) {
      verts.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
    }
    var edges = [];
    for (var a = 0; a < 16; a++) {
      for (var b = 0; b < 4; b++) {
        var c = a ^ (1 << b);
        if (a < c) edges.push([a, c]);
      }
    }

    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var angle = 0.7;

    var draw = function () {
      ctx.clearRect(0, 0, size, size);
      var cxw = Math.cos(angle), sxw = Math.sin(angle);
      var cyw = Math.cos(angle * 0.6), syw = Math.sin(angle * 0.6);
      var cxy = Math.cos(angle * 0.4), sxy = Math.sin(angle * 0.4);
      var pts = [];

      for (var k = 0; k < verts.length; k++) {
        var v = verts[k];
        var x = v[0], y = v[1], z = v[2], w = v[3];
        var x1 = x * cxy - y * sxy, y1 = x * sxy + y * cxy;
        x = x1; y = y1;
        var x2 = x * cxw - w * sxw, w2 = x * sxw + w * cxw;
        x = x2; w = w2;
        var y3 = y * cyw - w * syw, w3 = y * syw + w * cyw;
        y = y3; w = w3;
        var f4 = 2.6 / (3.0 - w);
        var f3 = 34 / (3.6 - z * f4);
        pts.push([size / 2 + x * f4 * f3, size / 2 + y * f4 * f3]);
      }

      ctx.strokeStyle = "rgba(212, 155, 75, 0.72)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (var e = 0; e < edges.length; e++) {
        var p1 = pts[edges[e][0]];
        var p2 = pts[edges[e][1]];
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
      }
      ctx.stroke();

      if (!reduced) {
        angle += 0.012;
        requestAnimationFrame(draw);
      }
    };
    draw();
  }

  // Toast helper.
  var toastTimer = 0;
  window.showToast = function (message) {
    var el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.classList.remove("show");
    }, 2200);
  };

  // Clipboard with execCommand fallback.
  window.copyText = async function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        /* fall through */
      }
    }
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  };
})();
