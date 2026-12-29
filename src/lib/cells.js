/* 図形（マスの座標の一覧）の共通の関数。出題（questions.js・join.js）と、画面で使う */
export const norm = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([x, y]) => [x - mx, y - my])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};
export const rot90 = (cells) => norm(cells.map(([x, y]) => [y, -x]));
export const rotN = (cells, n) => {
  let c = norm(cells);
  for (let i = 0; i < n; i++) c = rot90(c);
  return c;
};
export const keyOf = (cells) => norm(cells).map((c) => c.join(",")).join(";");

/* 違う片のマスが接する辺を [x1, y1, x2, y2]（マスの単位）で返す。結果の図で境目を太く描く */
export const seams = (parts) => {
  const owner = new Map(parts.flatMap((piece, k) => piece.map(([x, y]) => [`${x},${y}`, k])));
  const out = [];
  parts.forEach((piece, k) => {
    for (const [x, y] of piece) {
      const right = owner.get(`${x + 1},${y}`);
      const below = owner.get(`${x},${y + 1}`);
      if (right !== undefined && right !== k) out.push([x + 1, y, x + 1, y + 1]);
      if (below !== undefined && below !== k) out.push([x, y + 1, x + 1, y + 1]);
    }
  });
  return out; // 右と下だけを見るので、同じ辺は 1 回しか出ない
};
