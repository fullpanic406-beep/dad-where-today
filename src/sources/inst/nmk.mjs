// 국립중앙박물관(+어린이박물관) 교육: modu.museum.go.kr  (SSR HTML 조각, 로그인 불필요)
import { get, strip, ymd, inWindow, isKid } from './a-common.mjs';
const BASE = 'https://modu.museum.go.kr';

export async function fetchNMK() {
  const cards = [];
  for (let page = 1; page <= 5; page++) {                 // 무한스크롤 → /learn/append?page=N&size=M
    const qs = 'searchApplyStatus=ONGOING&museum=1&museum=15&sort=createdDateTime,desc';
    const html = await get(`${BASE}/learn/append?${qs}&page=${page}&size=30`);
    const items = html.split('<li>').slice(1);
    for (const li of items) {
      const id = (li.match(/goDetail\((\d+)\)/) || [])[1]; if (!id) continue;
      const dl = {}; for (const m of li.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)) dl[m[1].trim()] = strip(m[2]);
      const [s, e] = (dl['교육기간'] || '').split('~');
      cards.push({ id, title: strip((li.match(/class="title">([\s\S]*?)<\/span>/) || [])[1]),
        start_date: ymd(s), end_date: ymd(e) || ymd(s), target: dl['교육대상'] || '',
        image: (li.match(/<img src="([^"]+)"/) || [])[1] || null,
        writer: strip((li.match(/class="writer">([\s\S]*?)<\/span>/) || [])[1]) });
    }
    if (items.length < 30) break;
  }
  const out = [];
  for (const c of cards.filter(inWindow)) {
    const h = await get(`${BASE}/learn/detail/${c.id}`);
    const th = {}; for (const m of h.matchAll(/<th[^>]*>([\s\S]{1,40}?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) th[strip(m[1])] = strip(m[2]);
    const times = [...new Set([...strip(h).matchAll(/\d{2}\.\d{2}\.\d{2}\([^)]\)\s*(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})/g)].map((m) => m[1]))];
    const fee = th['참가비']; const group = th['교육그룹'] || '';
    out.push({ title: c.title, start_date: c.start_date, end_date: c.end_date, time: times.filter((t) => !/^00:00/.test(t)).join(', ') || null,
      target: th['교육대상'] || c.target, fee: fee === '0' || fee === '' ? '무료' : fee, place: th['교육장소'] || null,
      link: `${BASE}/learn/detail/${c.id}`, image: c.image,
      _group: group, _kid: /어린이|가족/.test(group) || isKid(th['교육대상'] || c.target) });
  }
  return out;
}
if (import.meta.url.endsWith((process.argv[1] ?? "").split(/[\\/]/).pop())) {
  const r = await fetchNMK(); console.log('total', r.length, 'kid', r.filter((x) => x._kid).length);
  console.log(JSON.stringify(r, null, 1));
}
