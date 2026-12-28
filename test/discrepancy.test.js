import { test } from "node:test";
import assert from "node:assert/strict";
import { genD, D_TYPES } from "../src/lib/discrepancy.js";
import { pointsOf } from "../src/lib/score.js";

/* 乱数は固定して、同じ結果を再現できるようにする */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Math.random = seeded(40);

const N = 25_000; // 型ごと。合わせて 10 万問

/* ---------- 別に書いた判定器。画面に出る文だけを読む ---------- */
const num = (s) => Number(s.replaceAll(",", ""));
const money = (s) => {
  const m = s.match(/^(?:([\d,]+)億)?(?:([\d,]+)万)?円$/);
  assert.ok(m && (m[1] || m[2]), `読めない金額：${s}`);
  return num(m[1] ?? "0") * 10000 + num(m[2] ?? "0");
};
const all = (text, re) => [...text.matchAll(re)].map((m) => num(m[1]));
const exact = (a, b) => {
  assert.equal(a % b, 0, `割り切れない：${a}/${b}`);
  return a / b;
};

function judge(type, text) {
  if (type === "割合") {
    const [a, b] = all(text, /([\d,]+)(?:件|人|個|社|台)/g);
    const [pct] = all(text, /([\d.,]+)%/g);
    const [total, part] = a >= b ? [a, b] : [b, a];
    return exact(part * 100, total) === pct;
  }
  if (type === "増減") {
    const [a, b] = all(text, /([\d,]+)(?:万円|件|人|個)/g);
    const m = text.match(/([\d.]+)%(?:の)?(増|減)/);
    assert.ok(m, `増減がない：${text}`);
    const diff = m[2] === "増" ? b - a : a - b;
    return diff > 0 && exact(diff * 100, a) === Number(m[1]);
  }
  if (type === "合計") {
    const pcts = all(text, /([\d,]+)%/g);
    if (pcts.length) return pcts.reduce((x, y) => x + y) === 100;
    const v = all(text, /([\d,]+)(?:万円|件|人|個)/g);
    assert.equal(v.length, 4, text);
    return v[0] + v[1] + v[2] === v[3];
  }
  if (type === "桁") {
    const unit = all(text, /([\d,]+)万円/g)[0];
    const [count] = all(text, /([\d,]+)(?:人|件|台|拠点)(?!あたり)/g);
    const claim = money(text.match(/((?:[\d,]+億)?(?:[\d,]+万)?円)[^円]*$/)[1]);
    return unit * count * 12 === claim;
  }
  throw new Error(type);
}

function checkAnswer(type, q) {
  assert.ok(D_TYPES.includes(type));
  assert.equal(q.kind, "D");
  assert.equal(q.type, `D:${type}`);
  assert.deepEqual(q.choices, ["合っている", "おかしい"]);
  assert.ok(q.answer === 0 || q.answer === 1);
  assert.ok(!/(?<!契)約|およそ|ほど|ポイント|以上|未満/.test(q.text), `割れる言い方：${q.text}`);
  assert.equal(judge(type, q.text) ? 0 : 1, q.answer, q.text);
}

const make = (type, i) => genD(i % 2 ? 0 : 8, type);

for (const type of D_TYPES) {
  test(`条件1：${type}の正解は1つ。文だけから計算し直して一致する`, () => {
    let wrong = 0;
    for (let i = 0; i < N; i++) {
      const q = make(type, i);
      checkAnswer(type, q);
      assert.ok(q.text.length <= 60, `長い：${q.text}`);
      assert.ok(q.note);
      wrong += q.answer;
    }
    assert.ok(Math.abs(wrong / N - 0.5) < 0.02, `おかしいの割合 ${wrong / N}`);
  });
}

test("条件1の検査は、正解を入れ替えた問題を落とす", () => {
  for (const type of D_TYPES) {
    const q = genD(0, type);
    assert.throws(() => checkAnswer(type, { ...q, answer: 1 - q.answer }));
  }
});

/* ---------- 文を読まない解き方 ---------- */
const numbers = (t) => t.match(/[\d,]+/g) ?? [];
const last = (t) => numbers(t).at(-1).replaceAll(",", "");
const features = {
  文の長さ: (t) => t.length,
  主張の数: (t) => t.match(/(?:[\d,]+億)?(?:[\d,]+万)?[\d,]*(?:円|%|件|人|個)[^\d]*$/)?.[0] ?? last(t),
  主張の末尾: (t) => last(t).replace(/0+$/, "").slice(-1),
  主張の桁数: (t) => last(t).length,
};
for (let k = 0; k < 4; k++) features[`${k + 1}番目の数`] = (t) => numbers(t)[k] ?? "";

