/* 検査R（理由付け）。質問・回答・理由がつながっているかを選ぶ。画面を持たないので、テストから直接呼べる */
import REASON_BANK from "../data/reason.json" with { type: "json" };
import { shuffle } from "./random.js";

export { REASON_BANK };
export const R_TYPES = ["ok", "a", "b", "c", "d"];

export function makeRQueue() {
  return shuffle(REASON_BANK);
}

function toQuestion(r) {
  return {
    kind: "R",
    type: `R:${r.shape}`,
    sig: r.id,
    hard: false,
    text: r.question,
    reply: r.reply,
    reason: r.reason,
    note: r.note,
    choices: ["つながっている", "つながっていない"],
    answer: r.shape === "ok" ? 0 : 1,
  };
}

export function genR(queue) {
  if (queue.length === 0) queue.push(...shuffle(REASON_BANK));
  return toQuestion(queue.pop());
}

export function genRType(shape) {
  const rows = REASON_BANK.filter((r) => r.shape === shape);
  return toQuestion(rows[Math.floor(Math.random() * rows.length)]);
}
