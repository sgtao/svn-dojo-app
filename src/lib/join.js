/* 検査S：組み合わせ。2 つの片（4 マス）を合わせてできる形を選ぶ */
import { rnd, shuffle } from "./random.js";
import { norm, rotN, keyOf } from "./cells.js";

// 4 マスの片。裏返しは別の片として数える
export const PIECES = [
  [[0, 0], [0, 1], [0, 2], [0, 3]], // I
  [[0, 0], [0, 1], [1, 0], [1, 1]], // O
  [[0, 0], [0, 1], [0, 2], [1, 1]], // T
  [[0, 0], [0, 1], [0, 2], [1, 2]], // L
  [[1, 0], [1, 1], [1, 2], [0, 2]], // J
  [[0, 0], [0, 1], [1, 1], [1, 2]], // S
  [[1, 0], [1, 1], [0, 1], [0, 2]], // Z
];
const SIDE = 4; // できる形は縦横 4 マス以内
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const pick = (arr) => arr[rnd(arr.length)];
const setOf = (cells) => new Set(cells.map(String));

/* 回しても同じ名前になるようにする */
export const shapeKey = (cells) => [0, 1, 2, 3].map((n) => keyOf(rotN(cells, n))).sort()[0];

function hasHole(cells) {
  const filled = setOf(cells);
  const seen = new Set(["-1,-1"]);
  const queue = [[-1, -1]];
  while (queue.length > 0) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of SIDES) {
      const next = [x + dx, y + dy];
      const k = String(next);
      if (next.some((n) => n < -1 || n > SIDE) || filled.has(k) || seen.has(k)) continue;
      seen.add(k);
      queue.push(next);
    }
  }
  return seen.size + cells.length !== (SIDE + 2) ** 2;
}

const size = (cells, axis) => {
  const v = cells.map((c) => c[axis]);
  return Math.max(...v) - Math.min(...v) + 1;
};

/* 2 片の置き方をすべて試し、できる形ごとに置き方を 1 つ残す */
function joinsOf(a, piece) {
  const filled = setOf(a);
  const out = new Map();
  for (let n = 0; n < 4; n++) {
    const turned = rotN(piece, n);
    for (let dx = -SIDE; dx <= SIDE; dx++) {
      for (let dy = -SIDE; dy <= SIDE; dy++) {
        const b = turned.map(([x, y]) => [x + dx, y + dy]);
        if (b.some((c) => filled.has(String(c)))) continue;
        if (!b.some(([x, y]) => SIDES.some(([p, q]) => filled.has(String([x + p, y + q]))))) continue;
        const all = [...a, ...b];
        if (size(all, 0) > SIDE || size(all, 1) > SIDE || hasHole(norm(all))) continue;
        const k = shapeKey(all);
        if (!out.has(k)) out.set(k, [a, b]);
      }
    }
  }
  return out;
}

const PAIRS = PIECES.flatMap((a, i) =>
  PIECES.slice(i).map((b, n) => ({ i, j: i + n, joins: joinsOf(a, b) }))
);
/* できる形の一覧（名前 → マス） */
export const JOINED = new Map(
  PAIRS.flatMap((p) => [...p.joins].map(([k, parts]) => [k, norm(parts.flat())]))
);
const KEYS = [...JOINED.keys()];

/* 2 片の位置の関係を保ったまま、まとめて回す */
function turnParts(parts, n) {
  let out = parts;
  for (let i = 0; i < n; i++) out = out.map((p) => p.map(([x, y]) => [y, -x]));
  const all = out.flat();
  const mx = Math.min(...all.map((c) => c[0]));
  const my = Math.min(...all.map((c) => c[1]));
  return out.map((p) => p.map(([x, y]) => [x - mx, y - my]));
}

export function genSJoin() {
  // 形を先に選ぶ。片の組を先に選ぶと、選択肢だけを見て当てやすくなる
  const key = pick(KEYS);
  const pair = pick(PAIRS.filter((p) => p.joins.has(key)));
  const parts = turnParts(pair.joins.get(key), rnd(4));
  const list = [{ cells: norm(parts.flat()), ok: true }];
  const used = new Set([key]);
  while (list.length < 4) {
    const k = pick(KEYS);
    if (used.has(k) || pair.joins.has(k)) continue;
    used.add(k);
    list.push({ cells: rotN(JOINED.get(k), rnd(4)), ok: false });
  }
  const options = shuffle(list);
  return {
    kind: "S",
    sub: "join",
    type: "S:join",
    sig: `${pair.i}-${pair.j}/${key}`,
    text: "2つの片を合わせてできる形はどれ？（回転は可、裏返しは不可）",
    pieces: shuffle([PIECES[pair.i], PIECES[pair.j]]).map((p) => rotN(p, rnd(4))),
    parts, // 正解の置き方。結果の画面で色分けに使う
    options,
    answer: options.findIndex((o) => o.ok),
    choices: ["①", "②", "③", "④"],
  };
}
