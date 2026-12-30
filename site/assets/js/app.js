// Vanilla JS: tilt cards, pointer parallax, safe DOM shortener. No build step (InfinityFree-safe).
(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if(!reduce && window.matchMedia('(hover:hover) and (pointer:fine)').matches){
    document.querySelectorAll('.card3d,.tilt').forEach(function(el){
      el.addEventListener('pointermove', function(e){
        if(e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left)/r.width - .5;
        var y = (e.clientY - r.top)/r.height - .5;
        el.style.transform = 'perspective(900px) rotateX('+(-y*6)+'deg) rotateY('+(x*8)+'deg) translateY(-2px)';
      });
      el.addEventListener('pointerleave', function(){ el.style.transform=''; });
    });
    var hero = document.querySelector('.hero');
    var bg = document.querySelector('.hero-bg img');
    if(hero && bg){
      var heroRaf = 0, heroX = 0, heroY = 0;
      hero.addEventListener('pointermove', function(e){
        if(e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        heroX = (e.clientX/window.innerWidth - .5)*18;
        heroY = (e.clientY/window.innerHeight - .5)*12;
        if(!heroRaf){
          heroRaf = requestAnimationFrame(function(){
            heroRaf = 0;
            bg.style.transform = 'scale(1.08) translate('+(-heroX)+'px,'+(-heroY)+'px)';
          });
        }
      });
      hero.addEventListener('pointerleave', function(){ bg.style.transform = ''; });
    }
  }

  function announce(msg){
    var el = document.getElementById('pbLive');
    if(!el){ el=document.createElement('div'); el.id='pbLive'; el.className='sr-only'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite'); document.body.appendChild(el); }
    el.textContent = msg;
  }
  function copyText(t, btn){
    function done(){ if(btn){ var o=btn.textContent; btn.textContent='Copied ✓'; setTimeout(function(){btn.textContent=o;},1600); } announce('Copied to clipboard'); }
    function fail(){ announce('Copy failed. Select the link and copy it manually.'); }
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(done, fail); }
    else {
      var ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select(); var ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
      ta.remove(); if(ok) done(); else fail();
    }
  }
  // Ad media that fails to load (dead/protected URL) swaps to the titled fallback card.
  document.addEventListener('error', function(e){
    var el = e.target;
    if(!el || !el.closest) return;
    var card = el.closest('.ad-creative');
    if(card){ card.classList.add('media-failed'); var fb=card.querySelector('.ad-fallback'); if(fb) fb.hidden=false; if(el.parentNode) el.remove(); }
  }, true);
  document.querySelectorAll('[data-copy]').forEach(function(btn){
    btn.addEventListener('click', function(){ copyText(btn.getAttribute('data-copy'), btn); });
  });

  // Share row: native share where available, else WhatsApp / X / Telegram links.
  function shareRow(short, dest){
    var row = document.createElement('div'); row.className = 'share-row';
    var text = 'Blessed short link: ' + short;
    if(navigator.share){
      var sb = document.createElement('button'); sb.type='button'; sb.className='share-btn'; sb.textContent='Share ↗';
      sb.addEventListener('click', function(){ navigator.share({title: document.title, text: text, url: short}).catch(function(){}); });
      row.appendChild(sb);
    }
    [['WhatsApp','https://wa.me/?text=' + encodeURIComponent(text)],
     ['X','https://twitter.com/intent/tweet?text=' + encodeURIComponent(text)],
     ['Telegram','https://t.me/share/url?url=' + encodeURIComponent(short) + '&text=' + encodeURIComponent('Blessed short link')]].forEach(function(s){
      var a = document.createElement('a'); a.className='share-btn'; a.href=s[1]; a.target='_blank'; a.rel='noopener';
      a.appendChild(document.createTextNode(s[0]));
      var sr = document.createElement('span'); sr.className='sr-only'; sr.textContent=' (opens in new tab)'; a.appendChild(sr);
      row.appendChild(a);
    });
    return row;
  }

  // Local history (this browser only): last 5 links created here.
  function historyKey(){ return 'pbjsg_history_v1'; }
  function loadHistory(){ try{ var v=JSON.parse(localStorage.getItem(historyKey()) || '[]'); return Array.isArray(v) ? v.filter(function(x){ return x && typeof x.short==='string' && /^https?:\/\//i.test(x.short) && typeof x.url==='string'; }) : []; }catch(e){ return []; } }
  function saveHistory(list){ try{ localStorage.setItem(historyKey(), JSON.stringify(Array.isArray(list) ? list.slice(0,5) : [])); }catch(e){} }
  function renderHistory(){
    var box = document.getElementById('recentLinks'); if(!box) return;
    var list = loadHistory();
    if(!list.length){ box.hidden = true; box.innerHTML=''; return; }
    box.hidden = false;
    box.innerHTML = '';
    var h = document.createElement('h2'); h.textContent = 'Your recent links'; box.appendChild(h);
    list.forEach(function(item){
      var d = document.createElement('div'); d.className = 'recent-item';
      var c = document.createElement('code'); c.textContent = item.short; d.appendChild(c);
      var dest = document.createElement('span'); dest.className='dest'; dest.textContent = item.url; d.appendChild(dest);
      var acts = document.createElement('span'); acts.className='acts';
      var b = document.createElement('button'); b.type='button'; b.className='btn small ghost'; b.textContent='Copy';
      b.addEventListener('click', function(){ copyText(item.short, b); }); acts.appendChild(b);
      var a = document.createElement('a'); a.className='btn small ghost'; a.href=item.short; a.target='_blank'; a.rel='noopener'; a.textContent='Open ↗'; acts.appendChild(a);
      d.appendChild(acts); box.appendChild(d);
    });
  }
  renderHistory();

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
      fetch(apiUrl, {method:'POST', credentials:'same-origin', headers:hdrs, body:new URLSearchParams({url:url, alias:alias})})
        .then(function(r){
          return r.text().then(function(txt){
            try{ return JSON.parse(txt); }
            catch(e){
              if(r.status === 403) return {ok:false, error:'Security token expired. Reload the page and try again.'};
              return {ok:false, error:'Server error (' + r.status + '). Please try again.'};
            }
          });
        })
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
            var hist = loadHistory().filter(function(x){ return x.short !== j.short; });
            hist.unshift({short: j.short, url: j.url}); saveHistory(hist); renderHistory();
          } else {
            wrap.textContent = j.error || 'We could not shorten that link. Check the URL and try again.';
          }
          box.appendChild(wrap);
          if(j.ok) box.appendChild(shareRow(j.short, j.url));
        })
        .catch(function(){ box.textContent=''; var d=document.createElement('div'); d.className='err'; d.textContent='Network error. Please try again.'; box.appendChild(d); })
        .finally(function(){ if(submitBtn){ submitBtn.disabled = false; submitBtn.textContent = btnLabel; } });
    });
  }
  // Gallery filter: search + form-range chips (no inline handlers, CSP-safe).
  (function(){
    var cards = Array.prototype.slice.call(document.querySelectorAll('.gcard'));
    if(!cards.length) return;
    var search = document.getElementById('gSearch');
    var count = document.getElementById('gCount');
    var empty = document.getElementById('gEmpty');
    var range = 'all';
    function syncUrl(){
      var params = new URLSearchParams(location.search);
      var qv = search ? search.value.trim() : '';
      if(qv) params.set('q', qv); else params.delete('q');
      if(range && range !== 'all') params.set('range', range); else params.delete('range');
      var qs = params.toString();
      if(history.replaceState) history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }
    function apply(){
      var q = (search && search.value || '').trim().toLowerCase();
      var shown = 0;
      cards.forEach(function(card){
        var num = parseInt(card.dataset.num, 10);
        var inRange = range === 'all' || (num >= parseInt(range.split('-')[0], 10) && num <= parseInt(range.split('-')[1], 10));
        var name = (card.dataset.name || '').toLowerCase();
        var matches = !q || name.indexOf(q) !== -1 || ('form ' + num).indexOf(q) !== -1;
        var show = inRange && matches;
        card.style.display = show ? '' : 'none';
        if(show) shown++;
      });
      count.textContent = shown + ' of ' + cards.length + ' shown';
      empty.hidden = shown !== 0;
    }
    // Restore filter state from the URL so deep links and reloads keep it.
    var params = new URLSearchParams(location.search);
    var initQ = params.get('q') || '';
    var initRange = params.get('range') || 'all';
    if(search && initQ) search.value = initQ;
    var filterBtns = Array.prototype.slice.call(document.querySelectorAll('[data-filter]'));
    if(!filterBtns.some(function(b){ return b.dataset.filter === initRange; })) initRange = 'all';
    range = initRange;
    filterBtns.forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.filter === range ? 'true' : 'false'); });
    if(search) search.addEventListener('input', function(){ apply(); syncUrl(); });
    filterBtns.forEach(function(btn){
      btn.addEventListener('click', function(){
        range = btn.dataset.filter;
        filterBtns.forEach(function(b){ b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
        apply(); syncUrl();
      });
    });
    apply();
  })();
  // Live alias preview: show the would-be short URL as the user types.
  document.querySelectorAll('#alias').forEach(function(aliasEl){
    var preview = document.getElementById('aliasPreview');
    if(!preview) return;
    var form = aliasEl.closest('form');
    var pretty = !!(form && form.dataset.pretty === '1');
    var canon = document.querySelector('meta[property="og:url"]');
    var base = location.origin;
    if(canon && canon.content){ try{ base = new URL('.', canon.content).href.replace(/\/$/, ''); }catch(e){} }
    aliasEl.addEventListener('input', function(){
      var v = aliasEl.value.trim();
      if(!v){ preview.innerHTML=''; return; }
      var ok = /^[A-Za-z0-9\-_]{3,30}$/.test(v);
      var link = document.createElement('span'); link.className='muted small';
      if(ok){
        link.appendChild(document.createTextNode('You will get '));
        var code = document.createElement('code');
        code.textContent = pretty ? base + '/' + v : base + '/go.php?c=' + v;
        link.appendChild(code);
      } else {
        link.textContent = 'Alias: 3–30 chars, letters / numbers / - / _ only.';
      }
      preview.innerHTML=''; preview.appendChild(link);
    });
  });
  // Confirm-before-submit for forms marked data-confirm (CSP-safe: no inline handlers).
  document.addEventListener('submit', function(e){
    var form = e.target.closest && e.target.closest('form[data-confirm]');
    if(form && !window.confirm(form.getAttribute('data-confirm'))) e.preventDefault();
  });
  // Ad media URL auto-detect: kind select follows the file extension (admin only).
  document.querySelectorAll('input[name="ad_media_url"]').forEach(function(inp){
    inp.addEventListener('input', function(){
      var form = inp.closest('form');
      if(!form) return;
      var sel = form.querySelector('select[name="ad_kind"]');
      if(!sel) return;
      var url = inp.value.trim(); var k = '';
      if(/\.(mp4|webm|ogg|ogv|mov|m4v|mkv)(\?|$)/i.test(url)) k = 'video';
      else if(/\.(jpe?g|png|gif|webp|avif|svg|bmp|ico)(\?|$)/i.test(url)) k = 'image';
      if(k && (sel.value === 'auto' || sel.value === 'html' || sel.value === 'image' || sel.value === 'video' || sel.value === '')) sel.value = k;
    });
  });
  // Hamburger menu toggle via event delegation (CSP-safe: no inline handlers).
  // One menu at a time; closes on link click, form submit, Escape, outside click,
  // and when the viewport grows past the hamburger breakpoint (1024px).
  function findMenu(btn){
    var container = btn.closest('.topbar, .adminnav');
    if(!container) return null;
    var nav = container.querySelector('nav, .adminnav-links');
    return nav ? { btn: btn, nav: nav } : null;
  }
  function setMenu(menu, open, focusBtn){
    if(!menu) return;
    menu.nav.classList.toggle('open', open);
    menu.btn.setAttribute('aria-expanded', String(open));
    menu.btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if(focusBtn && open) menu.btn.focus();
  }
  function closeAllMenus(focusBtn){
    document.querySelectorAll('.hamburger').forEach(function(b){
      var m = findMenu(b);
      if(m && m.nav.classList.contains('open')) setMenu(m, false);
    });
    if(focusBtn && focusBtn.classList) focusBtn.focus();
  }
  document.addEventListener('click', function(e){
    var btn = e.target.closest('.hamburger');
    if(btn){
      var menu = findMenu(btn);
      if(menu) setMenu(menu, !menu.nav.classList.contains('open'));
      return;
    }
    // Click on a link inside an open menu: close it.
    var link = e.target.closest('.topbar nav a, .adminnav-links a');
    if(link && link.closest('.topbar, .adminnav')) closeAllMenus();
    // Click anywhere outside the open menu: close it.
    if(!e.target.closest('.topbar, .adminnav') && document.querySelector('.topbar nav.open, .adminnav-links.open')) closeAllMenus();
  });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && document.querySelector('.topbar nav.open, .adminnav-links.open')){
      var hb = document.querySelector('.hamburger[aria-expanded="true"]');
      closeAllMenus(hb);
    }
  });
  document.addEventListener('submit', function(e){
    if(e.target.closest && e.target.closest('.adminnav-links')) closeAllMenus();
  });
  var menuQuery = window.matchMedia('(max-width: 1024px)');
  function onMenuQueryChange(e){ if(!e.matches) closeAllMenus(); }
  if(menuQuery.addEventListener) menuQuery.addEventListener('change', onMenuQueryChange);
  else if(menuQuery.addListener) menuQuery.addListener(onMenuQueryChange);
})();
