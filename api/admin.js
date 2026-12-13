// 장미 글 관리: 목록(GET), 추가(POST), 수정·공개·숨김(PATCH)
const { sb, photoUrl, guard } = require('./_lib.js');
const KINDS = ['올드로즈', '유럽 장미', '기타'];
const TONES = ['크림·체리', '빨강', '분홍', '주황·분홍', '노랑', '하양', '보라', '미정'];
const clip = (v, n) => String(v ?? '').trim().slice(0, n);

module.exports = async (req, res) => {
  if (!(await guard(req, res))) return;

  if (req.method === 'GET') {
    const r = await sb('/rest/v1/roses?select=*&order=sort.asc,id.asc&limit=300');
    if (!r.ok) return res.status(500).json({ error: '장미를 불러오지 못했어요.' });
    return res.status(200).json({ roses: (await r.json()).map((x) => ({ ...x, photo: photoUrl(x.photo_path) })) });
  }
  if (req.method !== 'POST' && req.method !== 'PATCH') return res.status(405).json({ error: '지원하지 않는 요청이에요.' });

  let b;
  try { b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}; } catch { b = {}; }
  const row = {
    name: clip(b.name, 60), latin: clip(b.latin, 80), feature: clip(b.feature, 400), location: clip(b.location, 100),
    source_name: clip(b.source_name, 60), source_url: clip(b.source_url, 400),
    kind: b.kind, tone: b.tone, visible: b.visible === true,
  };
  if (!row.name) return res.status(400).json({ error: '장미 이름을 적어 주세요.' });
  if (!KINDS.includes(row.kind)) return res.status(400).json({ error: '종류를 골라 주세요.' });
  if (!TONES.includes(row.tone)) return res.status(400).json({ error: '꽃 색을 골라 주세요.' });
  if (row.source_url && !/^https?:\/\/\S+$/i.test(row.source_url)) return res.status(400).json({ error: '출처 주소는 https:// 로 시작해야 해요.' });

  let r;
  if (req.method === 'POST') {
    r = await sb('/rest/v1/roses', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(row) });
  } else {
    const id = Number(b.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: '어떤 장미인지 알 수 없어요. 목록을 새로 열어 주세요.' });
    r = await sb(`/rest/v1/roses?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }) });
  }
  if (!r.ok) return res.status(500).json({ error: '저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.' });
  const [saved] = await r.json();
  if (!saved) return res.status(404).json({ error: '이 장미를 찾지 못했어요. 목록을 새로 열어 주세요.' });
  return res.status(200).json({ id: saved.id });
};
