/* 検査の点。二択の「数字の違和感（D）」と「理由付け（R）」は、読まずに押しても伸びないように誤答を引く */
export function pointsOf(mode, correct, answered) {
  return (mode === "D" || mode === "R") ? Math.max(0, correct - (answered - correct)) : correct;
}
