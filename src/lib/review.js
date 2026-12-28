/* 解き直しの予定。間違えた型を 3 日後に出し、正解ならその 7 日後にもう一度出す。
   reviews = { items: { 型: {type, stage, due, since, sig, hard} }, done: {day, n} } */
import { addDays } from "./history.js";

export const FIRST_WAIT = 3;
export const SECOND_WAIT = 7;
export const PER_DAY = 5;

const empty = { items: {} };

/* 検査で間違えた。型ごとに 1 件で、予定は 3 日後からやり直し */
export function recordMiss(reviews = empty, q, day) {
  const item = {
    type: q.type,
    stage: 0,
    due: addDays(day, FIRST_WAIT),
    since: reviews.items[q.type]?.since ?? day,
    sig: q.sig,
    hard: q.hard,
  };
  return { ...reviews, items: { ...reviews.items, [q.type]: item } };
}

/* 解き直しで答えた */
export function recordReview(reviews = empty, type, ok, day, sig) {
  const items = { ...reviews.items };
  const item = items[type];
  if (!item) return reviews;
  const next = { ...item, sig: sig ?? item.sig };
  if (!ok) items[type] = { ...next, stage: 0, due: addDays(day, FIRST_WAIT) };
  else if (item.stage === 0) items[type] = { ...next, stage: 1, due: addDays(day, SECOND_WAIT) };
  else delete items[type];
  const n = reviews.done?.day === day ? reviews.done.n : 0;
  return { ...reviews, items, done: { day, n: n + 1 } };
}

/* 今日出す分。古いものから、1 日の合計が 5 問まで */
export function dueToday(reviews = empty, day, usable = () => true) {
  const left = PER_DAY - (reviews.done?.day === day ? reviews.done.n : 0);
  return Object.values(reviews.items)
    .filter((i) => i.due <= day && usable(i))
    .sort((a, b) => a.due.localeCompare(b.due) || a.since.localeCompare(b.since))
    .slice(0, Math.max(0, left));
}
