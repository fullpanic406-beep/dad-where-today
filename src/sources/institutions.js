// 박물관·과학관·도서관 공식 사이트에서 어린이·가족 교육/체험 프로그램을 직접 모은다(2026-11-30 추가, 국립 기관부터).
// 기관마다 사이트 구조가 달라 inst/ 아래에 기관별 수집 코드가 있고, 여기서는 돌리고·거르고·앱 형식으로 바꾸기만 한다.
// 거르는 기준: 앞으로 90일 안, 아이(유아·초등)·가족 대상, 학급·단체 전용은 뺀다(가족이 직접 신청할 수 없어서), 서울 밖 분관(민속박물관 파주관 등)은 뺀다.
// 한 기관이 실패해도 나머지는 계속한다. 기관 전부가 실패하면 이전 데이터를 이어 쓴다(optional).
import { createHash } from 'node:crypto';

export const name = 'institutions';
export const label = '박물관·과학관·도서관 공식 사이트';
export const optional = true;

// key: 기관, gu: 구, place: 기본 장소 이름, kidsOnly: 기관 자체가 어린이 대상이라 대상 글자를 보지 않음
const INST = [
  { key: 'nmk', gu: '용산구', place: '국립중앙박물관', mod: './inst/nmk.mjs', fn: m => m.fetchNMK() },
  { key: 'gogung', gu: '종로구', place: '국립고궁박물관', mod: './inst/gogung.mjs', fn: m => m.fetchGogung() },
  { key: 'much', gu: '종로구', place: '대한민국역사박물관', mod: './inst/much.mjs', fn: m => m.fetchMuch() },
  { key: 'nfm', gu: '종로구', place: '국립민속박물관', mod: './inst/nfm.mjs', fn: (m, t) => m.nfm({ today: t }) },
  { key: 'hangeul', gu: '용산구', place: '국립한글박물관', mod: './inst/hangeul.mjs', fn: (m, t) => m.hangeul({ today: t }) },
  { key: 'warmemo', gu: '용산구', place: '전쟁기념관', mod: './inst/warmemo.mjs', fn: (m, t) => m.warmemo({ today: t }) },
  { key: 'mmca', gu: '종로구', place: '국립현대미술관 서울', mod: './inst/mmca.mjs', fn: (m, t, to) => m.fetchMMCA(t, to) },
  { key: 'csc', gu: '종로구', place: '국립어린이과학관', mod: './inst/csc.mjs', fn: (m, t, to) => m.fetchCSC(t, to), kidsOnly: true },
  { key: 'nlcy', gu: '강남구', place: '국립어린이청소년도서관', mod: './inst/nlcy.mjs', fn: (m, t, to) => m.fetchNLCY(t, to), kidsOnly: true },
];

const WARMEMO_TARGET = { ELEMENTARY_LOWER: '초등 저학년', ELEMENTARY_UPPER: '초등 고학년', MIDDLE_HIGH: '중고생', ADULT: '성인', FAMILY: '가족' };
const KID = /어린이(?!박물관)|유아(?!교육)|초등|가족|아동|키즈|[0-9]+\s*세|미취학|보호자|누구나/;
const GROUP = /학급|단체|어린이집|유치원|기관\s*신청|교사|동아리|협력단|모집|학예직/;
const JUNK = /심포지엄|콜로키움|세미나|포럼|학술|모집|협력단|연수|설명회/;
const PERSONAL =/개인|가족|보호자/;
const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const s = v => String(v ?? '').replace(/\s+/g, ' ').trim();
const timeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} 시간 초과`)), ms))]);

function targetOf(inst, r) {
  if (inst.key === 'warmemo' && Array.isArray(r.targetCodes)) return r.targetCodes.map(c => WARMEMO_TARGET[c] ?? c).join(', ');
  return s(r.target);
}

function keep(inst, r, target) {
  if (!r.title || !r.start_date) return false;
  if (r.seoul === false) return false;                                     // 서울 밖 분관
  if (JUNK.test(r.title) || /단체/.test((r.title.match(/^\[[^\]]*\]/) ?? [''])[0])) return false; // 학술 행사·모집, 제목 머리말 [유아단체] 등
  const text = `${r.title} ${target} ${r._group ?? ''}`;
  const groupOnly = r.group === true || /,\s*단체\s*$/.test(r._group ?? '') || (GROUP.test(text) && !PERSONAL.test(`${target} ${r._group ?? ''}`));
  if (groupOnly) return false;
  if (inst.kidsOnly) return true;
  if (r.family === true || r._kid === true) return true;
  if (inst.key === 'warmemo') return (r.targetCodes ?? []).some(c => /ELEMENTARY|FAMILY/.test(c));
  return KID.test(text);
}

function toEvent(inst, r, target) {
  const fee = s(r.fee);
  const free = /^무료/.test(fee) || fee === '0' ? 1 : /[1-9][\d,]*\s*원/.test(fee) ? 0 : null;
  const id = createHash('md5').update(`${r.link ?? ''}|${r.title}|${r.start_date}`).digest('hex').slice(0, 12);
  const place = s(r.place);
  const fullPlace = !place ? inst.place : place.includes(inst.place.split(' ')[0]) ? place : `${inst.place} ${place}`;
  const time = s(r.time).split(/,\s*\d{4}-\d{2}-\d{2}/)[0].replace(/^\d{4}-\d{2}-\d{2}\s*/, '').slice(0, 60);
  return {
    event: {
      id: `inst:${inst.key}:${id}`, source: name, title: s(r.title), category: 'edu', raw_category: '교육·체험(기관)',
      gu: inst.gu, place: fullPlace.slice(0, 80), start_date: r.start_date, end_date: r.end_date && r.end_date >= r.start_date ? r.end_date : r.start_date,
      time, is_free: free, fee: free === 1 ? '무료' : fee.slice(0, 100), target: target.slice(0, 80), family: 1,
      link: s(r.link), image: s(r.image), lat: null, lng: null,
    },
    desc: [target && `· 대상: ${target}`, fee && `· 요금: ${fee}`, place && `· 장소: ${fullPlace}`, r.status && `· 접수: ${s(r.status)}`, `${inst.place} 공식 사이트에서 신청해요.`]
      .filter(Boolean).join('\n').slice(0, 400),
  };
}

export async function fetchEvents(_seoulKey, today, log) {
  process.env.TODAY = today;                                               // a-common.mjs 가 읽는 기준일
  const to = addDays(today, 90);
  const out = [], counts = [], fails = [];
  for (const inst of INST) {
    try {
      const m = await import(inst.mod);
      const rows = await timeout(inst.fn(m, today, to), 180000, inst.place);
      let n = 0;
      for (const r of rows ?? []) {
        if (!r?.start_date || (r.end_date ?? r.start_date) < today || r.start_date > to) continue;
        const target = targetOf(inst, r);
        if (!keep(inst, r, target)) continue;
        out.push(toEvent(inst, r, target)); n++;
      }
      counts.push(`${inst.place} ${n}/${rows?.length ?? 0}`);
    } catch (e) {
      fails.push(`${inst.place}(${e.message})`);
    }
  }
  log(`기관 프로그램: ${counts.join(', ')}${fails.length ? ` · 실패 ${fails.join(', ')}` : ''}`);
  if (!counts.length) throw new Error(`모든 기관 수집 실패: ${fails.join(', ')}`);
  return out;
}
