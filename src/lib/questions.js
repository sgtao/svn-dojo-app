/* 出題の処理。画面を持たないので、テストから直接呼べる */

/* ---------- 共通ユーティリティ ---------- */
export const rnd = (n) => Math.floor(Math.random() * n);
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
  const set = new Set([ans]);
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
export const V_BANK = [
  ["類", "寄与", "貢献", ["妥協", "回避", "蓄積"]],
  ["類", "是認", "承認", ["否認", "棚上げ", "黙殺"]],
  ["類", "傍観", "座視", ["介入", "率先", "監督"]],
  ["類", "委細", "詳細", ["概略", "大要", "簡略"]],
  ["類", "恒久", "永久", ["一時", "瞬間", "暫定"]],
  ["類", "拮抗", "伯仲", ["圧倒", "独走", "追従"]],
  ["類", "廉価", "安価", ["高価", "定価", "時価"]],
  ["類", "概略", "大要", ["詳細", "精密", "仔細"]],
  ["類", "双璧", "両雄", ["孤高", "末席", "凡庸"]],
  ["類", "腐心", "苦心", ["安逸", "放念", "無心"]],
  ["類", "激励", "鼓舞", ["叱責", "抑制", "慰留"]],
  ["類", "露骨", "あからさま", ["婉曲", "暗示", "含み"]],
  ["類", "束縛", "拘束", ["解放", "放任", "自由"]],
  ["類", "手腕", "力量", ["手間", "手順", "手本"]],
  ["類", "意図", "思惑", ["偶然", "成行", "結末"]],
  ["類", "対価", "報酬", ["負債", "元金", "寄付"]],
  ["類", "携行", "携帯", ["保管", "放置", "預託"]],
  ["類", "動転", "仰天", ["平然", "冷静", "沈着"]],
  ["類", "簡潔", "簡明", ["冗長", "複雑", "丁寧"]],
  ["類", "露見", "発覚", ["隠蔽", "潜伏", "偽装"]],
  ["反", "需要", "供給", ["要求", "消費", "購買"]],
  ["反", "抽象", "具体", ["観念", "象徴", "仮想"]],
  ["反", "拡大", "縮小", ["膨張", "伸長", "増大"]],
  ["反", "楽観", "悲観", ["達観", "静観", "概観"]],
  ["反", "濃厚", "淡泊", ["濃密", "強烈", "深遠"]],
  ["反", "精密", "粗雑", ["緻密", "厳密", "細密"]],
  ["反", "過激", "穏健", ["激烈", "尖鋭", "強硬"]],
  ["反", "遠隔", "近接", ["僻地", "遠方", "間接"]],
  ["反", "収入", "支出", ["所得", "収益", "貯蓄"]],
  ["反", "直接", "間接", ["直結", "直下", "即時"]],
  ["反", "理論", "実践", ["論理", "学説", "仮説"]],
  ["反", "開放", "閉鎖", ["開拓", "開通", "公開"]],
  ["反", "分裂", "統一", ["分散", "分岐", "断絶"]],
  ["反", "起床", "就寝", ["起立", "覚醒", "早起"]],
  ["反", "生産", "消費", ["製造", "創造", "産出"]],
  ["反", "冗長", "簡潔", ["長大", "豊富", "複雑"]],
  ["反", "悲哀", "歓喜", ["哀愁", "憂慮", "悲嘆"]],
  ["反", "軽率", "慎重", ["軽快", "迅速", "大胆"]],
  ["反", "義務", "権利", ["責務", "使命", "約束"]],
  ["反", "需給", "均衡", null], // ダミー除去用に無効行は使わない
].filter((r) => r[3]);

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
  else if (type === "S:blocks") make = genSBlocks;
  else if (kind === "S" && name === "rotate" && SHAPES[shape]) make = () => genSRotate(Number(shape));
  else return null;
  let q = make();
  while (q.sig === sig) q = make();
  return q;
}
