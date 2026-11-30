// 공통 도우미: fetch(크롬 UA) + 요청 간격 + HTML 정리 + 날짜 창
export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
export async function get(url) {
  const wait = last + 700 - Date.now(); // 초당 1.5회 이하
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return await res.text(); // 4곳 모두 UTF-8 (EUC-KR 아님)
}
export const strip = (s = '') => s
  .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|tr|dd|dt|h\d)>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&rarr;/g, '→')
  .replace(/[ \t ]+/g, ' ').replace(/\n\s*/g, '\n').trim();
export const one = (s = '') => strip(s).replace(/\s+/g, ' ').trim();
// '2026.09.15.(화)' / '2026-09-15' / '2026.9.5' -> '2026-09-15'
export function ymd(s) {
  const m = String(s || '').match(/(20\d\d)\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
}
export function range(s) {
  const all = [...String(s || '').matchAll(/(20\d\d)\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g)].map((m) => ymd(m[0]));
  return [all[0] || null, all[all.length - 1] || all[0] || null];
}
export function inWindow(it, today = new Date().toISOString().slice(0, 10), days = 90) {
  const lim = new Date(Date.parse(today) + days * 864e5).toISOString().slice(0, 10);
  const s = it.start_date || it.end_date, e = it.end_date || it.start_date;
  if (!s) return false;
  return e >= today && s <= lim;
}
