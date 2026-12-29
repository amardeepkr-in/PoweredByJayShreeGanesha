// Vanilla JS: tilt cards, pointer parallax, safe DOM shortener. No build step (InfinityFree-safe).
(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if(!reduce){
    document.querySelectorAll('.card3d,.tilt').forEach(function(el){
      el.addEventListener('pointermove', function(e){
        if(e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left)/r.width - .5;
        var y = (e.clientY - r.top)/r.height - .5;
        el.style.transform = 'perspective(900px) rotateX('+(-y*10)+'deg) rotateY('+(x*12)+'deg) translateY(-4px)';
      });
      el.addEventListener('pointerleave', function(){ el.style.transform=''; });
    });
    var hero = document.querySelector('.hero');
    var bg = document.querySelector('.hero-bg img');
    if(hero && bg){
      hero.addEventListener('pointermove', function(e){
        if(e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        var x = (e.clientX/window.innerWidth - .5)*18;
        var y = (e.clientY/window.innerHeight - .5)*12;
        bg.style.transform = 'scale(1.08) translate('+(-x)+'px,'+(-y)+'px)';
      });
    }
  }

  function copyText(t, btn){
    function done(){ if(btn){ var o=btn.textContent; btn.textContent='Copied ✓'; setTimeout(function(){btn.textContent=o;},1600); } }
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(done, done); }
    else { var ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy');}catch(e){} ta.remove(); done(); }
  }
  document.querySelectorAll('[data-copy]').forEach(function(btn){
    btn.addEventListener('click', function(){ copyText(btn.getAttribute('data-copy'), btn); });
  });

  var form = document.getElementById('shortenForm');
  if(form){
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var submitBtn = form.querySelector('button[type="submit"]');
      if(submitBtn && submitBtn.disabled) return;
      var btnLabel = submitBtn ? submitBtn.textContent : '';
      if(submitBtn){ submitBtn.disabled = true; submitBtn.textContent = 'Shrinking…'; }
      var urlEl = document.getElementById('longUrl');
      var aliasEl = document.getElementById('alias');
      var box = document.getElementById('shortResult');
      var url = (urlEl.value||'').trim();
      var alias = aliasEl ? aliasEl.value.trim() : '';
      box.textContent = '';
      var p = document.createElement('p'); p.className='muted'; p.textContent='Shrinking…'; box.appendChild(p);
      // AJAX always hits api.php (JSON); no-JS fallback posts to result.php (HTML)
      var apiUrl = 'api.php';
      var csrfMeta = document.querySelector('meta[name="csrf-token"]');
      var csrfVal = csrfMeta ? csrfMeta.getAttribute('content') : '';
      var hdrs = {'Content-Type':'application/x-www-form-urlencoded'};
      if(csrfVal) hdrs['X-CSRF-Token'] = csrfVal;
      fetch(apiUrl, {method:'POST', headers:hdrs, body:new URLSearchParams({url:url, alias:alias})})
        .then(function(r){ return r.json(); })
        .then(function(j){
          box.textContent='';
          var wrap = document.createElement('div'); wrap.className = j.ok ? 'result' : 'err';
          if(j.ok){
            wrap.appendChild(document.createTextNode('Your short link: '));
            var code = document.createElement('code'); code.textContent = j.short; wrap.appendChild(code);
            wrap.appendChild(document.createTextNode(' '));
            var btn = document.createElement('button'); btn.type='button'; btn.className='btn small'; btn.textContent='Copy';
            btn.addEventListener('click', function(){ copyText(j.short, btn); });
            wrap.appendChild(btn);
            var a = document.createElement('a'); a.href=j.short; a.target='_blank'; a.rel='noopener'; a.textContent=' Open ↗'; wrap.appendChild(a);
          } else {
            wrap.textContent = j.error || 'We could not shorten that link. Check the URL and try again.';
          }
          box.appendChild(wrap);
        })
        .catch(function(){ box.textContent=''; var d=document.createElement('div'); d.className='err'; d.textContent='Network error. Please try again.'; box.appendChild(d); })
        .finally(function(){ if(submitBtn){ submitBtn.disabled = false; submitBtn.textContent = btnLabel; } });
    });
  }
})();