/* 半分で「この値ならこちら」を覚え、残り半分で正答率を数える */
function solve(rows, feature) {
  const half = rows.length >> 1;
  const seen = new Map();
  for (const q of rows.slice(0, half)) {
    const k = feature(q.text);
    const c = seen.get(k) ?? [0, 0];
    c[q.answer]++;
    seen.set(k, c);
  }
  let ok = 0;
  for (const q of rows.slice(half)) {
    const c = seen.get(feature(q.text)) ?? [1, 0];
    if ((c[1] > c[0] ? 1 : 0) === q.answer) ok++;
  }
  return ok / (rows.length - half);
}

function checkNoShortcut(rows) {
  const rate = (a) => rows.filter((q) => q.answer === a).length / rows.length;
  assert.ok(Math.max(rate(0), rate(1)) <= 0.55, "いつも同じ側");
  const flip = rows.slice(1).filter((q, i) => q.answer !== rows[i].answer).length / (rows.length - 1);
  assert.ok(Math.max(flip, 1 - flip) <= 0.55, "直前の答えの逆／同じ");
  for (const [name, f] of Object.entries(features)) {
    const r = solve(rows, f);
    assert.ok(r <= 0.55, `${name}だけで ${(r * 100).toFixed(1)}%`);
  }
}

for (const type of D_TYPES) {
  for (const [label, idx] of [["前半", 0], ["9問目から", 8]]) {
    test(`条件2：${type}（${label}）は、文を読まずには55%を超えて当たらない`, () => {
      checkNoShortcut(Array.from({ length: N }, () => genD(idx, type)));
    });
  }
}

test("条件2の検査は、主張の数で分かる偏りを落とす", () => {
  const rows = Array.from({ length: 2000 }, () => {
    const answer = Math.random() < 0.5 ? 1 : 0;
    return { answer, text: `売上は${answer ? 9000 : 100}万円` };
  });
  assert.throws(() => checkNoShortcut(rows));
});

test("9問目からは、近いずれも出る", () => {
  const gap = (idx) => {
    let near = 0;
    for (let i = 0; i < 4000; i++) {
      const q = genD(idx, "割合");
      if (q.answer === 0) continue;
      const [a, b] = all(q.text, /([\d,]+)(?:件|人|個|社|台)/g);
      const truth = (Math.min(a, b) * 100) / Math.max(a, b);
      if (Math.abs(all(q.text, /([\d.,]+)%/g)[0] - truth) <= 15) near++;
    }
    return near;
  };
  assert.equal(gap(0), 0);
  assert.ok(gap(8) > 300);
});

test("条件3：点は正答−誤答（下は0）。読まずに押すと60問の平均が4点以下", () => {
  assert.equal(pointsOf("D", 7, 10), 4);
  assert.equal(pointsOf("D", 2, 10), 0);
  for (const m of ["S", "V", "N", "C"]) assert.equal(pointsOf(m, 7, 10), 7);
  for (const press of [() => 0, () => 1, () => (Math.random() < 0.5 ? 1 : 0)]) {
    let total = 0;
    for (let run = 0; run < 2000; run++) {
      let ok = 0;
      for (let i = 0; i < 60; i++) if (genD(i).answer === press()) ok++;
      total += pointsOf("D", ok, 60);
    }
    assert.ok(total / 2000 <= 4, `平均 ${total / 2000}`);
  }
});

/* ---------- 審査の指摘から足した検査 ---------- */
test("桁：件数と主張だけを見て単価を読まなくても、55%を超えて当たらない", () => {
  const rows = Array.from({ length: N }, (_, i) => genD(i % 16, "桁"));
  const count = (t) => t.match(/([\d,]+)(?:人|件|台|拠点)(?!あたり)/)[1];
  const claim = (t) => t.match(/((?:[\d,]+億)?(?:[\d,]+万)?円)[^円]*$/)[1];
  const r = solve(rows, (t) => `${count(t)}/${claim(t)}`);
  assert.ok(r <= 0.55, `件数と主張だけで ${(r * 100).toFixed(1)}%`);
});

test("中身が仕事としておかしい高い不良率や、割れる言い方を出さない", () => {
  for (let i = 0; i < 20_000; i++) {
    const q = genD(i % 16);
    assert.ok(!/不良|返品|不具合|続けば/.test(q.text), q.text);
    if (q.text.includes("内訳")) assert.ok(q.text.includes("3択"), `残りがありうる内訳：${q.text}`);
    assert.ok(!/に。比べて/.test(q.text), q.text);
  }
});
