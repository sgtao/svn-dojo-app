import { test } from "node:test";
import assert from "node:assert/strict";
import { genN, genV, genSRotate, genSBlocks, V_BANK, SHAPES } from "../src/lib/questions.js";

const TIMES = 100_000;

// 乱数はシードを固定する（同じ結果を再現できるように）
function seed(s) {
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 正しさの判定は、アプリの関数を使わず別に書く
const key = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => `${x - mx},${y - my}`).sort().join(";");
};
const turns = (cells) => {
  const out = [];
  let c = cells;
  for (let i = 0; i < 4; i++) {
    out.push(key(c));
    c = c.map(([x, y]) => [-y, x]);
  }
  return out;
};
const flip = (cells) => cells.map(([x, y]) => [-x, y]);
const unique = (arr) => new Set(arr).size === arr.length;

test("条件1：図形の回転は、正解がちょうど1つで、元と同じ向きではない", () => {
  seed(1);
  let notOne = 0, same = 0, dup = 0, wrongAnswer = 0;
  for (let i = 0; i < TIMES; i++) {
    const q = genSRotate();
    const ok = new Set(turns(q.target));
    const hits = q.options.filter((o) => ok.has(key(o.cells))).length;
    if (hits !== 1) notOne++;
    if (!ok.has(key(q.options[q.answer].cells))) wrongAnswer++;
    if (key(q.options[q.answer].cells) === key(q.target)) same++;
    if (q.options.length !== 4 || !unique(q.options.map((o) => key(o.cells)))) dup++;
  }
  assert.deepEqual({ notOne, same, dup, wrongAnswer }, { notOne: 0, same: 0, dup: 0, wrongAnswer: 0 });
});

test("図形は、4つの向きがすべて違い、裏返しとも他の図形とも重ならない", () => {
  SHAPES.forEach((a, i) => {
    assert.ok(unique(turns(a)), `図形${i}は回すと重なる`);
    SHAPES.forEach((b, j) => {
      assert.ok(!turns(a).includes(key(flip(b))), `図形${i}は図形${j}の裏返しと重なる`);
      if (i !== j) assert.ok(!turns(a).includes(key(b)), `図形${i}と${j}が重なる`);
    });
  });
});

test("条件2：計算は、正解がちょうど1つで、選択肢が重ならない", () => {
  seed(2);
  const calc = { "+": (a, b) => a + b, "-": (a, b) => a - b, "×": (a, b) => a * b, "÷": (a, b) => a / b };
  let bad = 0;
  for (let i = 0; i < TIMES; i++) {
    const q = genN(i % 30);
    const [a, op, b] = q.text.split(" ");
    const ans = String(calc[op](Number(a), Number(b)));
    if (q.choices.filter((c) => c === ans).length !== 1 || q.choices[q.answer] !== ans || q.choices.length !== 4 || !unique(q.choices)) bad++;
  }
  assert.equal(bad, 0);
});

test("条件2：言語は、正解がちょうど1つで、選択肢が重ならない", () => {
  seed(3);
  assert.equal(V_BANK.length, 39);
  assert.ok(unique(V_BANK.map((r) => r[1])), "出題の語が重なっている");
  const bank = new Map(V_BANK.map(([, w, ans, ds]) => [w, { ans, ds }]));
  const queue = [];
  let bad = 0;
  for (let i = 0; i < TIMES; i++) {
    const q = genV(queue);
    const { ans, ds } = bank.get(q.text.match(/「(.+)」/)[1]);
    if (q.choices.filter((c) => c === ans).length !== 1 || ds.includes(ans) || q.choices[q.answer] !== ans || q.choices.length !== 4 || !unique(q.choices)) bad++;
  }
  assert.equal(bad, 0);
});

test("条件2：積み木は、正解がちょうど1つで、選択肢が重ならない", () => {
  seed(4);
  let bad = 0;
  for (let i = 0; i < TIMES; i++) {
    const q = genSBlocks();
    const ans = `${q.heights.flat().reduce((s, h) => s + h, 0)}個`;
    if (q.choices.filter((c) => c === ans).length !== 1 || q.choices[q.answer] !== ans || q.choices.length !== 4 || !unique(q.choices)) bad++;
  }
  assert.equal(bad, 0);
});
