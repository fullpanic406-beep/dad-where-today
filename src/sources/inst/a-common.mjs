export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9' } });
  if (!res.ok) throw new Error(res.status + ' ' + url);
  await sleep(700); // 초당 1~2회 이하
  return res.text(); // 세 곳 모두 UTF-8
}
export const strip = (s = '') =>
  s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
   .replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export const ymd = (s) => { const m = s && s.match(/(\d{2,4})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})/); if (!m) return null;
  const y = m[1].length === 2 ? '20' + m[1] : m[1]; return `${y}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; };
const d = new Date(); export const TODAY = process.env.TODAY || d.toISOString().slice(0, 10);
export const LIMIT = new Date(Date.parse(TODAY) + 90 * 864e5).toISOString().slice(0, 10);
export const inWindow = (e) => (!e.end_date || e.end_date >= TODAY) && (!e.start_date || e.start_date <= LIMIT);
export const isKid = (t = '') => /어린이(?!박물관)|유아(?!교육)|초등|가족|아동|키즈|[0-9]+\s*세|미취학|보호자/.test(t);
