/* 出題の処理。画面を持たないので、テストから直接呼べる */
import { V_BANK } from "../data/words.js";
import { rnd } from "./random.js";
import { genD, D_TYPES } from "./discrepancy.js";
import { genC, C_FIELDS } from "./match.js";

/* ---------- 共通ユーティリティ ---------- */
export { rnd };
const pick = (arr) => arr[rnd(arr.length)];
export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* ============================================================
   検査N：数理（計算スピード）
   ============================================================ */
/* 足し算で、1 の位が正解と同じ誤答を混ぜる割合。one は 1 つだけ、all は 4 つとも同じ */
const PLUS_MIX = { one: 0.2, all: 0.1 };

/* 足し算の選択肢。1 の位だけの計算でいつも当たるのを防ぐ */
function plusChoices(ans, hard) {
  const set = new Set([ans]);
  const u = Math.random();
  if (u < PLUS_MIX.all) {
    // 10 刻みで並べる。正解の順位は等しい割合にし、0 以下は出さない
    const below = rnd(Math.min(4, Math.ceil(ans / 10)));
    for (let i = 0; i < 4; i++) set.add(ans + 10 * (i - below));
    return set;
  }
  if (u < PLUS_MIX.all + PLUS_MIX.one) set.add(ans + (rnd(2) ? 1 : -1) * 10 * (1 + rnd(2)));
  while (set.size < 4) {
    const d = ans + (rnd(2) ? 1 : -1) * (1 + rnd(hard ? 12 : 8));
    if (d > 0 && (d - ans) % 10 !== 0) set.add(d);
  }
  return set;
}

export function genN(idx, fixedOp) {
  const hard = idx >= 8;
  const op = fixedOp ?? pick(hard ? ["+", "-", "×", "÷"] : ["+", "-", "×"]);
  let a, b, ans;
  if (op === "+") {
    a = 12 + rnd(hard ? 88 : 40);
    b = 13 + rnd(hard ? 88 : 40);
    ans = a + b;
  } else if (op === "-") {
    a = 30 + rnd(hard ? 90 : 50);
    b = 11 + rnd(a - 12);
    ans = a - b;
  } else if (op === "×") {
    a = 3 + rnd(hard ? 14 : 7);
    b = 3 + rnd(hard ? 10 : 7);
    ans = a * b;
  } else {
    b = 3 + rnd(9);
    ans = 4 + rnd(12);
    a = b * ans;
  }
  const set = op === "+" ? plusChoices(ans, hard) : new Set([ans]);
  while (set.size < 4) {
    const d = ans + (rnd(2) ? 1 : -1) * (1 + rnd(hard ? 12 : 8));
    if (d > 0) set.add(d);
  }
  const choices = shuffle([...set]);
  return {
    kind: "N",
    type: `N:${op}`,
    sig: `${a} ${op} ${b} =`,
    hard,
    text: `${a} ${op} ${b} =`,
    choices: choices.map(String),
    answer: choices.indexOf(ans),
  };
}

/* ============================================================
   検査V：言語（類義語・反対語）※オリジナル問題バンク
   ============================================================ */
export { V_BANK };

export function makeVQueue() {
  return shuffle(V_BANK);
}
export function genV(queue) {
  if (queue.length === 0) queue.push(...shuffle(V_BANK));
  const [type, w, ans, ds] = queue.pop();
  const choices = shuffle([ans, ...ds]);
  return {
    kind: "V",
    type: `V:${w}`,
    sig: w,
    text:
      type === "類"
        ? `「${w}」と最も意味が近い語は？`
        : `「${w}」の反対語は？`,
    choices,
    answer: choices.indexOf(ans),
  };
}

/* ============================================================
   検査S：空間判断（図形回転一致／積み木数え）
   ============================================================ */
