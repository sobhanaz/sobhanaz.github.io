/* Behaviour of the page. The texts and CV lines come from window.PAGE, which build.js writes into each language's page. */
(() => {
  const P = window.PAGE, T = P.ui, $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]), num = n => P.lang === 'fa' ? Number(n).toLocaleString('fa-IR', { useGrouping: false }) : n;
  const LINES = P.lines.map(([key, text, kind, where, local]) => ({ key, text, kind, where, local: local || text }));
  const names = gaps => gaps.map(g => T.gaps[g] || g).join(P.dir === 'rtl' ? '، ' : ', ');

  /* ---- ask, mark, answer ---- */
  const spot = key => document.querySelector(`[data-u="${key}"]`), desk = $('desk'), box = $('result');
  function mark(lines, dim = true) {
    desk.querySelectorAll('.u.hit').forEach(n => n.classList.remove('hit', 'now'));
    const nodes = [...new Set(lines.map(l => l.key))].map(spot).filter(Boolean).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
    nodes.forEach((n, i) => { n.style.setProperty('--d', Math.min(i * .35, 1.8) + 's'); n.classList.add('hit'); });
    desk.classList.toggle('asked', dim && nodes.length > 0);
    return nodes;
  }
  function go(key) { const n = spot(key); document.querySelectorAll('.now').forEach(x => x.classList.remove('now')); n.classList.add('now'); n.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }
  let loading; const base = document.currentScript.src.replace(/site\.js.*/, 'ask/');
  const model = () => loading = loading || Promise.all([fetch(base + 'vectors.bin').then(r => r.ok ? r.arrayBuffer() : Promise.reject()), fetch(base + 'vocab.txt').then(r => r.text())])
    .then(([v, w]) => Ask.setModel(new Int8Array(v), w)).catch(() => {});   // without the model the rules still answer
  const mailTo = (s, b) => `mailto:${P.email}?subject=${encodeURIComponent(s)}&body=${encodeURIComponent(b)}`;
  let turn = 0; const size = () => $('q').classList.toggle('long', $('q').value.length > 90);   // a pasted job ad gets normal text size
  async function ask(q) {
    size(); q = q.trim(); const mine = ++turn; if (!q) return $('q').focus();
    $('clear').hidden = false; $('tries').hidden = true; dots.stir();
    const t0 = performance.now(), work = () => Ask.isAd(q) ? { rows: Ask.matchAd(q, LINES, P.lang) } : Ask.answer(q, LINES, 5, P.lang);
    let a = work(), waited = 0;
    if (!Ask.hasModel() && (a.rows ? a.rows.some(r => r.by === 'none') : a.by === 'none')) { box.innerHTML = `<p>${esc(T.searching)}</p>`; const w = performance.now(); await model(); waited = performance.now() - w; if (mine !== turn) return; a = work(); }
    const ms = Math.max(1, Math.round(performance.now() - t0 - waited));
    if (a.rows) {
      const ok = a.rows.filter(r => r.status !== 'no').length, say = r => r.status === 'yes' ? (r.by === 'meaning' ? T.close : T.yes) : r.status === 'no' ? T.no : fill(T.part, { x: names(r.gaps) });
      mark(a.rows.flatMap(r => r.hits));
      box.innerHTML = a.rows.length ? `<h3>${esc(fill(T.adHead, { a: num(ok), b: num(a.rows.length) }))}</h3><ol>${a.rows.map((r, i) => `<li><button type="button" class="ev need ${r.status}" data-row="${i}"${r.hits[0] ? '' : ' disabled'}><b dir="auto">${esc(r.text)}</b><span>${esc(say(r))}</span></button></li>`).join('')}</ol>
        <div class="row"><a class="btn" href="${mailTo('CV', a.rows.map(r => `- ${r.text}: ${say(r)}`).join('\n'))}">${esc(T.mailResult)}</a></div>` : `<h3>${esc(T.noReq)}</h3>`;
      box.querySelectorAll('[data-row]').forEach(n => n.onclick = () => { const r = a.rows[n.dataset.row]; if (r.hits[0]) { mark(r.hits); go(r.hits[0].key); } });
    } else {
      mark(a.hits); const gap = a.gaps.length ? esc(fill(T.gap, { x: names(a.gaps) })) : '';
      box.innerHTML = a.hits.length ? `<h3>${esc(a.by === 'meaning' ? T.near : a.hits.length === 1 ? T.one : fill(T.many, { n: num(a.hits.length) }))}</h3>${gap ? `<p>${gap}</p>` : ''}<ol>${a.hits.map((l, i) => `<li><button type="button" class="ev" data-go="${l.key}"><small>${esc(l.where)}</small><span class="u hit${P.dir === 'rtl' && !/[\u0600-\u06FF]/.test(l.local) ? ' ltr' : ''}" style="--d:${i * .3}s">${esc(l.local)}</span></button></li>`).join('')}</ol><p class="by">${esc(fill(a.by === 'rules' ? T.byRules : T.byModel, { n: num(ms) }))}</p>`
        : `<h3>${gap || esc(T.none)}</h3><p>${esc(a.by === 'words' && T.wrongLang ? T.wrongLang : T.noGuess)}</p><div class="row"><a class="btn" href="${mailTo('CV', q)}">${esc(T.mailQ)}</a></div>`;
      box.querySelectorAll('[data-go]').forEach(n => n.onclick = () => go(n.dataset.go));
    }
  }
  $('form').onsubmit = e => { e.preventDefault(); ask($('q').value); };
  $('q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask($('q').value); } };
  $('q').oninput = size; if (P.lang === 'en') $('q').onfocus = model;
  $('tries').onclick = e => { const n = e.target.closest('button'); if (!n) return; $('q').value = 'ad' in n.dataset ? T.ad : n.textContent; ask($('q').value); };
  $('clear').onclick = () => { turn++; mark([]); $('q').value = ''; size(); box.innerHTML = ''; $('clear').hidden = true; $('tries').hidden = false; $('q').focus(); };
  new IntersectionObserver(([e]) => { $('back').hidden = e.isIntersecting || !document.querySelector('.asked'); }).observe($('form'));
  /* The marker shows once what it does, when the lines about AI come into view. */
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); if (!turn) mark(['ai.1', 'ai.2', 'ai.3'].map(key => ({ key })), false); } }, { threshold: .5 }).observe(spot('ai.1').closest('.part'));

  /* ---- the portrait made of dots: they gather when seen, move away from the pointer, and stir while the CV is searched ---- */
  const dots = (() => {
    const cv = $('dots'), g = cv.getContext('2d'), pic = new Image(); let pts = [], W, H, D, run = false, seen = false, mx = -1e4, my = -1e4;
    function build() {
      D = Math.min(devicePixelRatio || 1, 2); W = cv.width = cv.clientWidth * D; H = cv.height = cv.clientHeight * D; if (!W || !pic.width) return;
      const o = document.createElement('canvas'); o.width = pic.width; o.height = pic.height; const c = o.getContext('2d', { willReadFrequently: true }); c.drawImage(pic, 0, 0);
      let px; try { px = c.getImageData(0, 0, o.width, o.height).data; } catch { return; }
      const s = Math.min(W / o.width, H / o.height), ox = (W - o.width * s) / 2, oy = (H - o.height * s) / 2, step = innerWidth < 860 ? 2 : 1; pts = [];
      for (let y = 0; y < o.height; y += step) for (let x = 0; x < o.width; x += step) {
        const raw = px[(y * o.width + x) * 4 + 1] / 255, l = Math.min(1, Math.pow(Math.max(0, raw - .035) * 1.45, .62));   // the photo is dark: lift it
        if (Math.random() > l * l * .95) continue;
        const hx = ox + (x + Math.random()) * s, hy = oy + (y + Math.random()) * s, far = calm ? 0 : 1;
        pts.push({ hx, hy, x: hx + far * (Math.random() - .5) * W, y: hy + far * (Math.random() - .5) * H, vx: 0, vy: 0, l: .2 + l * .8, r: (.7 + l * 1.25) * D * Math.max(1, s / D / 2.8), k: .012 + Math.random() * .03 });
      }
      wake();
    }
    function frame() {
      let busy = 0; g.clearRect(0, 0, W, H); g.fillStyle = '#ECE9E2'; const R = 90 * D;
      for (const p of pts) {
        const dx = p.x - mx, dy = p.y - my, q = dx * dx + dy * dy;
        if (q < R * R && q > 1) { const f = (1 - Math.sqrt(q) / R) * 2.4 * D / Math.sqrt(q); p.vx += dx * f; p.vy += dy * f; }
        p.vx = (p.vx + (p.hx - p.x) * p.k) * .86; p.vy = (p.vy + (p.hy - p.y) * p.k) * .86; p.x += p.vx; p.y += p.vy; busy += Math.abs(p.vx) + Math.abs(p.vy);
        g.globalAlpha = p.l; g.fillRect(p.x, p.y, p.r, p.r);
      }
      if (seen && busy > pts.length * .01) requestAnimationFrame(frame); else run = false;   // rest when nothing moves
    }
    const wake = () => { if (!run && pts.length) { run = true; requestAnimationFrame(frame); } };
    pic.onload = () => { new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) pts.length ? wake() : build(); }).observe(cv); }; pic.src = cv.dataset.src;
    if (!calm) { cv.onpointermove = e => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) * D; my = (e.clientY - r.top) * D; wake(); }; cv.onpointerleave = () => { mx = my = -1e4; wake(); }; }
    let w0 = innerWidth, t; addEventListener('resize', () => { if (innerWidth !== w0) { w0 = innerWidth; clearTimeout(t); t = setTimeout(build, 200); } });
    return { stir() { if (calm) return; for (const p of pts) { p.vx += (Math.random() - .5) * 46 * D; p.vy += (Math.random() - .5) * 46 * D; } wake(); } };
  })();

  /* ---- language menu ---- */
  const menu = document.querySelector('.langs'); document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; }); document.addEventListener('keydown', e => { if (e.key === 'Escape') menu.open = false; });

  /* ---- the film of projects: the project in view gets its colours, and its name above lights up ---- */
  const film = $('film'), tabs = [...document.querySelectorAll('.index button')], reels = [...film.children];
  tabs.forEach((b, i) => b.onclick = () => reels[i].scrollIntoView({ inline: 'start', block: 'nearest', behavior: calm ? 'auto' : 'smooth' }));
  const seen = new Map(), eye = new IntersectionObserver(es => {
    es.forEach(e => seen.set(e.target, e.intersectionRect.width * e.intersectionRect.height));
    const top = reels.reduce((a, b) => (seen.get(b) || 0) > (seen.get(a) || 0) ? b : a);
    reels.forEach((x, i) => { x.classList.toggle('on', x === top); x === top ? tabs[i].setAttribute('aria-current', 'true') : tabs[i].removeAttribute('aria-current'); });
  }, { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1] }); reels.forEach(x => eye.observe(x));
  film.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || e.target !== film) return; e.preventDefault(); tabs[tabs.findIndex(b => b.hasAttribute('aria-current')) + d * (P.dir === 'rtl' ? -1 : 1)]?.click(); };

  /* ---- proposals: the full samples are never on this site, they are sent by hand after the signature ---- */
  const rail = $('rail'), dir = P.dir === 'rtl' ? -1 : 1; $('prev').onclick = () => rail.scrollBy({ left: -560 * dir, behavior: 'smooth' }); $('next').onclick = () => rail.scrollBy({ left: 560 * dir, behavior: 'smooth' });
  const nda = $('nda'), form = $('nda-form'); let what = '';
  rail.onclick = e => { const b = e.target.closest('button'); if (!b) return; what = b.dataset.p; form.reset(); form.hidden = false; $('nda-done').hidden = true; $('nda-err').hidden = true; nda.showModal(); };
  nda.querySelectorAll('[data-close]').forEach(b => b.onclick = () => nda.close()); nda.onclick = e => { if (e.target === nda) nda.close(); };
  nda.querySelectorAll('[data-copy]').forEach(b => { const label = b.textContent, from = $(b.dataset.copy); b.onclick = async () => {
    try { await navigator.clipboard.writeText(from.value || from.textContent); b.textContent = P.copied; setTimeout(() => b.textContent = label, 2000); }
    catch { from.select ? from.select() : getSelection().selectAllChildren(from); }   // copying blocked: mark the text so the visitor can copy it
  }; });
  form.onsubmit = e => {
    e.preventDefault(); const v = n => form.elements[n].value.trim(), phone = v('phone'), digits = phone.replace(/\D/g, '').length;
    const good = v('name') && v('signature') && form.elements.agree.checked && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email')) && /^\+?[\d\s\-().]{7,20}$/.test(phone) && digits >= 8 && digits <= 15;
    $('nda-err').hidden = !!good; if (!good) return;
    const text = [['Proposal', what], ['Name', v('name')], ['Email', v('email')], ['Phone', phone], ['Company', v('company') || '-'], ['Agreed', form.elements.agree.parentNode.textContent.trim()], ['Signature', v('signature')], ['Date', new Date().toISOString().slice(0, 10)]].map(x => x.join(': ')).join('\n');
    // the visitor sends it from their own email app, so the page never says that it was sent
    $('nda-text').value = text; $('nda-mail').href = mailTo('NDA signed: ' + what, text); $('nda-gmail').href = `https://mail.google.com/mail/?view=cm&fs=1&to=${P.email}&su=${encodeURIComponent('NDA signed: ' + what)}&body=${encodeURIComponent(text)}`; form.hidden = true; $('nda-done').hidden = false; $('nda-mail').focus(); $('nda-mail').click();
  };
})();
