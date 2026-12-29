import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { seams } from "../src/lib/cells.js";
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

// ---- 条件4・5：組み合わせ。判定は、問題作り（join.js）と別に書いた総当たり ----
import { genSJoin } from "../src/lib/join.js";

const norm2 = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
const turn2 = (cells) => norm2(cells.map(([x, y]) => [y, -x]));
const turnsOf = (cells) => {
  const out = [];
  let c = norm2(cells);
  for (let i = 0; i < 4; i++) {
    out.push(c);
    c = turn2(c);
  }
  return out;
};
const keyJ = (cells) => norm2(cells).map((c) => c.join(",")).join(";");

// 片 A を、回し方と置く場所をすべて試し、残りが片 B の回したもの（どれか）と同じか
function canJoin(shape, A, B) {
  const shapeSet = new Set(shape.map((c) => c.join(",")));
  const bKeys = new Set(turnsOf(B).map(keyJ));
  for (const r of turnsOf(A)) {
    for (const c of shape) {
      for (const p of r) {
        const dx = c[0] - p[0];
        const dy = c[1] - p[1];
        const placed = r.map(([x, y]) => [x + dx, y + dy]);
        if (!placed.every(([x, y]) => shapeSet.has(`${x},${y}`))) continue;
        const rest = shape.filter(([x, y]) => !placed.some(([px, py]) => px === x && py === y));
        if (rest.length === 4 && bKeys.has(keyJ(rest))) return true;
      }
    }
  }
  return false;
}

// 形の中に、片（回してよい）がそのまま入るか
function contains(shape, P) {
  const shapeSet = new Set(shape.map((c) => c.join(",")));
  for (const r of turnsOf(P)) {
    for (const c of shape) {
      for (const p of r) {
        const dx = c[0] - p[0];
        const dy = c[1] - p[1];
        if (r.every(([x, y]) => shapeSet.has(`${x + dx},${y + dy}`))) return true;
      }
    }
  }
  return false;
}

const perimeter = (shape) => {
  const s = new Set(shape.map((c) => c.join(",")));
  let n = 0;
  for (const [x, y] of shape) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!s.has(`${x + dx},${y + dy}`)) n++;
  }
  return n;
};

test("条件4：組み合わせは、作れる形がちょうど1つで、それが正解。総当たりと全問で一致する（1万問）", () => {
  seed(11);
  let notOne = 0, wrongAnswer = 0, dup = 0;
  for (let i = 0; i < 10_000; i++) {
    const q = genSJoin();
    const formable = q.options.map((o, k) => (canJoin(o.cells, q.pieces[0], q.pieces[1]) ? k : -1)).filter((k) => k >= 0);
    if (formable.length !== 1) notOne++;
    if (formable[0] !== q.answer) wrongAnswer++;
    if (new Set(q.options.map((o) => keyJ(o.cells))).size !== 4) dup++;
  }
  assert.deepEqual({ notOne, wrongAnswer, dup }, { notOne: 0, wrongAnswer: 0, dup: 0 });
});

test("条件5：組み合わせの近道は、選択肢だけでは30%以下、片1つでは40%以下（4万問）", () => {
  seed(12);
  const qs = Array.from({ length: 40_000 }, () => genSJoin());
  const half1 = qs.slice(0, 20_000);
  const half2 = qs.slice(20_000);

  // 半分で解き方を決める。出やすさ：正解になった回数の多い形。外周：長い形か短い形か、どちらが当たるか
  const hits = new Map();
  for (const q of half1) hits.set(keyJ(q.options[q.answer].cells), (hits.get(keyJ(q.options[q.answer].cells)) || 0) + 1);
  const byFreq = (q) => {
    let best = 0;
    q.options.forEach((o, k) => {
      if ((hits.get(keyJ(o.cells)) || 0) > (hits.get(keyJ(q.options[best].cells)) || 0)) best = k;
    });
    return best;
  };
  const byPerim = (sign) => (q) => {
    let best = 0;
    q.options.forEach((o, k) => {
      if (sign * (perimeter(o.cells) - perimeter(q.options[best].cells)) > 0) best = k;
    });
    return best;
  };
  const acc = (pick, set) => set.filter((q) => pick(q) === q.answer).length / set.length;
  const perimSign = acc(byPerim(1), half1) >= acc(byPerim(-1), half1) ? 1 : -1;

  const freqAcc = acc(byFreq, half2);
  const perimAcc = acc(byPerim(perimSign), half2);
  assert.ok(freqAcc <= 0.3, `出やすさで選ぶ: ${freqAcc}`);
  assert.ok(perimAcc <= 0.3, `外周で選ぶ: ${perimAcc}`);

  // 片 1 つだけを見て、その片を含む選択肢から選ぶ（含むものが複数なら等しく当たる）
  const oneAcc = (q, k) => {
    const hit = q.options.map((o, j) => (contains(o.cells, q.pieces[k]) ? j : -1)).filter((j) => j >= 0);
    return hit.includes(q.answer) ? 1 / hit.length : 0;
  };
  const pieceAcc = qs.reduce((s, q) => s + (oneAcc(q, 0) + oneAcc(q, 1)) / 2, 0) / qs.length;
  assert.ok(pieceAcc <= 0.4, `片1つで選ぶ: ${pieceAcc}`);
});

test("解き直し：組み合わせは、同じ型の別の問題になり、型の名前は S:join の 1 つ", () => {
  seed(13);
  for (let i = 0; i < 200; i++) {
    const q = genSJoin();
    const again = makeReview({ type: q.type, sig: q.sig, hard: false });
    assert.equal(again.type, "S:join");
    assert.notEqual(again.sig, q.sig);
    assert.equal(again.options.filter((o) => o.ok).length, 1);
  }
});

// ---- M4 の見直しで足した検査 ----
test("見本の生成スクリプトは、指示なしに実行しても見本を書き換えない", () => {
  const file = new URL("./fixtures/v040-questions.json", import.meta.url);
  const before = statSync(file).mtimeMs;
  execFileSync(process.execPath, [fileURLToPath(new URL("./fixtures/make-v040.mjs", import.meta.url))]);
  assert.equal(statSync(file).mtimeMs, before);
});

test("日付をまたいだ誤答は、版0.4.0と同じく、答えた日を基準に予定する", () => {
  const data = { history: {} };
  const got = applyDrill(data, {
    mode: "N", day: "2027-01-11", points: 1,
    misses: [{ q: q1, chosen: 0, day: "2027-01-10" }],
  });
  assert.equal(got.reviews.items["N:+"].due, "2027-01-13");
  assert.equal(got.reviews.items["N:+"].since, "2027-01-10");
});

test("結果の図は、2つの片の境目の辺だけを返す", () => {
  // 縦 2 マスの片を横に 2 つ並べる。境目は x=1 の縦の辺 2 本
  const parts = [[[0, 0], [0, 1]], [[1, 0], [1, 1]]];
  assert.deepEqual(seams(parts).sort(), [[1, 0, 1, 1], [1, 1, 1, 2]]);
  // 上下に接する場合は横の辺
  assert.deepEqual(seams([[[0, 0]], [[0, 1]]]), [[0, 1, 1, 1]]);
});
