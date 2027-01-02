// 要約の練習の問題データの決まり。1 件ずつ調べる関数にして、わざと壊した入力でも試す
import { test } from "node:test";
import assert from "node:assert/strict";
import { SUMMARY_BANK, LIMITS } from "../src/lib/summary.js";

const len = (s) => [...s].length;
const numbers = (s) => s.match(/\d+(?:\.\d+)?/g) ?? [];

function problems(s) {
  const out = [];
  if (len(s.text) < 100 || len(s.text) > 200) out.push(`原文 ${len(s.text)}字`);
  if (len(s.title) < 1 || len(s.title) > LIMITS.title) out.push(`タイトル ${len(s.title)}字`);
  if (len(s.summary) < 1 || len(s.summary) > LIMITS.summary) out.push(`サマリー ${len(s.summary)}字`);
  if (s.check.length !== 3) out.push("確認項目の数");
  if (!s.source?.name || !/^https:\/\//.test(s.source?.url ?? "")) out.push("出典");
  const inText = new Set(numbers(s.text));
  for (const t of [s.title, s.summary, ...s.check]) {
    for (const n of numbers(t)) if (!inText.has(n)) out.push(`原文にない数字 ${n}`);
  }
  if (s.text.includes(s.title)) out.push("原文にタイトルがそのまま入っている");
  return out;
}

test("要約の問題：30 件で、字数・出典・数字が決まりどおり", () => {
  assert.equal(SUMMARY_BANK.length, 30);
  assert.deepEqual(SUMMARY_BANK.flatMap((s) => problems(s).map((p) => `${s.id} ${p}`)), []);
});

test("要約の問題：番号・原文・タイトルに重複がない", () => {
  for (const key of ["id", "text", "title", "summary"]) {
    assert.equal(new Set(SUMMARY_BANK.map((s) => s[key])).size, SUMMARY_BANK.length, key);
  }
});

test("要約の問題の検査は、壊した入力を見つける", () => {
  const good = SUMMARY_BANK[0];
  assert.deepEqual(problems(good), []);
  const broken = [
    { text: "あ".repeat(99) }, { text: good.text + "あ".repeat(200) },
    { title: "あ".repeat(21) }, { summary: "あ".repeat(41) }, { check: ["一つ"] },
    { source: undefined }, { summary: "777人が参加" }, { text: good.text + good.title },
  ];
  for (const b of broken) assert.ok(problems({ ...good, ...b }).length > 0, JSON.stringify(b).slice(0, 40));
});
