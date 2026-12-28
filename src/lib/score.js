/* 検査の点。二択の「数字の違和感」は、読まずに押しても伸びないように誤答を引く */
export function pointsOf(mode, correct, answered) {
  return mode === "D" ? Math.max(0, correct - (answered - correct)) : correct;
}
