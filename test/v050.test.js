import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadData } from "../src/storage.js";
import { recordMiss, dueToday } from "../src/lib/review.js";
import { applyDrill } from "../src/lib/session.js";
import { makeReview, genN } from "../src/lib/questions.js";
import { build, seed, COUNT } from "./fixtures/make-v040.mjs";

const KEY = "svn-dojo:data";
const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
let store;
beforeEach(() => {
  store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
});

// 版 0.4.0 の保存の手順を、そのまま写したもの。誤答のたびに予定を足し、最後に点を足す
function v040Save(data, { mode, day, points, misses }) {
  const d = structuredClone(data);
  for (const m of misses) d.reviews = recordMiss(d.reviews, m.q, day);
  if (!d.history[day]) d.history[day] = {};
  const prev = d.history[day][mode] || 0;
  d.history[day][mode] = Math.max(prev, points);
  return d;
}

const q1 = { type: "N:+", sig: "1 + 1 =", hard: false };
const q2 = { type: "V:単純", sig: "単純" };
const q3 = { type: "N:+", sig: "2 + 2 =", hard: false };
const day = "2027-01-10";

test("条件2：途中の保存は、版0.4.0の保存と、点と解き直しの予定が一致する", () => {
  const bases = [
    { history: {} },
    { history: { [day]: { N: 3 } } },
    { history: { [day]: { N: 12, S: 4 } }, reviews: { items: {} } },
    JSON.parse(fixture("v040.json")),
  ];
  const missSets = [[], [q1], [q1, q2], [q1, q3]];
  let cases = 0;
  for (const base of bases) {
    for (const misses of missSets) {
      for (const prev of [undefined, 2, 12]) {
        for (const points of [0, 5, 12]) {
          const data = structuredClone(base);
          if (prev !== undefined) data.history[day] = { ...data.history[day], N: prev };
          const args = { mode: "N", day, points, misses: misses.map((q) => ({ q, chosen: 0 })) };
          const want = v040Save(data, args);
          const before = structuredClone(data);
          const got = applyDrill(data, args);
          assert.deepEqual(got, want);
          assert.deepEqual(data, before, "渡した記録を書き換えた");
          cases++;
        }
      }
    }
  }
  assert.equal(cases, bases.length * 4 * 3 * 3);
});

test("条件6：シードを固定した出題は、版0.4.0の出力と一致する（種類ごと 1,000 問）", () => {
  const stored = JSON.parse(fixture("v040-questions.json"));
  const now = build();
  assert.equal(stored.count, COUNT);
  assert.deepEqual(Object.keys(now), Object.keys(stored.kinds));
  const diff = Object.keys(now).filter((k) => now[k].sha256 !== stored.kinds[k].sha256);
  assert.deepEqual(diff, [], "違う種類があります");
  for (const k of Object.keys(now)) assert.deepEqual(now[k].first3, stored.kinds[k].first3, k);
});

test("条件7：版0.4.0の記録と解き直しの予定を、版0.5.0でも読める", async () => {
  const raw = fixture("v040.json");
  store.set(KEY, raw);
  const data = await loadData();
  assert.deepEqual(data, JSON.parse(raw));
  assert.equal(store.size, 1, "読めない記録として扱われた");
  const due = dueToday(data.reviews, "2027-01-10", makeReview);
  assert.equal(due.length, 5);
  for (const item of due) assert.equal(makeReview(item).type, item.type);
});

// ---- 条件3：足し算の誤答（10 万問）。判定は、答えの値と選択肢だけから数える ----
test("条件3：足し算は、1つだけ同じ・4つとも同じの割合と、正解の順位が合う", () => {
  seed(7);
  const N = 100_000;
  const kind = { none: 0, one: 0, all: 0, other: 0 };
  const rank = [0, 0, 0, 0];
  let broken = 0;
  for (let i = 0; i < N; i++) {
    const q = genN(i % 30, "+");
    const vals = q.choices.map(Number);
    const ans = vals[q.answer];
    const [a, , b] = q.sig.split(" ");
    const valid =
      vals.length === 4 &&
      new Set(vals).size === 4 &&
      vals.every((v) => v > 0) &&
      vals.filter((v) => v === ans).length === 1 &&
      Number(a) + Number(b) === ans;
    if (!valid) broken++;
    // 正解以外で、1 の位が正解と同じ選択肢の数
    const same = vals.filter((v) => v !== ans && (v - ans) % 10 === 0).length;
    if (same === 0) kind.none++;
    else if (same === 1) kind.one++;
    else if (same === 3) {
      kind.all++;
      rank[vals.filter((v) => v < ans).length]++;
    } else kind.other++;
  }
  const share = (n) => n / N;
  assert.equal(broken, 0, "選択肢の正しさ");
  assert.ok(Math.abs(share(kind.one) - 0.2) <= 0.01, `1つだけ同じ: ${share(kind.one)}`);
  assert.ok(Math.abs(share(kind.all) - 0.1) <= 0.01, `4つとも同じ: ${share(kind.all)}`);
  assert.equal(kind.other, 0, "想定外の形");
  for (const r of rank) {
    const p = r / kind.all;
    assert.ok(Math.abs(p - 0.25) <= 0.02, `正解の順位: ${p}`);
  }
});
