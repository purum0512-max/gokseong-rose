(() => {
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };

  // 첫 화면: 처음 한 번 피어나고, 그다음은 스크롤할 때만 돌아간다
  const canvas = document.getElementById('hero-rose');
  const draw = window.Rose.painter(canvas);
  if (draw) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let open = calm ? 1 : 0, start = 0, queued = false;
    const frame = (now) => {
      queued = false;
      if (open < 1) {
        start = start || now;
        const t = Math.min((now - start) / 4200, 1);
        open = 1 - Math.pow(1 - t, 3);
      }
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const tall = w / h < 0.95, s = calm ? 0 : Math.min(scrollY / h, 1);
      draw({
        tone: '크림·체리', open,
        spin: 0.5 + open * 0.7 + s * 0.9,
        tilt: 0.98 - s * 0.25,
        scale: tall ? 1.22 : 1.3,
        x: tall ? 0.16 : 0.4,
        y: tall ? 0.34 : 0.02,
      });
      if (open < 1) ask();
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    ask();
    addEventListener('resize', ask);
    if (!calm) addEventListener('scroll', () => { if (scrollY < innerHeight) ask(); }, { passive: true });
  }

  const list = document.getElementById('rose-list');
  const link = (name, url) => {
    if (!/^https?:\/\//i.test(url || '')) return document.createTextNode(name);
    const a = el('a', '', name);
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    return a;
  };
  const plate = (r) => {
    const fig = el('figure', 'plate');
    const paint = () => {
      const c = el('canvas');
      c.setAttribute('role', 'img');
      c.setAttribute('aria-label', `${r.name}의 꽃 색을 참고한 그림`);
      if (window.Rose.drawStill(c, r.tone, r.id)) fig.prepend(c);
      fig.append(el('figcaption', '', '그림, 사진 준비 중'));
    };
    if (r.photo) {
      const img = el('img');
      img.src = r.photo; img.alt = `${r.name} 장미`; img.loading = 'lazy';
      img.onerror = () => { img.remove(); paint(); };
      fig.append(img);
    } else paint();
    return fig;
  };
  const card = (r) => {
    const a = el('article', 'rose');
    const body = el('div', 'rose-body');
    const h = el('h3', '', r.name);
    if (r.latin) { const s = el('span', 'latin', r.latin); s.lang = 'en'; h.append(s); }
    const meta = el('dl', 'rose-meta');
    const row = (k, v) => {
      const d = el('div'), dd = el('dd');
      dd.append(v);
      d.append(el('dt', '', k), dd);
      meta.append(d);
    };
    row('종류', r.kind);
    row('공원 안 위치', r.location || '확인하는 중이에요');
    if (r.source_name) row('특징 출처', link(r.source_name, r.source_url));
    body.append(h, el('p', 'rose-text', r.feature || '특징을 확인하는 중이에요.'), meta);
    a.append(plate(r), body);
    return a;
  };
  fetch('/api/roses')
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(({ roses }) => {
      list.replaceChildren(...(roses.length ? roses.map(card) : [el('p', 'note', '소개할 장미를 준비하고 있어요.')]));
    })
    .catch(() => {
      const b = el('button', 'button', '다시 불러오기');
      b.onclick = () => location.reload();
      list.replaceChildren(el('p', 'note', '장미를 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.'), b);
    });
})();
