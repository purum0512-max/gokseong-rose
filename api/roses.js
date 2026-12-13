// 손님이 보는 장미 목록. 공개로 둔 장미의 공개 칸만 내려 준다.
const { ready, sb, photoUrl } = require('./_lib.js');
const seed = require('./_seed.json');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET만 가능해요' });
  // 저장소를 연결하기 전에는 처음 준비한 장미를 보여 준다
  if (!ready()) return res.status(200).json({ roses: seed });
  const r = await sb('/rest/v1/roses?select=id,name,latin,kind,tone,feature,location,source_name,source_url,photo_path&visible=is.true&order=sort.asc,id.asc&limit=300');
  if (!r.ok) return res.status(500).json({ error: '장미를 불러오지 못했어요.' });
  const rows = await r.json();
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ roses: rows.map(({ photo_path, ...x }) => ({ ...x, photo: photoUrl(photo_path) })) });
};
