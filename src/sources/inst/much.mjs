// 대한민국역사박물관: 교육(M03010200000) + 행사(M03020100000). SSR HTML, GET만으로 목록·상세
import { get, strip, ymd, inWindow, isKid } from './a-common.mjs';
const H = 'https://www.much.go.kr';
const ttMap = (h) => { const o = {}; for (const m of h.matchAll(/<span class="tt">([^<]+)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/g)) o[m[1].trim()] = strip(m[2]); return o; };
const timeIn = (t) => (t.match(/\d{1,2}:\d{2}\s*[~\-–]\s*\d{1,2}:\d{2}/) || [])[0] || null;
const feeIn = (t) => (t.match(/(참가비|수강료|참여비|교육비)\s*[:：]?\s*([^\s/,]+)/) || [])[2] || (/무료/.test(t) ? '무료' : null);

export async function fetchMuch() {
  const out = [];
  // 1) 교육: searchType=0(현재교육). 어린이만: &searchCategory=EDUS00&searchCategory=EDUS01 (유아·어린이)
  for (let p = 1; p <= 5; p++) {
    const html = await get(`${H}/MUCH/contents/M03010200000.do?schM=list&paraCodeId=ALL&searchType=0&pageIndex=${p}`);
    const lis = html.split(/<li>\s*<a href="(?=\/MUCH\/contents\/M03010200000\.do\?schM=view)/).slice(1);
    for (const li of lis) {
      const href = li.slice(0, li.indexOf('"')).replace(/&amp;/g, '&');
      const f = {}; for (const m of li.matchAll(/class="lb">([^<]+)<\/span>\s*<span class="tx">([\s\S]*?)<\/span>/g)) f[m[1].trim()] = strip(m[2]);
      const [s, e] = (f['교육기간'] || '').split('~');
      const tags = [...(li.match(/class="bat">([\s\S]*?)<\/div>/) || ['', ''])[1].matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1]);
      const ev = { title: strip((li.match(/class="sb">([\s\S]*?)<\/p>/) || [])[1]), start_date: ymd(s), end_date: ymd(e) || ymd(s),
        target: f['대상'] || '', link: H + href, image: H + ((li.match(/<img src="([^"]+)"/) || [])[1] || ''), _tags: tags };
      if (!inWindow(ev)) continue;
      const d = await get(ev.link); const tt = ttMap(d); const body = strip(d);
      out.push({ ...ev, time: timeIn(body), fee: feeIn(body), place: tt['장소'] || null, _kind: '교육',
        _kid: isKid(ev.target) || tags.some((t) => /유아|어린이|가족/.test(t)) });
    }
    if (!html.includes(`PinCommon.cPage("${p + 1}")`)) break;
  }
  // 2) 행사: 최신순. 앞쪽 2페이지만 보면 예정/진행이 다 나옴(종료 행사가 이어지면 중단)
  for (let p = 1; p <= 2; p++) {
    const html = await get(`${H}/MUCH/contents/M03020100000.do?schM=list&pageIndex=${p}`);
    const lis = html.split(/<li>\s*<a href="(?=\/MUCH\/contents\/M03020100000\.do\?schM=view)/).slice(1);
    let fresh = 0;
    for (const li of lis) {
      const href = li.slice(0, li.indexOf('"')).replace(/&amp;/g, '&');
      const txs = [...li.matchAll(/<span class="tx">([\s\S]*?)<\/span>/g)].map((m) => strip(m[1]));
      const [s, e] = (txs[0] || '').split('~');
      const ev = { title: strip((li.match(/class="sb">([\s\S]*?)<\/p>/) || [])[1]), start_date: ymd(s), end_date: ymd(e) || ymd(s),
        place: txs[1] || null, link: H + href, image: H + ((li.match(/<img src="([^"]+)"/) || [])[1] || ''),
        _status: strip((li.match(/class="stat-tag">([\s\S]*?)<\/div>/) || [])[1]), _type: strip((li.match(/class="bat">([\s\S]*?)<\/div>/) || [])[1]) };
      if (!inWindow(ev)) continue; fresh++;
      const d = await get(ev.link); const tt = ttMap(d); const body = strip(d);
      out.push({ ...ev, target: tt['대상'] || '', time: timeIn(body), fee: feeIn(body), _kind: '행사',
        _kid: isKid(tt['대상'] || '') || /체험|가족|어린이|놀이/.test(ev.title) });
    }
    if (!fresh) break;
  }
  return out;
}
if (import.meta.url.endsWith((process.argv[1] ?? "").split(/[\\/]/).pop())) {
  const r = await fetchMuch(); console.log('total', r.length, 'kid', r.filter((x) => x._kid).length);
  console.log(JSON.stringify(r, null, 1));
}
