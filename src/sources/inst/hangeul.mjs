// 국립한글박물관: /education (교육) + /eduCul/event/reservList.do (문화행사) SSR HTML
import { get, strip, one, range, inWindow } from './b-common.mjs';
const BASE = 'https://www.hangeul.go.kr';
const dd = (box, k) => one((box.match(new RegExp(`<dt>\\s*${k}\\s*</dt>\\s*<dd>([\\s\\S]*?)</dd>`)) || [])[1]);

export async function hangeul({ today } = {}) {
  const out = [];
  // 교육: target 1=유아 2=초등 (3중고 4성인 5외국인 10장애인), showGubun 1=접수중 2=접수예정
  for (const target of ['1', '2']) for (const g of ['0']) { // 0=전체(접수마감 포함; 날짜창으로 거름)
    for (let page = 1; page <= 5; page++) {
      const html = await get(`${BASE}/education?page=${page}&target=${target}&showGubun=${g}&curr_menu_cd=0103010000&searchKeyword=`);
      const lis = html.split(/<li>\s*<div class="status-box/).slice(1);
      for (const li of lis) {
        const no = (li.match(/data-program-no="(\d+)"/) || [])[1];
        const [start_date, end_date] = range(dd(li, '교육 기간'));
        out.push({
          kind: 'edu', id: no, title: one((li.match(/<h3>([\s\S]*?)<\/h3>/) || [])[1]),
          labels: [...li.matchAll(/class="label">([^<]*)</g)].map((m) => m[1].trim()),
          start_date, end_date, time: null, target: dd(li, '교육 대상') || null, fee: null, place: null,
          link: `${BASE}/education/view?curr_menu_cd=0103010000&programNo=${no}&target=${target}&showGubun=0&page=1`, image: null,
        });
      }
      if (!/class="page-link direction next go-page"/.test(html) || lis.length < 10) break;
    }
  }
  // 문화행사: eventType=1, showGubun 1/2
  for (const g of ['0']) {
    const html = await get(`${BASE}/eduCul/event/reservList.do?page=1&eventType=1&showGubun=${g}&curr_menu_cd=0103030100&searchKeyword=`);
    for (const li of html.split('class="go-view-page" data-event-no=').slice(1)) {
      const no = (li.match(/^"(\d+)"/) || [])[1];
      const [start_date, end_date] = range(dd(li, '행사 기간'));
      const img = (li.match(/<img src="([^"]+)"/) || [])[1];
      out.push({
        kind: 'event', id: no, title: one((li.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1]),
        labels: [...li.matchAll(/class="label">([^<]*)</g)].map((m) => m[1].trim()),
        start_date, end_date, time: null, target: dd(li, '행사 대상') || null, fee: null, place: null,
        link: `${BASE}/eduCul/event/onlineReservDetail.do?curr_menu_cd=0103030100&eventNo=${no}&eventType=1&showGubun=0&page=1`,
        image: img ? BASE + img : null,
      });
    }
  }
  const seen = new Set();
  const list = out.filter((it) => !seen.has(it.kind + it.id) && seen.add(it.kind + it.id) && inWindow(it, today));
  for (const it of list) { // 상세: <th>참가비</th><td>, <dt>교육 장소</dt><dd>, 회차표의 시각
    const html = await get(it.link);
    const th = (k) => one((html.match(new RegExp(`<th[^>]*>\\s*${k}\\s*</th>\\s*<td[^>]*>([\\s\\S]*?)</td>`)) || [])[1]);
    it.fee = th('참가비') || null;
    it.place = dd(html, '(?:교육|행사) 장소') || th('(?:교육|행사) 장소') || null;
    const times = [...strip(html).matchAll(/20\d\d\.\d\d\.\d\d\.\([^)]\)\s*(\d\d:\d\d\s*~\s*\d\d:\d\d)/g)].map((m) => m[1].replace(/\s/g, ''));
    it.time = [...new Set(times)].slice(0, 3).join(', ') || null;
    if (!it.image) { const m = html.match(/<img[^>]+src="(\/static-files\/[^"]+)"/); if (m) it.image = BASE + m[1]; }
    it.group = it.labels.includes('단체');
  }
  return list;
}
