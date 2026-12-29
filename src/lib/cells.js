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
