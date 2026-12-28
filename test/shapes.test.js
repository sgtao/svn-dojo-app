import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SHAPES, V_BANK, genSRotate, makeReview, keyOf } from "../src/lib/questions.js";
import { loadData } from "../src/storage.js";
import { dueToday } from "../src/lib/review.js";

// 版 0.2.0 の語と図形を、そのまま写したもの
const old = JSON.parse(readFileSync(new URL("./fixtures/v020.json", import.meta.url)));
const connected = (cells) => {
  const rest = new Set(cells.map((c) => c.join(",")));
  const todo = [cells[0]];
  rest.delete(cells[0].join(","));
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const n of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (rest.delete(n.join(","))) todo.push(n);
  }
  return rest.size === 0;
};

test("v0.3.0 条件5：図形は14種類。今の7つの並びは変わらず、足した分は5〜6マスでつながっている", () => {
  assert.equal(SHAPES.length, 14);
  assert.deepEqual(SHAPES.slice(0, 7), old.shapes);
  SHAPES.slice(7).forEach((s, i) => {
    assert.ok(s.length >= 5 && s.length <= 6, `図形${i + 7}のマスの数`);
    assert.equal(new Set(s.map((c) => c.join(","))).size, s.length, `図形${i + 7}のマスが重なる`);
    assert.ok(connected(s), `図形${i + 7}が離れている`);
  });
});

test("v0.3.0 条件6：14の図形がすべて出題される", () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(genSRotate().type);
  assert.equal(seen.size, 14);
});

test("v0.3.0 条件8：版0.2.0の点の記録と解き直しの予定が、そのまま使える", async () => {
  const items = Object.fromEntries(
    [...old.words.map((r) => `V:${r[1]}`), ...old.shapes.map((_, i) => `S:rotate:${i}`), "S:blocks", "N:+"]
      .map((type) => [type, { type, stage: 1, due: "2026-12-01", since: "2026-11-20", sig: "x" }])
  );
  const raw = JSON.stringify({ history: { "2026-12-01": { S: 3, V: 5, N: 7 } }, reviews: { items } });
  globalThis.localStorage = { getItem: () => raw, setItem: () => assert.fail("読むだけで書き換わった") };
  const data = await loadData();
  assert.deepEqual(data, JSON.parse(raw));
  assert.equal(dueToday(data.reviews, "2026-12-29", makeReview).length, 5);

  const word = new Map(old.words.map(([, w, ans]) => [w, ans]));
  for (const item of Object.values(data.reviews.items)) {
    const q = makeReview(item);
    assert.ok(q, `${item.type} が出せない`);
    const [kind, name, i] = item.type.split(":");
    if (kind === "V") assert.equal(q.choices[q.answer], word.get(name));
    if (name === "rotate") {
      const turns = new Set();
      let c = old.shapes[i];
      for (let n = 0; n < 4; n++, c = c.map(([x, y]) => [-y, x])) turns.add(keyOf(c));
      assert.ok(turns.has(keyOf(q.target)), `${item.type} が別の図形になった`);
    }
  }
  assert.ok(V_BANK.length >= old.words.length);
});
