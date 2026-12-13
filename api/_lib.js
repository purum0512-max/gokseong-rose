// 서버에서만 쓰는 공통 함수. 키와 비밀번호는 환경변수로만 읽는다.
const crypto = require('node:crypto');
const SB_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const BUCKET = 'roses';
const MAX_FAILS = 8, WINDOW_MIN = 15;

const ready = () => Boolean(SB_URL && SB_KEY);
const sb = (path, { headers, ...opt } = {}) => fetch(`${SB_URL}${path}`, {
  ...opt,
  headers: {
    apikey: SB_KEY,
    ...(String(SB_KEY).startsWith('eyJ') ? { Authorization: `Bearer ${SB_KEY}` } : {}),
    'Content-Type': 'application/json',
    ...headers,
  },
});
const photoUrl = (p) => (p ? `${SB_URL}/storage/v1/object/public/${BUCKET}/${p}` : '');
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();

// 비밀번호 확인. 같은 곳에서 15분 안에 8번 틀리면 잠시 막는다.
async function guard(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const pass = process.env.ADMIN_PASSWORD;
  const stop = (code, error) => { res.status(code).json({ error }); return false; };
  if (!pass) return stop(500, 'Vercel 환경변수에 ADMIN_PASSWORD를 넣고 다시 배포해 주세요.');
  if (!ready()) return stop(500, 'Supabase 연결 정보가 없어요. Vercel Storage에서 연결해 주세요.');
  const given = req.headers['x-admin-password'];
  if (!given) return stop(401, '비밀번호를 입력해 주세요.');

  // 접속 주소는 그대로 저장하지 않고 비밀번호를 섞은 해시로만 둔다
  const ip = String(req.headers['x-real-ip'] || 'unknown');
  const who = crypto.createHmac('sha256', pass).update(ip).digest('hex');
  const since = new Date(Date.now() - WINDOW_MIN * 60e3).toISOString();
  const r = await sb(`/rest/v1/admin_fails?select=id&who=eq.${who}&at=gte.${since}&limit=${MAX_FAILS}`);
  if (!r.ok) return stop(500, '로그인 기록을 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  if ((await r.json()).length >= MAX_FAILS) return stop(429, '여러 번 틀려서 잠시 막았어요. 15분 뒤 다시 시도해 주세요.');
  if (!crypto.timingSafeEqual(sha(given), sha(pass))) {
    await sb('/rest/v1/admin_fails', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ who }) });
    return stop(401, '비밀번호가 맞지 않아요.');
  }
  return true;
}

module.exports = { ready, sb, photoUrl, guard, BUCKET };
