/* ============================================================
   検査D：数字の違和感（仕事の短い文の数字が、合っているか、おかしいか）
   文はすべて自作。
   おかしい文は「主張の数」だけをずらす。主張の数の出方は、
   合っている文と同じにして、文を読まずに当てられないようにする。
   ============================================================ */
import { rnd } from "./random.js";

const pick = (a) => a[rnd(a.length)];
const range = (from, to, step) =>
  Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
const fmt = (n) => n.toLocaleString("ja-JP");
const yen = (man) => {
  const oku = Math.floor(man / 10000);
  const rest = man % 10000;
  return `${oku ? `${fmt(oku)}億` : ""}${rest ? `${fmt(rest)}万` : ""}円`;
};

/* 値の一覧を輪にして、k から d だけずらした値を主張にする。
   k が均等なら主張の値も均等になり、主張だけでは正誤が分からない */
const shift = (list, k, steps) => {
  const d = pick(steps) * (rnd(2) ? 1 : -1);
  return list[(k + d + list.length) % list.length];
};
const FAR = range(6, 9, 1); // 一覧の 6 段以上ずれ（大きな違い）
const NEAR = [1, 2, 3];
const steps = (hard) => (hard ? [...NEAR, ...NEAR, ...FAR] : FAR);

/* ---------- 割合 ---------- */
const PCTS = range(5, 95, 5);
const TOTALS = range(40, 400, 20);
const RATIO = [
  (t, p, c) => `${t}件中${p}件が期限内で、期限内の割合は${c}%`,
  (t, p, c) => `回答者${t}人のうち${p}人が賛成し、賛成率は${c}%`,
  (t, p, c) => `招待した${t}人のうち${p}人が参加し、参加率は${c}%`,
  (t, p, c) => `取引先${t}社中${p}社が更新し、更新率は${c}%`,
  (t, p, c) => `設置予定${t}台のうち${p}台が完了し、進み具合は${c}%`,
];
function ratio(wrong, hard) {
  const k = rnd(PCTS.length);
  const total = pick(TOTALS);
  const part = (total * PCTS[k]) / 100;
  const claim = wrong ? shift(PCTS, k, steps(hard)) : PCTS[k];
  return {
    text: pick(RATIO)(fmt(total), fmt(part), claim),
    note: `${fmt(part)} ÷ ${fmt(total)} は ${PCTS[k]}%`,
  };
}

/* ---------- 増減 ---------- */
const RATES = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
const BASES = range(200, 2000, 20);
const CHANGE = [
  (a, b, c, w) => `売上は${a}万円から${b}万円になり、${c}%${w}`,
  (a, b, c, w) => `月の受注は${a}件から${b}件になり、${c}%の${w}`,
  (a, b, c, w) => `来場者は${a}人から${b}人になった。前年より${c}%${w}`,
  (a, b, c, w) => `生産数は${a}個から${b}個に変わり、以前より${c}%の${w}`,
  (a, b, c, w) => `広告費を${a}万円から${b}万円にした。${c}%の${w}`,
];
function change(wrong, hard) {
  const k = rnd(RATES.length);
  const a = pick(BASES);
  const up = rnd(2) === 1;
  const b = a + ((up ? 1 : -1) * a * RATES[k]) / 100;
  const claim = wrong ? shift(RATES, k, steps(hard)) : RATES[k];
  const word = up ? "増" : "減";
  return {
    text: pick(CHANGE)(fmt(a), fmt(b), claim, word),
    note: `差は ${fmt(Math.abs(b - a))}。${fmt(a)} の ${RATES[k]}% ${word}`,
  };
}

