/* ============================================================
   検査C：照合（原本と写しの 4 欄を見比べて、違う 1 欄を選ぶ）
   値はすべて乱数で作る。写しの違いは、数字 1 つの違い、
   隣どうしの入れ替え、桁の抜けや増え（数量と金額だけ）。
   ============================================================ */
import { rnd } from "./random.js";

export const C_FIELDS = ["日付", "数量", "金額", "品番"];
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // I と O は 1・0 と紛れるので使わない

const digits = (n) => `${1 + rnd(9)}${Array.from({ length: n - 1 }, () => rnd(10)).join("")}`;
const comma = (d) => d.replace(/\B(?=(\d{3})+$)/g, ",");
const pad = (n) => String(n).padStart(2, "0");

/* 数字の並びを 1 か所だけ変える。作れなければ null */
function change(d, hard, keep = -1) {
  // 9 問目からは、先頭を除く中ほどを変える
  const from = hard ? 1 : 0;
  const i = from + rnd(d.length - from);
  if (rnd(2)) return d.slice(0, i) + ((Number(d[i]) + 1 + rnd(9)) % 10) + d.slice(i + 1);
  // keep の位置は、その右隣と入れ替えない
  if (i === keep || i + 1 >= d.length || d[i] === d[i + 1]) return null;
  return d.slice(0, i) + d[i + 1] + d[i] + d.slice(i + 2);
}

/* 桁の抜けと増え。長さは min〜max に収め、どの長さも同じ回数で出るようにする */
function resize(d, min, max) {
  const i = rnd(d.length);
  if (rnd(2)) return d.length > min ? d.slice(0, i) + d.slice(i + 1) : null;
  return d.length < max ? d.slice(0, i) + d[i] + d.slice(i) : null;
}

/* 長さが変わる数（数量、金額） */
const sized = (min, max, unit) => ({
  make: () => digits(min + rnd(max - min + 1)),
  alter: (d, hard) => {
    const next = !hard && rnd(4) === 0 ? resize(d, min, max) : change(d, hard);
    return next && next[0] !== "0" ? next : null;
  },
  show: (d) => comma(d) + unit,
});

const FIELDS = {
  日付: {
    // 月と日の 4 桁。2027 年の日付
    make: () => {
      const d = new Date(2027, 0, 1 + rnd(365));
      return pad(d.getMonth() + 1) + pad(d.getDate());
    },
    alter: (d, hard) => {
      // 月の 2 桁目と日の 1 桁目は入れ替えない（2 か所が変わって見える）
      const next = change(d, hard, 1);
      if (!next) return null;
      const m = Number(next.slice(0, 2));
      const day = Number(next.slice(2));
      const date = new Date(2027, m - 1, day);
      return date.getMonth() === m - 1 && date.getDate() === day ? next : null;
    },
    show: (d) => `2027/${d.slice(0, 2)}/${d.slice(2)}`,
  },
  数量: sized(3, 5, ""),
  金額: sized(4, 7, "円"),
  品番: {
    make: () => LETTERS[rnd(LETTERS.length)] + LETTERS[rnd(LETTERS.length)] + digits(4),
    alter: (v, hard) => {
      const next = change(v.slice(2), hard);
      return next && v.slice(0, 2) + next;
    },
    show: (v) => `${v.slice(0, 2)}-${v.slice(2)}`,
  },
};

export function genC(idx = 0, fixedField) {
  const hard = idx >= 8;
  const answer = fixedField ? C_FIELDS.indexOf(fixedField) : rnd(C_FIELDS.length);
  const rows = C_FIELDS.map((name, i) => {
    const f = FIELDS[name];
    for (;;) {
      const a = f.make();
      // 違う欄は、値ごと作り直して、作れる違いが出るまで繰り返す
      const b = i === answer ? f.alter(a, hard) : a;
      if (b !== null && (i !== answer || b !== a)) return [name, f.show(a), f.show(b)];
    }
  });
  return {
    kind: "C",
    type: `C:${C_FIELDS[answer]}`,
    sig: JSON.stringify(rows),
    hard,
    text: "写しで、原本と違う欄は？",
    note: `原本 ${rows[answer][1]} → 写し ${rows[answer][2]}`,
    rows,
    choices: [...C_FIELDS],
    answer,
  };
}
