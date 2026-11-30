// 전쟁기념관: edu.warmemo.or.kr (Spring+Thymeleaf SSR, Alpine.js) 목록 → 상세(dl + 인라인 rawTimes/targetCodes)
import { get, one, range, inWindow } from './b-common.mjs';
const BASE = 'https://edu.warmemo.or.kr';
// 성인(adult)은 제외. secondary는 중고생, 필요하면 추가
const CATS = ['elementary', 'culture-event'];
const dl = (h, k) => one((h.match(new RegExp(`<dt>\\s*${k}\\s*</dt>\\s*<dd[^>]*>([\\s\\S]*?)</dd>`)) || [])[1]);

export async function warmemo({ today, includeClosedList = true } = {}) {
  const rows = [];
  for (const cat of CATS) {
    for (let page = 1; page <= 5; page++) {
      const html = await get(`${BASE}/education/${cat}?page=${page}`);
      const blocks = html.split('<div class="list-row">').slice(1);
      for (const b of blocks) {
        const href = (b.match(/href="(\/education\/[a-z-]+\/\d+)"/) || [])[1];
        const state = one((b.match(/tag state[^"]*">([^<]*)</) || [])[1]);
        const img = (b.match(/<img src="([^"?]+)/) || [])[1];
        if (href && !rows.find((r) => r.href === href)) rows.push({ cat, href, state, img });
      }
      // 페이지 번호 링크가 다음 페이지를 가리킬 때만 계속 (현재 데이터는 모두 1페이지)
      if (!new RegExp(`[?&]page=${page + 1}\\b`).test(html)) break;
    }
  }
  const out = [];
  for (const r of rows) {
    if (!includeClosedList && /마감/.test(r.state)) continue;
    const h = await get(BASE + r.href);
    const [start_date, end_date] = range(dl(h, '(?:교육|행사)기간'));
    const times = [...h.matchAll(/educationStart:\s*"([^"]+)",\s*educationEnd:\s*"([^"]+)"/g)]
      .map((m) => `${m[1].slice(0, 10)} ${m[1].slice(11, 16)}~${m[2].slice(11, 16)}`);
    const targetCodes = [...h.matchAll(/targetCodes\.push\("([A-Z_]+)"\)/g)].map((m) => m[1]);
    const tags = [...h.matchAll(/<span class="tag (?:type|state)[^"]*">([^<]*)</g)].map((m) => m[1].trim());
    const body = one((h.match(/<div class="ck-content">([\s\S]*?)<\/div>/) || [])[1]);
    out.push({
      title: one((h.match(/<h3[^>]*class="[^"]*tit[^"]*"[^>]*>([\s\S]*?)<\/h3>/) || [])[1]) || null,
      start_date, end_date,
      time: times.slice(0, 3).join(', ') || null,
      target: targetCodes.map((c) => ({ ELEMENTARY_LOWER: '초등 저학년', ELEMENTARY_UPPER: '초등 고학년', MIDDLE_HIGH: '중고생', ADULT: '성인' }[c] || c)).join(', ')
        || (body.match(/(?:교육|참가|행사)\s*대상\s*[:：]\s*([^■※\n]{1,40})/) || [])[1]?.trim() || null,
      fee: dl(h, '참가비') || null,
      place: dl(h, '(?:교육|행사)장소') || null,
      link: BASE + r.href,
      image: r.img ? BASE + r.img : null,
      status: r.state, tags, targetCodes,
      family: tags.includes('가족') || /FAMILY/.test(h.match(/applicationForm:\s*"([A-Z]+)"/)?.[1] || ''),
      group: tags.includes('단체'),
    });
  }
  return out.filter((it) => inWindow(it, today));
}