/* ---------- 合計 ---------- */
const TOTAL_LIST = range(300, 660, 20);
const SUM = [
  (a, t) => `3部門の売上は${a[0]}万円、${a[1]}万円、${a[2]}万円で、計${t}万円`,
  (a, t) => `受注は東が${a[0]}件、西が${a[1]}件、南が${a[2]}件、合わせて${t}件`,
  (a, t) => `参加者は午前${a[0]}人、午後${a[1]}人、夜${a[2]}人の延べ${t}人`,
  (a, t) => `3工場の生産は${a[0]}個、${a[1]}個、${a[2]}個。総数は${t}個`,
];
const SHARE = [
  (a) => `全社は3部門。売上の構成比は${a[0]}%、${a[1]}%、${a[2]}%`,
  (a) => `全員が3択で回答。内訳は賛成${a[0]}%、反対${a[1]}%、未定${a[2]}%`,
];
/* total を 5 の倍数 3 つに分ける。どれも min 以上 */
function split(total, min) {
  const room = (total - min * 3) / 5;
  let x = rnd(room + 1);
  let y = rnd(room + 1);
  if (x > y) [x, y] = [y, x];
  return [x, y - x, room - y].map((v) => min + v * 5);
}
function sum(wrong, hard) {
  if (rnd(3) === 0) {
    // 構成比。合っていれば 100%。おかしいときは 100 の上下に同じだけずらす
    const off = wrong ? pick(hard ? [5, 5, 10] : [10, 15, 20]) * (rnd(2) ? 1 : -1) : 0;
    const parts = split(100 + off, 15);
    return { text: pick(SHARE)(parts), note: `足すと ${100 + off}%` };
  }
  const k = rnd(TOTAL_LIST.length);
  const parts = split(TOTAL_LIST[k], 60);
  const claim = wrong ? shift(TOTAL_LIST, k, hard ? [1, 1, 2, 7] : [5, 6, 7, 8]) : TOTAL_LIST[k];
  return {
    text: pick(SUM)(parts.map(fmt), fmt(claim)),
    note: `${parts.map(fmt).join(" + ")} = ${fmt(TOTAL_LIST[k])}`,
  };
}

/* ---------- 桁 ---------- */
const UNITS = [1, 2, 3, 4, 5];
const COUNTS = [20, 30, 50, 100, 200, 300, 500];
const SCALES = [1, 10];
const DIGIT = [
  (u, n, t) => `1人あたり月${u}万円の人件費。${n}人で年${t}`,
  (u, n, t) => `月${u}万円の利用料を${n}件分払うと、年間で${t}`,
  (u, n, t) => `単価${u}万円の案件を毎月${n}件受けると、年間の売上は${t}`,
  (u, n, t) => `1台あたり月${u}万円の費用。${n}台で1年に${t}`,
  (u, n, t) => `月${u}万円の保守契約が${n}件。年間では${t}`,
];
/* 前置き。文の長さと正誤がつながらないように、長さを変える */
const LEADS = ["", "試算：", "会議メモ：", "来期の計画では、", "担当者の試算では、", "先週の打ち合わせの資料では、"];
function digit(wrong) {
  const base = pick(UNITS);
  const n = pick(COUNTS);
  const e = rnd(SCALES.length);
  const u = base * SCALES[e];
  // おかしい文は、単価だけが 10 倍違う計算の結果を見せる。
  // 件数と主張の組み合わせは、合っている文と同じ出方になる
  const shown = base * SCALES[wrong ? 1 - e : e];
  return {
    text: pick(LEADS) + pick(DIGIT)(u, fmt(n), yen(shown * n * 12)),
    note: `月 ${yen(u * n)}。12 か月で ${yen(u * n * 12)}`,
  };
}

const MAKERS = { 割合: ratio, 増減: change, 合計: sum, 桁: digit };
export const D_TYPES = Object.keys(MAKERS);

export function genD(idx = 0, fixedType) {
  const type = fixedType ?? pick(D_TYPES);
  const hard = idx >= 8;
  const wrong = rnd(2) === 1;
  const { text, note } = MAKERS[type](wrong, hard);
  return {
    kind: "D",
    type: `D:${type}`,
    sig: text,
    hard,
    text,
    note,
    choices: ["合っている", "おかしい"],
    answer: wrong ? 1 : 0,
  };
}
