/* 要約の練習。例文を読んで、タイトルかサマリーを書く。点と時間はない。記録に残すのは回答数だけ */
import SUMMARY_BANK from "../data/summary.json" with { type: "json" };

export { SUMMARY_BANK };
export const LIMITS = { title: 20, summary: 40 };

/* 改行と前後の空白は数えない。文字は code point で数える */
export function countChars(s) {
  return [...s.replace(/\r?\n/g, "").trim()].length;
}

export function canSubmit(kind, s) {
  const n = countChars(s);
  return n >= 1 && n <= LIMITS[kind];
}

export function totalAnswered(history) {
  let n = 0;
  for (const rec of Object.values(history)) n += rec?.Y || 0;
  return n;
}

export function pickItem(history) {
  return SUMMARY_BANK[totalAnswered(history) % SUMMARY_BANK.length];
}

/* 「終える」を押したときだけ呼ぶ。渡された data は変えない */
export function applySummary(data, day) {
  const rec = data.history[day] ?? {};
  return {
    ...data,
    history: { ...data.history, [day]: { ...rec, Y: (rec.Y || 0) + 1 } },
  };
}
