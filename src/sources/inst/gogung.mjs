// 국립고궁박물관 교육: SSR HTML (GET 파라미터로 목록·상세 모두 열림, 로그인 불필요)
import { get, strip, ymd, inWindow, isKid } from './a-common.mjs';
const BASE = 'https://www.gogung.go.kr/gogung/pgm/cultureEventReg/edu';
// searchEduDiv: A=어린이, D=가족, H=학급단체, C=성인, E=함께나눔, ''=전체(menuNo=800212)
const DIVS = (process.env.DIVS ?? 'A,D').split(',');

export async function fetchGogung() {
  const cards = [];
  for (const div of DIVS) {
    for (let p = 1; p <= 5; p++) {
      const html = await get(`${BASE}/list.do?menuNo=800212&searchEduDiv=${div}&pageIndex=${p}`);
      const lis = html.split(/<li>\s*<a href="javascript:modify\('/).slice(1);
      for (const li of lis) {
        const seq = li.slice(0, li.indexOf("'"));
        const f = {}; for (const m of li.matchAll(/class="title">([^<]+)<\/span>\s*<span class="text[^"]*">([\s\S]*?)<\/span>/g)) f[m[1].trim()] = strip(m[2]);
        cards.push({ seq, div, title: strip((li.match(/class="subject">([\s\S]*?)<\/p>/) || [])[1]),
          category: (li.match(/class="sort edu[^"]*" aria-label="([^"]+)"/) || [])[1] || '',
          img: (li.match(/<img src="(\/cmmn\/file\/imageSrc\.do[^"]+)"/) || [])[1], ...f });
      }
      const last = +((html.match(/현재 페이지 <b>\d+<\/b>\/(\d+)/) || [])[1] || 1);
      if (p >= last) break;
    }
  }
  const out = [];
  for (const c of cards) {
    const link = `${BASE}/updtView.do?menuNo=800212&cultureSeq=${c.seq}`;
    const h = await get(link);
    const th = {}; for (const m of h.matchAll(/<th scope="row">([^<]+)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) th[m[1].trim()] = strip(m[2]);
    // 회차 표: <span class="m_tit">교육일자</span>2026-12-04
    const days = [...h.matchAll(/m_tit">교육일자<\/span>\s*(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]).sort();
    const e = { title: c.title, start_date: days[0] || null, end_date: days.at(-1) || null,
      time: th['교육시간'] || c['교육 시간'] || null, target: th['교육대상'] || c['교육 대상'] || '',
      fee: th['참가비'] || null, place: th['교육장소'] || null, link,
      image: c.img ? 'https://www.gogung.go.kr' + c.img.replace(/&amp;/g, '&') : null,
      _schedule_text: th['교육일정'] || c['교육 일정'], _category: c.category,
      _kid: ['어린이', '가족'].includes(c.category) || isKid(th['교육대상'] || '') };
    if (e.start_date && inWindow(e)) out.push(e); // 회차 표가 비면 지난 교육
  }
  return out;
}
if (import.meta.url.endsWith((process.argv[1] ?? "").split(/[\\/]/).pop())) {
  const r = await fetchGogung(); console.log('total', r.length, 'kid', r.filter((x) => x._kid).length);
  console.log(JSON.stringify(r, null, 1));
}
