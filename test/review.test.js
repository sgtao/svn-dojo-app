import { test } from "node:test";
import assert from "node:assert/strict";
import { recordMiss, recordReview, dueToday } from "../src/lib/review.js";
import { genN, genV, genSRotate, genSBlocks, makeReview, V_BANK, SHAPES } from "../src/lib/questions.js";

const miss = (r, type, day) => recordMiss(r, { type, sig: "x" }, day);
const due = (r, day) => dueToday(r, day).map((i) => i.type);

test("条件5：間違えた型は、3日後に出る", () => {
  const r = miss(undefined, "N:+", "2026-12-29");
  assert.deepEqual(due(r, "2026-12-31"), []);
  assert.deepEqual(due(r, "2027-01-01"), ["N:+"]);
  assert.deepEqual(due(r, "2027-01-20"), ["N:+"], "出し忘れた分は残る");
});

test("条件5：正解なら7日後にまた出て、2回正解で消える", () => {
  let r = miss(undefined, "N:+", "2026-12-01");
  r = recordReview(r, "N:+", true, "2026-12-05");
  assert.deepEqual(due(r, "2026-12-11"), []);
  assert.deepEqual(due(r, "2026-12-12"), ["N:+"]);
  r = recordReview(r, "N:+", true, "2026-12-12");
  assert.deepEqual(r.items, {});
});

test("条件5：間違えると3日後からやり直し（解き直しでも、検査でも）", () => {
  let r = miss(undefined, "N:+", "2026-12-01");
  r = recordReview(r, "N:+", true, "2026-12-04");
  r = recordReview(r, "N:+", false, "2026-12-11");
  assert.deepEqual(due(r, "2026-12-13"), []);
  assert.deepEqual(due(r, "2026-12-14"), ["N:+"]);
  r = recordReview(r, "N:+", true, "2026-12-14");
  r = miss(r, "N:+", "2026-12-15");
  assert.equal(r.items["N:+"].stage, 0);
  assert.deepEqual(due(r, "2026-12-18"), ["N:+"]);
});

test("同じ型は何度間違えても1件", () => {
  const r = miss(miss(undefined, "S:blocks", "2026-12-01"), "S:blocks", "2026-12-02");
  assert.equal(Object.keys(r.items).length, 1);
  assert.equal(r.items["S:blocks"].since, "2026-12-01");
});

test("条件5：1日5問まで。古いものから出し、残りは翌日", () => {
  const types = ["N:+", "N:-", "N:×", "N:÷", "S:blocks", "S:rotate:0", "S:rotate:1"];
  let r;
  types.forEach((t, i) => (r = miss(r, t, `2026-12-0${i + 1}`)));
  assert.deepEqual(due(r, "2026-12-20"), types.slice(0, 5));
  // 途中でやめて開き直しても、その日の合計は5問を超えない
  r = recordReview(r, "N:+", true, "2026-12-20");
  r = recordReview(r, "N:-", false, "2026-12-20");
  assert.deepEqual(due(r, "2026-12-20"), types.slice(2, 5));
  for (const t of types.slice(2, 5)) r = recordReview(r, t, true, "2026-12-20");
  assert.deepEqual(due(r, "2026-12-20"), []);
  assert.deepEqual(due(r, "2026-12-21"), types.slice(5));
});

test("解き直しは同じ型。図形と計算は別の問題にする", () => {
  const seen = new Set();
  const rounds = Math.max(3000, V_BANK.length);
  for (let i = 0; i < rounds; i++) {
    // 語と図形は、順に回して全部を通す
    const originals = [genN(i % 30), genV([V_BANK[i % V_BANK.length]]), genSRotate(i % SHAPES.length), genSBlocks()];
    for (const q of originals) {
      const again = makeReview({ type: q.type, sig: q.sig, hard: q.hard });
      assert.equal(again.type, q.type);
      seen.add(q.type);
      if (q.kind !== "V") assert.notEqual(again.sig, q.sig);
      else assert.equal(again.text, q.text);
    }
  }
  assert.equal(seen.size, 4 + V_BANK.length + SHAPES.length + 1, "出ていない型がある");
  assert.equal(makeReview({ type: "V:ない語" }), null);
});

test("出せない型がたまっても、後ろの型が出る", () => {
  let r;
  for (let i = 0; i < 5; i++) r = miss(r, `V:ない語${i}`, "2026-12-01");
  r = miss(r, "N:+", "2026-12-02");
  assert.deepEqual(dueToday(r, "2026-12-20", (i) => i.type === "N:+").map((i) => i.type), ["N:+"]);
});
