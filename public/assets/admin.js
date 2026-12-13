(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = 'rose-admin';
  const form = $('edit');
  let roses = [], current = null, photoUrl = '';
  const view = (name) => { for (const n of ['login', 'app', 'edit']) $(n).hidden = n !== name; scrollTo(0, 0); };

  const leave = (msg = '') => {
    sessionStorage.removeItem(KEY);
    $('pw').value = ''; $('login-msg').textContent = msg;
    view('login'); $('pw').focus();
  };
  async function call(url, opt = {}) {
    let r;
    try {
      r = await fetch(url, { ...opt, headers: { 'x-admin-password': sessionStorage.getItem(KEY) || '', ...opt.headers } });
    } catch { throw new Error('인터넷에 연결되지 않았어요. 연결을 확인하고 다시 시도해 주세요.'); }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 429) { leave(d.error); throw Object.assign(new Error(d.error), { left: true }); }
    if (!r.ok) throw new Error(d.error || '처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    return d;
  }
  const send = (method, body) => call('/api/admin', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  async function load(msg = '') {
    ({ roses } = await call('/api/admin'));
    $('count').textContent = `공개 ${roses.filter((r) => r.visible).length}송이, 숨김 ${roses.filter((r) => !r.visible).length}송이`;
    $('list').replaceChildren(...roses.map((r) => {
      const li = document.createElement('li');
      li.className = r.visible ? '' : 'off';
      const t = document.createElement(r.photo ? 'img' : 'span');
      t.className = 'thumb';
      if (r.photo) { t.src = r.photo; t.alt = ''; } else t.textContent = '사진 없음';
      const d = document.createElement('div'), s = document.createElement('strong'), m = document.createElement('small');
      s.textContent = r.name; m.textContent = `${r.visible ? '공개' : '숨김'}, ${r.kind}`;
      d.append(s, m);
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = '수정'; b.setAttribute('aria-label', `${r.name} 수정`);
      b.onclick = () => open(r);
      li.append(t, d, b);
      return li;
    }));
    $('app-msg').textContent = msg;
    view('app');
  }
  function showPhoto(src) {
    if (photoUrl) { URL.revokeObjectURL(photoUrl); photoUrl = ''; }
    $('preview').hidden = !src;
    if (src) $('preview').src = src; else $('preview').removeAttribute('src');
  }
  function open(r) {
    current = r;
    form.reset();
    $('edit-title').textContent = r ? `${r.name} 수정` : '장미 추가';
    $('edit-msg').textContent = '';
    if (r) {
      for (const k of ['name', 'latin', 'kind', 'tone', 'feature', 'location', 'source_name', 'source_url']) form.elements[k].value = r[k] || '';
      form.elements.visible.checked = r.visible;
    }
    showPhoto(r && r.photo);
    $('unphoto').hidden = !(r && r.photo);
    view('edit');
  }
  // 사진을 줄여서 새 JPEG으로 만든다. 이때 촬영 위치 같은 정보도 사라진다.
  async function shrink(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw new Error('이 사진은 열 수 없어요. JPG나 PNG 사진을 골라 주세요.'); }
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.84));
  }

  $('login').onsubmit = async (e) => {
    e.preventDefault();
    const b = e.submitter; b.disabled = true;
    sessionStorage.setItem(KEY, $('pw').value);
    try { await load(); $('pw').value = ''; $('login-msg').textContent = ''; }
    catch (x) { if (!x.left) leave(x.message); }
    b.disabled = false;
  };
  $('logout').onclick = () => leave();
  $('add').onclick = () => open(null);
  $('back').onclick = () => view('app');
  $('file').onchange = () => {
    const f = $('file').files[0];
    showPhoto(current && current.photo);
    if (f) { const u = URL.createObjectURL(f); showPhoto(u); photoUrl = u; }
  };
  $('unphoto').onclick = async () => {
    if (!confirm('이 사진을 빼면 저장소에서도 지워져요. 사진을 뺄까요?')) return;
    try { await call(`/api/photo?id=${current.id}`, { method: 'DELETE' }); await load('사진을 뺐어요.'); }
    catch (x) { if (!x.left) $('edit-msg').textContent = x.message; }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = form.elements, file = $('file').files[0];
    const body = { visible: f.visible.checked };
    for (const k of ['name', 'latin', 'kind', 'tone', 'feature', 'location', 'source_name', 'source_url']) body[k] = f[k].value;
    $('save').disabled = true; $('edit-msg').textContent = '저장하는 중이에요.';
    try {
      const jpg = file ? await shrink(file) : null;
      const { id } = await send(current ? 'PATCH' : 'POST', current ? { ...body, id: current.id } : body);
      // 사진에서 실패해도 다시 저장할 때 같은 장미가 두 번 생기지 않게 한다
      current = { ...(current || {}), ...body, id };
      if (jpg) await call(`/api/photo?id=${id}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: jpg });
      await load(`저장했어요: ${body.name.trim()}`);
    } catch (x) { if (!x.left) $('edit-msg').textContent = x.message; }
    $('save').disabled = false;
  };
  if (sessionStorage.getItem(KEY)) load().catch((x) => { if (!x.left) leave(x.message); });
})();
