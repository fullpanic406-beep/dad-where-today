// 국립어린이과학관 (SPA, 백엔드 REST JSON). 교육 프로그램=menu 21, 행사=menu 28
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const API = "https://www.sciencecenter.go.kr/csc-api/api/v1";
const MENUS = { 21: "/science-edu/program", 28: "/cultural-event/event" };
const getJSON = async url => { const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } }); await sleep(700); return (await r.json()).data; };
const strip = s => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const pad = n => String(n).padStart(2, "0");

// 본문에서 "항목 : 값" 뽑기 (항목명 후보 여러 개)
const pick = (txt, keys) => { for (const k of keys) { const m = txt.match(new RegExp("(?:" + k + ")\\s*[:：]\\s*([^·◇※★*\\[]{1,60})")); if (m) return m[1].replace(/\s(프로그램 시간표|신청해 주신|신청하기).*$/, "").trim(); } return ""; };

// 날짜 추출: "2026.12.5.(토)", "12월 11일", "12.5.(토)" 등 → YYYY-MM-DD 목록
function datesIn(s, baseYear) {
  const out = [];
  for (const m of s.matchAll(/(?:(20\d{2})\s*[.년]\s*)?(\d{1,2})\s*[.월]\s*(\d{1,2})\s*일?/g)) {
    const y = +(m[1] || baseYear), mo = +m[2], d = +m[3];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) out.push(`${y}-${pad(mo)}-${pad(d)}`);
  }
  return out;
}

export async function fetchCSC(from, to, { sinceDays = 60 } = {}) {
  const since = new Date(Date.parse(from) - sinceDays * 864e5).toISOString().slice(0, 10);
  const out = [];
  for (const menu of [21, 28]) {
    for (let page = 1; page <= 3; page++) {
      const d = await getJSON(`${API}/cards/${menu}?page=${page}&size=9&searchType=ALL`);
      const rows = d?.content || [];
      for (const c of rows.filter(c => c.postedAt >= since)) {
        const det = await getJSON(`${API}/cards/${menu}/${c.id}`);
        const txt = strip(det?.content || "");
        const y = +c.postedAt.slice(0, 4);
        const when = pick(txt, ["일\\s*시", "운영\\s*일정", "운영\\s*기간", "교육\\s*기간", "일\\s*정"]);
        let ds = datesIn(when, y);
        if (!ds.length) {                           // 표 형태("회차 12월 11일 12월 18일")나 제목의 "12월"로 대체
          const mon = (c.title.match(/(\d{1,2})\s*월/) || [])[1];
          ds = datesIn(txt.replace(/(신청|접수|예약|오픈|취소)[^◇※·★]{0,60}/g, " "), y).filter(x => !mon || +x.slice(5, 7) === +mon);
          if (!ds.length && mon) { const yy = +mon < +c.postedAt.slice(5, 7) ? y + 1 : y; ds = [`${yy}-${pad(mon)}-01`, `${yy}-${pad(mon)}-${new Date(yy, +mon, 0).getDate()}`]; }
        }
        ds = ds.map(x => (x < c.postedAt.slice(0, 7) ? (+x.slice(0, 4) + 1) + x.slice(4) : x)).sort(); // 연말→다음해 보정
        const start = ds[0] || null, end = ds.at(-1) || null;
        if (start && (end < from || start > to)) continue;
        out.push({
          title: c.title.trim(), start_date: start, end_date: end,
          time: (when.match(/\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}/) || txt.match(/\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}/) || [""])[0],
          target: pick(txt, ["참여\\s*대상", "참가\\s*대상", "대\\s*상"]),
          fee: pick(txt, ["참가비", "참여비", "교육비"]),
          place: pick(txt, ["장\\s*소", "교육\\s*장소"]) || "국립어린이과학관",
          link: `https://www.sciencecenter.go.kr/csc${MENUS[menu]}/d/${c.id}`,
          image: c.path ? `${API}/files/image${c.path}` : null,
          posted_at: c.postedAt,
        });
      }
      if (!rows.length || rows.at(-1).postedAt < since) break;
    }
  }
  return out;
}

if ((process.argv[1] ?? "").endsWith("csc.mjs")) {
  const r = await fetchCSC("2026-11-30", "2027-02-28");
  console.log("총", r.length);
  console.log(JSON.stringify(r, null, 1));
}
