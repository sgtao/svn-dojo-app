import { recordMiss } from "./review.js";

/* 60 秒を終えたときに、点と解き直しの予定をまとめて足す。渡された data は変えない。
   途中でやめたとき（記録しない）は、この関数を呼ばない。 */
export function applyDrill(data, { mode, day, points, misses }) {
  const rec = data.history[day] ?? {};
  const next = {
    ...data,
    history: { ...data.history, [day]: { ...rec, [mode]: Math.max(rec[mode] || 0, points) } },
  };
  if (misses.length > 0) {
    // 版 0.4.0 と同じく、予定は答えた日が基準（日付をまたいだとき用）
    next.reviews = misses.reduce((r, m) => recordMiss(r, m.q, m.day ?? day), data.reviews);
  }
  return next;
}
