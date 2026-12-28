import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { V_BANK } from "../src/data/words.js";

// 版 0.2.0 の語と図形を、そのまま写したもの
const old = JSON.parse(readFileSync(new URL("./fixtures/v020.json", import.meta.url)));
const PER_TYPE = 150;

test("v0.3.0 条件1：言語の数は、似た意味と反対の意味が同じ", () => {
  const count = (t) => V_BANK.filter((r) => r[0] === t).length;
  assert.deepEqual({ 類: count("類"), 反: count("反"), 全体: V_BANK.length }, { 類: PER_TYPE, 反: PER_TYPE, 全体: PER_TYPE * 2 });
});

test("v0.3.0 条件1：形がそろい、語の重なりがない", () => {
  const bad = V_BANK.filter((r) => {
    const [type, w, ans, ds] = r;
    return !(r.length === 4 && (type === "類" || type === "反") && w && ans && !w.includes(":") &&
      ds?.length === 3 && ds.every(Boolean));
  });
  assert.deepEqual(bad, [], "形が違う");
  const words = V_BANK.map((r) => r[1]);
  assert.deepEqual(words.filter((w, i) => words.indexOf(w) !== i), [], "出題の語が重なる");
  assert.deepEqual(V_BANK.filter(([, , a, ds]) => new Set([a, ...ds]).size !== 4).map((r) => r[1]), [], "選択肢が重なる");
  assert.deepEqual(V_BANK.filter(([, w, a, ds]) => [a, ...ds].includes(w)).map((r) => r[1]), [], "出題の語が選択肢にある");
});

test("v0.3.0 条件2：版0.2.0の39問の語と正解が変わらない", () => {
  const now = new Map(V_BANK.map(([type, w, ans]) => [w, `${type}:${ans}`]));
  assert.equal(old.words.length, 39);
  const changed = old.words.filter(([type, w, ans]) => now.get(w) !== `${type}:${ans}`).map((r) => r[1]);
  assert.deepEqual(changed, []);
});
