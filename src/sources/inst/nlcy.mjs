// 국립어린이청소년도서관 프로그램 신청 목록 (서버 렌더링 HTML, UTF-8)
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const strip = s => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const ymd = s => { const m = s && s.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null; };

export async function fetchNLCY(from, to) { // 'YYYY-MM-DD'
  const BASE = "https://www.nlcy.go.kr/NLCY/contents/C20100000000.do";
  const out = [], seen = new Set();
  for (const targetCd of ["1", "2"]) {               // 1=유아, 2=어린이 (3=청소년, 4=누구나 는 따로 판단)
    for (let page = 1; page <= 5; page++) {
      const q = new URLSearchParams({ schM: "list", targetCd, searchStartDt: from, searchEndDt: to, recordCountPerPage: "100", currentPageNo: String(page) });
      const html = await (await fetch(`${BASE}?${q}`, { headers: { "User-Agent": UA } })).text();
      await sleep(700);
      const ul = html.split('<ul class="cate_list">')[1]?.split("</ul>")[0] || "";
      for (const li of ul.split('<li class="newChangeColor">').slice(1)) {
        const idx = li.match(/fnDetail\('(\d+)'\)/)?.[1];
        if (!idx || seen.has(idx)) continue;
        seen.add(idx);
        const f = k => { const m = li.match(new RegExp("<b>" + k + "[\\s:]*</b>[\\s:]*<span>([\\s\\S]*?)</span>")); return m ? strip(m[1]) : ""; };
        const [datePart = "", timePart = ""] = f("일시").split(" / ");   // "2026. 12. 01(화) / 10:00 ~ 10:50"
        const ds = [...datePart.matchAll(/\d{4}\.\s*\d{1,2}\.\s*\d{1,2}/g)].map(m => ymd(m[0]));
        out.push({
          title: strip(li.match(/<span class="tit">([\s\S]*?)<\/span>/)?.[1] || ""),
          start_date: ds[0] || null, end_date: ds.at(-1) || null, time: timePart,
          target: f("대상"), fee: null, place: f("장소"),
          status: strip(li.match(/status_default[^"]*">([^<]+)/)?.[1] || ""),
          link: `${BASE}?schM=view&idx=${idx}`, image: null,
        });
      }
      const total = +(html.match(/전체 <b>(\d+)<\/b> 건/)?.[1] || 0);
      if (page * 100 >= total) break;
    }
  }
  return out;
}

if (import.meta.url.endsWith((process.argv[1] ?? "").replace(/\\/g, "/").split("/").pop())) {
  const r = await fetchNLCY("2026-11-30", "2027-02-28");
  console.log("총", r.length);
  console.log(JSON.stringify(r.slice(0, 3), null, 1));
  const st = {}; r.forEach(x => { st[x.target] = (st[x.target] || 0) + 1; }); console.log("대상별", st);
  const d = r.map(x => x.start_date).filter(Boolean).sort(); console.log("날짜범위", d[0], d.at(-1), "날짜없음", r.filter(x => !x.start_date).length);
  const t = {}; r.forEach(x => { const c = x.title.match(/^\[([^\]]+)\]/)?.[1] || "-"; t[c] = (t[c] || 0) + 1; }); console.log("분류", t);
}
