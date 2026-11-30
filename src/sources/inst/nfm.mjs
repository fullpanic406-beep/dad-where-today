// 국립민속박물관: 교육 목록 SSR HTML(어린이 분류 H + 전체 중 가족/어린이 키워드) + 상세에서 요금/시간
import { get, strip, one, range, inWindow } from './b-common.mjs';
const BASE = 'https://www.nfm.go.kr';
const KID = /어린이|유아|초등|가족|아동|키즈|방학/;

function parseList(html) {
  return html.split('<li class="mixed_item">').slice(1).map((li) => {
    li = li.replace(/<!--[\s\S]*?-->/g, ''); // 주석 처리된 '접수대상' 줄 제거
    const id = (li.match(/fn_viewEduPlan\('(\d+)'\)/) || [])[1];
    const txt = (k) => one((li.match(new RegExp(`item_txt wrap">\\s*${k}\\s*:?\\s*([^<]*)<`)) || [])[1]);
    const [start_date, end_date] = range(txt('교육기간'));
    const img = (li.match(/<img src="([^"]+)"/) || [])[1];
    return {
      id, title: one((li.match(/item_title[^>]*>([\s\S]*?)<\/div>/) || [])[1]),
      start_date, end_date, time: null,
      target: txt('접수대상') || null, fee: null, place: txt('교육장소') || null,
      link: `${BASE}/user/eduPlan/home/85/dataView.do?eduPlanIdx=${id}`,
      image: img ? BASE + img : null,
      status: one((li.match(/item_info[^>]*>([^<]*)</) || [])[1]),
      cate: one((li.match(/info_box bg_gray">([\s\S]*?)<\/span>/) || [])[1]),
    };
  });
}

export async function nfm({ today } = {}) {
  const map = new Map();
  // 메뉴번호/분류: 1325+H=어린이, 85+''=전체. searchStatus 1=접수중 2=접수예정. rowNo 최대 48
  for (const [menu, cate] of [['1325', 'H'], ['85', '']]) {
    for (const status of ['1', '2']) {
      for (let page = 1; page <= 5; page++) {
        const html = await get(`${BASE}/user/eduPlan/home/${menu}/dataList.do?searchEduPlanCate=${cate}&searchStatus=${status}&rowNo=48&page=${page}`);
        for (const it of parseList(html)) {
          if (cate === 'H' || KID.test(it.title + it.target + it.cate)) map.set(it.id, map.get(it.id) || it);
        }
        const total = +((html.match(/blue count">(\d+)/) || [])[1] || 0);
        if (page * 48 >= total) break;
      }
    }
  }
  const list = [...map.values()].filter((it) => inWindow(it, today));
  for (const it of list) { // 상세 본문은 자유서식 → 정규식
    const t = strip(await get(it.link));
    it.fee = (t.match(/(?:교육비|참가비|수강료|재료비)\s*[:：]\s*([^\n]{1,40})/) || [])[1]?.trim() || null;
    it.time = (t.match(/(?:교육\s*시간|운영\s*시간)\s*[:：]\s*([^\n]{1,60})/) || [])[1]?.trim()
      || (t.match(/(\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2})/) || [])[1] || null;
    it.seoul = !/파주/.test(it.title + (it.place || ''));         // 파주 분관 제외용
    it.group = /단체|학급|기관/.test(it.title + (it.target || '')); // 단체 전용
  }
  return list;
}
