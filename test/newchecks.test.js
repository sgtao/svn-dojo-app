import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadData } from "../src/storage.js";
import { recordMiss, dueToday } from "../src/lib/review.js";
import { makeReview, SHAPES } from "../src/lib/questions.js";
import { genD, D_TYPES } from "../src/lib/discrepancy.js";
import { genC, C_FIELDS } from "../src/lib/match.js";

test("条件7：新しい2検査は、解き直しで同じ型の別の問題になる", () => {
  const originals = [
    ...D_TYPES.flatMap((t) => [genD(0, t), genD(8, t)]),
    ...C_FIELDS.flatMap((f) => [genC(0, f), genC(8, f)]),
  ];
  for (const q of originals) {
    for (let i = 0; i < 200; i++) {
      const again = makeReview({ type: q.type, sig: q.sig, hard: q.hard });
      assert.equal(again.type, q.type);
      assert.equal(again.hard, q.hard);
      assert.notEqual(again.sig, q.sig);
    }
  }
  assert.equal(makeReview({ type: "D:ない型" }), null);
  assert.equal(makeReview({ type: "C:ない欄" }), null);
});

test("条件6：版0.3.0の点の記録と解き直しの予定が、そのまま使える", async () => {
  const raw = readFileSync(new URL("./fixtures/v030.json", import.meta.url), "utf8");
  const store = new Map([["svn-dojo:data", raw]]);
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  const data = await loadData();
  assert.deepEqual(data, JSON.parse(raw));
  assert.equal(store.size, 1, "読めない記録として扱われた");
  const due = dueToday(data.reviews, "2027-01-10", makeReview);
  assert.equal(due.length, 4);
  for (const item of due) assert.equal(makeReview(item).type, item.type);
  const next = recordMiss(data.reviews, genD(0, "割合"), "2027-01-10");
  assert.equal(Object.keys(next.items).length, 5);
  assert.equal(SHAPES.length, 14);
});
