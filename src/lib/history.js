/* 日付と、日ごとの記録の集計 */
const pad = (n) => String(n).padStart(2, "0");

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

export function streakOf(history, now = new Date()) {
  let n = 0;
  const d = new Date(now);
  for (;;) {
    const rec = history[dayKey(d)];
    if (!rec || Object.keys(rec).length === 0) return n;
    n++;
    d.setDate(d.getDate() - 1);
  }
}

export function last14Of(history, now = new Date()) {
  const arr = [];
  const d = new Date(now);
  d.setDate(d.getDate() - 13);
  for (let i = 0; i < 14; i++) {
    const key = dayKey(d);
    arr.push({ key, rec: history[key] || {} });
    d.setDate(d.getDate() + 1);
  }
  return arr;
}
