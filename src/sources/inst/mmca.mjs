// 국립현대미술관 서울관 어린이·가족 교육 (JSON AJAX, UTF-8)
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const H = "https://www.mmca.go.kr";
const getJSON = async url => { const r = await fetch(url, { headers: { "User-Agent": UA, "X-Requested-With": "XMLHttpRequest" } }); await sleep(700); return r.json(); };
const norm = s => (s || "").trim().replace(/\./g, "-");

export async function fetchMMCA(from, to, { maxPages = 3 } = {}) {
  // 1) 참여신청(예약중) 목록: 운영시간 eduTm 이 들어있음 → 보조 맵
  const timeMap = {};
  for (let p = 1; p <= 3; p++) {
    const d = await getJSON(`${H}/educations/ajaxEduParticipation.do?pageIndex=${p}&searchEduPlaCd=130&searchSttCd=1&searchEduTicket=1&eduTp=06`);
    (d.eduList || []).forEach(e => { timeMap[e.eduId] = e.eduTm || ""; });
    if (p >= (d.paginationInfo?.totalPageCount || 1)) break;
  }
  // 2) 어린이 교육 목록: eduBigCd=01(어린이), searchPlaCd=130(서울). 최신 시작일 순, 8건/페이지
  const out = [];
  for (let p = 1; p <= maxPages; p++) {
    const d = await getJSON(`${H}/educations/ajaxEduChildList.do?pageIndex=${p}&eduBigCd=01&searchPlaCd=130`);
    const list = d.eduList || [];
    for (const e of list) {
      if (e.eduPlaCd !== "130") continue;
      const s = norm(e.eduStDt), en = norm(e.eduEdDt) || s;
      if (en < from || s > to) continue;                 // 기간 겹침 필터
      out.push({
        title: e.eduTitle, start_date: s, end_date: en,
        time: timeMap[e.eduId] || "",                    // 없으면 상세 '교육시간' 칸에서
        target: e.eduTarget || "", fee: /^\s*0\s*$/.test(e.eduPrice || "") ? "무료" : (e.eduPrice || "").trim(),
        place: "국립현대미술관 서울 " + (e.eduPlaDtl || ""),
        link: `${H}/educations/educationsDetail.do?eduId=${e.eduId}`,
        image: e.eduThumbImg ? H + e.eduThumbImg : null,
      });
    }
    // 목록이 시작일 내림차순이므로, 페이지 마지막 항목 종료일이 from 보다 이전이면 중단
    const last = list.at(-1); if (!last || norm(last.eduEdDt) < from) break;
  }
  return out;
}

// 상세 페이지에서 교육시간만 보강 (GET 가능)
export async function fetchMMCATime(link) {
  const html = await (await fetch(link, { headers: { "User-Agent": UA } })).text();
  return html.match(/<strong>교육시간<\/strong>\s*([^<]+)/)?.[1].trim() || "";
}

if ((process.argv[1] ?? "").endsWith("mmca.mjs")) {
  const [from, to] = [process.argv[2] || "2026-11-30", process.argv[3] || "2027-02-28"];
  const r = await fetchMMCA(from, to);
  console.log(from, "~", to, "총", r.length);
  for (const x of r.slice(0, 3)) { if (!x.time) x.time = await fetchMMCATime(x.link); }
  console.log(JSON.stringify(r.slice(0, 3), null, 1));
}
