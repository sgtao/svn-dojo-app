// 版 0.4.0 の出題を、乱数のシードを固定して作る。
// v040-questions.json は、v0.4.0 のコードで作った結果（ハッシュと最初の 3 問）。
// 直したあとのコードで作り直して、同じになるかをテストで確かめる。
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { genV, genSRotate, genSBlocks, genN } from "../../src/lib/questions.js";
import { genD } from "../../src/lib/discrepancy.js";
import { genC } from "../../src/lib/match.js";

// test/questions.test.js の seed と同じ式
export function seed(s) {
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 種類ごとに 1,000 問。足し算（N:+）と組み合わせ（S:join）は、版 0.5.0 で変えるので入れない
export const KINDS = {
  V: (n) => {
    const queue = [];
    return Array.from({ length: n }, () => genV(queue));
  },
  "D:mix": (n) => Array.from({ length: n }, (_, i) => genD(i % 16)),
  "C:mix": (n) => Array.from({ length: n }, (_, i) => genC(i % 16)),
  "S:rotate": (n) => Array.from({ length: n }, () => genSRotate()),
  "S:blocks": (n) => Array.from({ length: n }, () => genSBlocks()),
  "N:-": (n) => Array.from({ length: n }, (_, i) => genN(i % 16, "-")),
  "N:×": (n) => Array.from({ length: n }, (_, i) => genN(i % 16, "×")),
  "N:÷": (n) => Array.from({ length: n }, (_, i) => genN(i % 16, "÷")),
};

export const COUNT = 1000;
export const sha256 = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

export function build() {
  const out = {};
  Object.keys(KINDS).forEach((kind, k) => {
    seed(1000 + k);
    const list = KINDS[kind](COUNT);
    out[kind] = { sha256: sha256(list), first3: list.slice(0, 3) };
  });
  return out;
}

// --write を付けて直接実行したときだけ、fixture を書く。
// node --test はこのファイルも直接実行するので、指示なしでは書かない（書くと検査が空振りする）
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv.includes("--write")) {
  const { writeFileSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const path = fileURLToPath(new URL("./v040-questions.json", import.meta.url));
  writeFileSync(path, JSON.stringify({ count: COUNT, seeds: "1000 + 種類の順", kinds: build() }, null, 2) + "\n");
  console.log(`wrote ${path}`);
}
