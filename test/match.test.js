import { test } from "node:test";
import assert from "node:assert/strict";
import { genC, C_FIELDS } from "../src/lib/match.js";

const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Math.random = seeded(41);

const N = 100_000;

/* 各欄の値がありうる形か */
const valid = {
  日付: (s) => {
    const m = s.match(/^2027\/(\d\d)\/(\d\d)$/);
    if (!m) return false;
    const d = new Date(2027, m[1] - 1, m[2]);
    return d.getMonth() === m[1] - 1 && d.getDate() === Number(m[2]);
  },
  数量: (s) => /^([1-9]\d{0,2})(,\d{3})?$/.test(s),
  金額: (s) => /^([1-9]\d{0,2})(,\d{3}){0,2}円$/.test(s),
  品番: (s) => /^[A-HJ-NP-Z]{2}-\d{4}$/.test(s),
};

function check(q) {
  assert.equal(q.kind, "C");
  assert.deepEqual(q.choices, C_FIELDS);
  assert.deepEqual(q.rows.map((r) => r[0]), C_FIELDS);
  for (const [name, a, b] of q.rows) {
    assert.ok(valid[name](a), `原本の${name}：${a}`);
    assert.ok(valid[name](b), `写しの${name}：${b}`);
  }
  const diff = q.rows.flatMap((r, i) => (r[1] === r[2] ? [] : [i]));
  assert.deepEqual(diff, [q.answer], `違う欄：${JSON.stringify(q.rows)}`);
  assert.equal(q.type, `C:${C_FIELDS[q.answer]}`);
}

const rows = [false, true].map((hard) => Array.from({ length: N }, () => genC(hard ? 8 : 0)));

test("条件4：違う欄がちょうど1つで、どの値もありうる形", () => {
  for (const q of rows.flat()) check(q);
});

test("条件4の検査は、違いが2つ・0の問題を落とす", () => {
  const q = genC(0);
  const other = (q.answer + 1) % 4;
  const two = q.rows.map((r, i) => (i === other ? [r[0], r[1], r[1] + "1"] : r));
  assert.throws(() => check({ ...q, rows: two }));
  assert.throws(() => check({ ...q, rows: q.rows.map((r) => [r[0], r[1], r[1]]) }));
});

/* 片方の紙だけを見る解き方。半分で「この欄がこの形なら違う」率を覚え、残りで当てる */
const shapes = (v) => [
  v.length,
  v.replace(/\D/g, "").at(-1),
  v.replace(/\D/g, "").replace(/^2027/, "")[0],
  /(\d)\1/.test(v),
];
function solveOneSide(list, side) {
  const half = list.length >> 1;
  const seen = [0, 1, 2, 3].map(() => shapes("0").map(() => new Map()));
  for (const q of list.slice(0, half))
    q.rows.forEach((r, i) =>
      shapes(r[side]).forEach((k, f) => {
        const c = seen[i][f].get(k) ?? [0, 0];
        c[q.answer === i ? 1 : 0]++;
        seen[i][f].set(k, c);
      })
    );
  return shapes("0").map((_, f) => {
    let ok = 0;
    for (const q of list.slice(half)) {
      const p = q.rows.map((r, i) => {
        const c = seen[i][f].get(shapes(r[side])[f]) ?? [1, 0];
        return c[1] / (c[0] + c[1]);
      });
      if (p.indexOf(Math.max(...p)) === q.answer) ok++;
    }
    return ok / (list.length - half);
  });
}

function checkNoShortcut(list) {
  for (let i = 0; i < 4; i++) {
    const r = list.filter((q) => q.answer === i).length / list.length;
    assert.ok(r <= 0.3, `いつも同じ欄 ${r}`);
  }
  for (const side of [1, 2])
    for (const r of solveOneSide(list, side))
      assert.ok(r <= 0.3, `${side === 1 ? "原本" : "写し"}だけで ${(r * 100).toFixed(1)}%`);
}

test("条件5：片方の紙だけ・同じ欄だけでは、30%を超えて当たらない", () => {
  for (const list of rows) checkNoShortcut(list);
});

test("条件5の検査は、写しの形で分かる偏りを落とす", () => {
  const bad = rows[0].slice(0, 4000).map((q) => ({
    ...q,
    rows: q.rows.map((r, i) => (i === q.answer ? [r[0], r[1], r[2] + "9999"] : r)),
  }));
  assert.throws(() => checkNoShortcut(bad));
});

test("9問目からは、桁の抜けや増えがなく、違いが中ほどにある", () => {
  for (const q of rows[1]) {
    const [, a, b] = q.rows[q.answer];
    assert.equal(a.length, b.length);
    const x = a.replace(/\D/g, "");
    const y = b.replace(/\D/g, "");
    const at = [...x].findIndex((c, i) => c !== y[i]);
    assert.ok(at > 0, `先頭が違う：${a} ${b}`);
  }
});

test("日付の違いは、月か日の片方だけ", () => {
  for (const q of rows.flat()) {
    if (q.answer !== 0) continue;
    const [, a, b] = q.rows[0];
    assert.ok(a.slice(5, 7) === b.slice(5, 7) || a.slice(8) === b.slice(8), `${a} → ${b}`);
  }
});
