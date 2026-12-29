// v0.6.0 の合格条件 1（件数・字数）と、新しい関数の形。
// 手順 0 の時点では reason.js と summary.js がないので、不合格になるのが正しい。
import { test } from "node:test";
import assert from "node:assert/strict";
import { REASON_BANK, R_TYPES, makeRQueue, genR, genRType } from "../src/lib/reason.js";
import { SUMMARY_BANK, LIMITS, countChars, canSubmit, pickItem, applySummary } from "../src/lib/summary.js";

test("条件1（仮）：理由付けの字数と形が決まりどおり", () => {
  assert.deepEqual(R_TYPES, ["ok", "a", "b", "c", "d"]);
  for (const r of REASON_BANK) {
    assert.ok(R_TYPES.includes(r.shape), r.id);
    const total = [...(r.question + r.reply + r.reason)].length;
    assert.ok(total <= 100, `${r.id} ${total}字`);
    assert.ok(r.note && r.note.length <= 60, `${r.id} note`);
  }
  const ids = new Set(REASON_BANK.map((r) => r.id));
  assert.equal(ids.size, REASON_BANK.length, "重複");
});

test("条件1（仮）：要約の字数と形が決まりどおり", () => {
  assert.deepEqual(LIMITS, { title: 20, summary: 40 });
  for (const s of SUMMARY_BANK) {
    assert.ok([...s.text].length <= 200, s.id);
    assert.ok([...s.title].length <= 20, s.id);
    assert.ok([...s.summary].length <= 40, s.id);
    assert.equal(s.check.length, 3, s.id);
  }
});

test("理由付けの出題：型と答えが対応する", () => {
  const q = genRType("b");
  assert.equal(q.kind, "R");
  assert.equal(q.type, "R:b");
  assert.equal(q.answer, 1);
  assert.equal(genRType("ok").answer, 0);
  const queue = makeRQueue();
  assert.equal(queue.length, REASON_BANK.length);
  assert.ok(genR(queue).text);
});

test("要約：字数の数え方と送信の条件", () => {
  assert.equal(countChars("  ab\n"), 2);
  assert.equal(canSubmit("title", ""), false);
  assert.equal(canSubmit("title", "a".repeat(21)), false);
  assert.equal(canSubmit("summary", "a".repeat(40)), true);
});

test("要約：出す順は、累計の回答数を件数で割った余り", () => {
  assert.equal(pickItem({ history: {} }), SUMMARY_BANK[0]);
  const h = { history: { "2026-12-29": { Y: 1 } } };
  assert.equal(pickItem(h), SUMMARY_BANK[1 % SUMMARY_BANK.length]);
});

test("要約：保存は回答数だけを足し、渡した記録は変えない", () => {
  const data = { history: { "2026-12-29": { N: 3 } } };
  const next = applySummary(data, "2026-12-29");
  assert.equal(next.history["2026-12-29"].Y, 1);
  assert.equal(next.history["2026-12-29"].N, 3);
  assert.equal(data.history["2026-12-29"].Y, undefined);
});
