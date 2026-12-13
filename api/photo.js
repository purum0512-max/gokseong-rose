// 장미 사진 올리기(POST)와 빼기(DELETE). 관리자만 쓸 수 있다.
const crypto = require('node:crypto');
const { sb, photoUrl, guard, BUCKET } = require('./_lib.js');
const MAX = 3 * 1024 * 1024;

// JPEG에서 촬영 위치 같은 부가 정보(APP1~APP15, 주석)를 뺀다. JPEG이 아니면 null
function cleanJpeg(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  const out = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return null;
    const m = buf[i + 1];
    if (m === 0xda) { out.push(buf.subarray(i)); return Buffer.concat(out); }
    const end = i + 2 + buf.readUInt16BE(i + 2);
    if (end > buf.length || end < i + 4) return null;
    if (!((m >= 0xe1 && m <= 0xef) || m === 0xfe)) out.push(buf.subarray(i, end));
    i = end;
  }
  return null;
}

const handler = async (req, res) => {
  if (!(await guard(req, res))) return;
  if (req.method !== 'POST' && req.method !== 'DELETE') return res.status(405).json({ error: '지원하지 않는 요청이에요.' });
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: '먼저 장미를 저장해 주세요.' });
  const found = await sb(`/rest/v1/roses?select=photo_path&id=eq.${id}`);
  const rose = found.ok ? (await found.json())[0] : null;
  if (!rose) return res.status(404).json({ error: '이 장미를 찾지 못했어요. 목록을 새로 열어 주세요.' });

  let path = null;
  if (req.method === 'POST') {
    const body = Buffer.isBuffer(req.body) ? req.body : null;
    if (!body || !body.length) return res.status(400).json({ error: '사진이 비어 있어요. 다시 골라 주세요.' });
    if (body.length > MAX) return res.status(413).json({ error: '사진이 너무 커요. 3MB보다 작은 사진을 골라 주세요.' });
    const jpg = cleanJpeg(body);
    if (!jpg) return res.status(400).json({ error: '사진 파일을 읽지 못했어요. 다른 사진을 골라 주세요.' });
    path = `${id}-${crypto.randomUUID()}.jpg`;
    const up = await sb(`/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'cache-control': 'max-age=31536000' }, body: jpg });
    if (!up.ok) return res.status(500).json({ error: '사진을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.' });
  }
  const r = await sb(`/rest/v1/roses?id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ photo_path: path, updated_at: new Date().toISOString() }) });
  const unused = r.ok ? rose.photo_path : path;
  if (unused) await sb(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: JSON.stringify({ prefixes: [unused] }) });
  if (!r.ok) return res.status(500).json({ error: '사진을 장미에 연결하지 못했어요. 다시 시도해 주세요.' });
  return res.status(200).json({ photo: photoUrl(path) });
};
module.exports = handler;
