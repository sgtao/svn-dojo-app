import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { loadData, saveData } from "../src/storage.js";
import { dayKey, streakOf, last14Of } from "../src/lib/history.js";
import { recordMiss } from "../src/lib/review.js";

const KEY = "svn-dojo:data";
let store;
beforeEach(() => {
  store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
});
const backups = () => [...store.keys()].filter((k) => k.startsWith(KEY + ":broken-"));

// 版 0.1.0 の App.jsx にあった数え方を、そのまま写したもの
const pad = (x) => String(x).padStart(2, "0");
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function old(history, now) {
  let streak = 0;
  const d = new Date(now);
  for (;;) {
    const rec = history[fmt(d)];
    if (rec && Object.keys(rec).length > 0) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else break;
  }
  const last14 = [];
  const e = new Date(now);
  e.setDate(e.getDate() - 13);
  for (let i = 0; i < 14; i++) {
    last14.push({ key: fmt(e), rec: history[fmt(e)] || {} });
    e.setDate(e.getDate() + 1);
  }
  return { streak, last14 };
}

test("条件6：版0.1.0の記録を開いて、14日分の点と連続日数が変わらない", async () => {
  // 月と年をまたぐ日付で確かめる
  const now = new Date(2027, 0, 4, 12);
  const history = {};
  [0, 1, 2, 3, 4, 5, 6, 8, 11, 13, 14, 30].forEach((n, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    history[fmt(d)] = i % 3 === 0 ? { S: i } : { S: i, V: 20 - i, N: 0 };
  });
  const raw = JSON.stringify({ history });
  store.set(KEY, raw);

  const data = await loadData();
  assert.equal(store.get(KEY), raw, "開いただけで書き換わった");
  const want = old(JSON.parse(raw).history, now);
  assert.equal(want.streak, 7);
  assert.equal(streakOf(data.history, now), want.streak);
  assert.deepEqual(last14Of(data.history, now), want.last14);

  data.reviews = recordMiss(data.reviews, { type: "N:+", sig: "1 + 1 =" }, dayKey(now));
  await saveData(data);
  assert.deepEqual((await loadData()).history, JSON.parse(raw).history);
  assert.equal(backups().length, 0);
});

for (const [name, raw] of [
  ["JSONでない", '{"history":'],
  ["null", "null"],
  ["historyがない", '{"x":1}'],
  ["historyが配列", '{"history":[]}'],
]) {
  test(`壊れた記録（${name}）は、別の名前で残してから始める`, async () => {
    store.set(KEY, raw);
    const data = await loadData();
    assert.deepEqual(data, { history: {} });
    await saveData(data);
    await loadData();
    assert.equal(backups().length, 1);
    assert.equal(store.get(backups()[0]), raw);
  });
}

test("解き直しの部分だけ壊れていたら、原文を残し、点の記録は使い続ける", async () => {
  const raw = JSON.stringify({ history: { "2026-12-01": { S: 3 } }, reviews: { items: 5 } });
  store.set(KEY, raw);
  const data = await loadData();
  assert.deepEqual(data.history, { "2026-12-01": { S: 3 } });
  assert.equal(data.reviews, undefined);
  assert.equal(store.get(backups()[0]), raw);
});

test("残せなかったときは、壊れた記録を上書きしない", async () => {
  store.set(KEY, "こわれた");
  globalThis.localStorage.setItem = (k, v) => {
    if (k !== KEY) throw new Error("いっぱい");
    store.set(k, v);
  };
  await saveData(await loadData());
  assert.equal(store.get(KEY), "こわれた");
});

test("日ごとの記録の中身が壊れていたら、原文を残し、読める日だけ使う", async () => {
  const raw = JSON.stringify({ history: { "2026-12-01": { S: 3 }, "2026-12-02": "x" } });
  store.set(KEY, raw);
  assert.deepEqual((await loadData()).history, { "2026-12-01": { S: 3 } });
  assert.equal(store.get(backups()[0]), raw);
});