// キラル（鏡像非対称）なポリオミノ
export const SHAPES = [
  [[0, 0], [0, 1], [0, 2], [1, 2]], // L4
  [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3]], // N5
  [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]], // P5
  [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]], // F5
  [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]], // L5
  [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1], [1, 3]], // 6マス
  [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]], // Y5
  // ここから 6 マス（版 0.3.0）。解き直しの記録が順番で結び付くので、足すのは末尾だけ
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [2, 3]], // 階段
  [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [1, 3]], // 2×2 に尾
  [[0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2]], // かたまりに角
  [[0, 1], [1, 0], [1, 1], [2, 1], [2, 2], [2, 3]], // 十字に尾
  [[0, 1], [1, 0], [1, 1], [1, 2], [1, 3], [2, 0]], // 中の縦棒
  [[0, 0], [0, 1], [1, 1], [2, 0], [2, 1], [2, 2]], // コの字に尾
  [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2]], // 長いかぎ
];
export const norm = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([x, y]) => [x - mx, y - my])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
const rot90 = (cells) => norm(cells.map(([x, y]) => [y, -x]));
const mirror = (cells) => norm(cells.map(([x, y]) => [-x, y]));
export const rotN = (cells, n) => {
  let c = norm(cells);
  for (let i = 0; i < n; i++) c = rot90(c);
  return c;
};
export const keyOf = (cells) => norm(cells).map((c) => c.join(",")).join(";");


export function genSRotate(shape = rnd(SHAPES.length)) {
  const base = SHAPES[shape];
  const shown = rotN(base, rnd(4));
  const correct = rotN(shown, 1 + rnd(3));
  const mir = mirror(shown);
  const dset = [];
  const seen = new Set([keyOf(correct)]);
  for (const r of shuffle([0, 1, 2, 3])) {
    const cand = rotN(mir, r);
    const k = keyOf(cand);
    if (!seen.has(k)) {
      seen.add(k);
      dset.push(cand);
    }
    if (dset.length === 3) break;
  }
  while (dset.length < 3) {
    const alt = rotN(pick(SHAPES), rnd(4));
    const k = keyOf(alt);
    if (!seen.has(k)) {
      seen.add(k);
      dset.push(alt);
    }
  }
  const options = shuffle([{ cells: correct, ok: true }, ...dset.map((c) => ({ cells: c, ok: false }))]);
  return {
    kind: "S",
    sub: "rotate",
    type: `S:rotate:${shape}`,
    sig: `${keyOf(shown)}/${keyOf(correct)}`,
    text: "上の図形を回転させたものはどれ？（裏返しは不可）",
    target: shown,
    options,
    answer: options.findIndex((o) => o.ok),
    choices: options.map((_, i) => ["①", "②", "③", "④"][i]),
  };
}

export function genSBlocks() {
  // 背面ほど高い単調な高さ場 → すべての柱の頭が見える（答えが一意）
  const N = 3;
  const h = Array.from({ length: N }, () => Array(N).fill(0));
  for (let s = 2 * (N - 1); s >= 0; s--) {
    for (let x = 0; x < N; x++) {
      const y = s - x;
      if (y < 0 || y >= N) continue;
      const front = Math.max(
        x + 1 < N ? h[x + 1][y] : 0,
        y + 1 < N ? h[x][y + 1] : 0
      );
      h[x][y] = Math.min(4, front + rnd(2) + (x + y === 0 ? rnd(2) : 0));
    }
  }
  let total = 0;
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) total += h[x][y];
  if (total < 5) return genSBlocks();
  const set = new Set([total]);
  while (set.size < 4) {
    const d = total + (rnd(2) ? 1 : -1) * (1 + rnd(3));
    if (d > 0) set.add(d);
  }
  const choices = shuffle([...set]);
  return {
    kind: "S",
    sub: "blocks",
    type: "S:blocks",
    sig: JSON.stringify(h),
    text: "積み木は全部で何個？（浮いている積み木はない）",
    heights: h,
    choices: choices.map((n) => `${n}個`),
    answer: choices.indexOf(total),
  };
}

export function genS() {
  return rnd(2) ? genSRotate() : genSBlocks();
}

/* 解き直しの問題。言語は同じ語で選択肢の順を変え、図形と計算は同じ型の別の問題にする */
export function makeReview({ type, sig, hard }) {
  const [kind, name, shape] = type.split(":");
  if (kind === "V") {
    const row = V_BANK.find((r) => r[1] === name);
    return row ? genV([row]) : null;
  }
  let make;
  if (kind === "N" && ["+", "-", "×", "÷"].includes(name)) make = () => genN(hard ? 8 : 0, name);
  else if (kind === "D" && D_TYPES.includes(name)) make = () => genD(hard ? 8 : 0, name);
  else if (kind === "C" && C_FIELDS.includes(name)) make = () => genC(hard ? 8 : 0, name);
  else if (type === "S:blocks") make = genSBlocks;
  else if (kind === "S" && name === "rotate" && SHAPES[shape]) make = () => genSRotate(Number(shape));
  else return null;
  let q = make();
  while (q.sig === sig) q = make();
  return q;
}
