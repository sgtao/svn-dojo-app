import { useState, useEffect, useRef, useCallback } from "react";
import { loadData, saveData } from "./storage.js";
import { genN, genV, genS, makeVQueue, makeReview, norm } from "./lib/questions.js";
import { dayKey, streakOf, last14Of } from "./lib/history.js";
import { recordReview, dueToday } from "./lib/review.js";
import { genD } from "./lib/discrepancy.js";
import { genC } from "./lib/match.js";
import { pointsOf } from "./lib/score.js";
import { applyDrill } from "./lib/session.js";
import { seams } from "./lib/cells.js";
import { genR, makeRQueue } from "./lib/reason.js";
import { pickItem, applySummary } from "./lib/summary.js";
import Summary from "./Summary.jsx";

/* ============================================================
   SVN 適性ドリル道場
   検査S（空間判断）・V（言語）・N（数理）・D（数字の違和感）・C（照合）を
   毎日60秒ずつ鍛える
   デザイン: 答案用紙×赤ペン採点
   tokens: paper #FAFAF9 / rule #DCE3EE / ink #1C2B45 /
           sub #5A6B85 / 朱 #C73E2E
   ============================================================ */

const INK = "#1C2B45";
const SUB = "#5A6B85";
const RED = "#C73E2E";
const PAPER = "#FAFAF9";
const RULE = "#DCE3EE";
const DRILL_SEC = 60;
/* 画面が切り替わった直後のタップは、前の画面に向けたものとして無視する */
const GUARD_MS = 350;

/* ---------- 永続ストレージ ----------
   実装は src/storage.js（localStorage）を参照。
   バックエンド化する場合も storage.js だけ差し替えればよい。 */

function PolySVG({ cells, size = 88, stroke = INK, fill = "#EDF1F7" }) {
  const c = norm(cells);
  const maxX = Math.max(...c.map((p) => p[0])) + 1;
  const maxY = Math.max(...c.map((p) => p[1])) + 1;
  const span = Math.max(maxX, maxY, 4);
  const cell = Math.floor((size - 8) / span);
  const ox = (size - maxX * cell) / 2;
  const oy = (size - maxY * cell) / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {c.map(([x, y], i) => (
        <rect
          key={i}
          x={ox + x * cell}
          y={oy + y * cell}
          width={cell}
          height={cell}
          fill={fill}
          stroke={stroke}
          strokeWidth="1.6"
        />
      ))}
    </svg>
  );
}

function BlocksSVG({ heights, size = 190 }) {
  const w = 17, hh = 8.5, d = 15;
  const X0 = size / 2, Y0 = 30;
  const cubes = [];
  const N = heights.length;
  for (let s = 0; s <= 2 * (N - 1); s++) {
    for (let x = 0; x < N; x++) {
      const y = s - x;
      if (y < 0 || y >= N) continue;
      for (let z = 0; z < heights[x][y]; z++) cubes.push([x, y, z]);
    }
  }
  return (
    <svg width={size} height={size * 0.85} viewBox={`0 0 ${size} ${size * 0.85}`} aria-hidden="true">
      {cubes.map(([x, y, z], i) => {
        const px = X0 + (x - y) * w;
        const py = Y0 + (x + y) * hh + (3 - z) * d;
        const top = `${px},${py} ${px + w},${py + hh} ${px},${py + 2 * hh} ${px - w},${py + hh}`;
        const left = `${px - w},${py + hh} ${px},${py + 2 * hh} ${px},${py + 2 * hh + d} ${px - w},${py + hh + d}`;
        const right = `${px + w},${py + hh} ${px},${py + 2 * hh} ${px},${py + 2 * hh + d} ${px + w},${py + hh + d}`;
        return (
          <g key={i} stroke={INK} strokeWidth="1" strokeLinejoin="round">
            <polygon points={top} fill="#F3F6FA" />
            <polygon points={left} fill="#C9D4E4" />
            <polygon points={right} fill="#9FB0C8" />
          </g>
        );
      })}
    </svg>
  );
}


/* 検査S（組み合わせ）：2 つの片を色と文字（A・B）、太い境目の線で分けて出す。色だけに頼らない */
function PartsSVG({ parts, size = 130 }) {
  const all = parts.flat();
  const maxX = Math.max(...all.map((p) => p[0])) + 1;
  const maxY = Math.max(...all.map((p) => p[1])) + 1;
  const span = Math.max(maxX, maxY, 4);
  const cell = Math.floor((size - 8) / span);
  const ox = (size - maxX * cell) / 2;
  const oy = (size - maxY * cell) / 2;
  const fills = ["#DCE8F7", "#F7DDD8"];
  const names = ["A", "B"];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="2つの片の置き方">
      {parts.map((piece, k) =>
        piece.map(([x, y], i) => (
          <g key={`${k}-${i}`}>
            <rect x={ox + x * cell} y={oy + y * cell} width={cell} height={cell}
              fill={fills[k]} stroke={INK} strokeWidth="1.2" />
            <text x={ox + x * cell + cell / 2} y={oy + y * cell + cell / 2} textAnchor="middle"
              dominantBaseline="central" fontSize={Math.max(10, cell * 0.4)} fill={INK}>{names[k]}</text>
          </g>
        ))
      )}
      {seams(parts).map(([x1, y1, x2, y2]) => (
        <line key={`${x1},${y1},${x2},${y2}`} x1={ox + x1 * cell} y1={oy + y1 * cell}
          x2={ox + x2 * cell} y2={oy + y2 * cell} stroke={INK} strokeWidth="5" strokeLinecap="round" />
      ))}
    </svg>
  );
}

/* 照合の原本と写し。mark を渡すと、違う欄に色を付ける */
function Sheets({ rows, mark = -1 }) {
  const cell = { padding: "6px 4px", borderTop: `1px solid ${RULE}`, textAlign: "right", whiteSpace: "nowrap" };
  return (
    <table className="mono" style={{ width: "100%", borderCollapse: "collapse", fontSize: 15, marginTop: 10 }}>
      <thead>
        <tr style={{ color: SUB, fontSize: 12 }}>
          <th />
          <th style={{ textAlign: "right", padding: "0 4px", fontWeight: 600 }}>原本</th>
          <th style={{ textAlign: "right", padding: "0 4px", fontWeight: 600 }}>写し</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, a, b], i) => (
          <tr key={name} style={{ color: i === mark ? RED : INK, fontWeight: i === mark ? 700 : 400 }}>
            <th style={{ ...cell, textAlign: "left", fontSize: 12 }}>{name}</th>
            <td style={cell}>{a}</td>
            <td style={cell}>{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ============================================================
   採点マーク（◯／✕）と点数スタンプ
   ============================================================ */
function MarkOverlay({ mark }) {
  if (!mark) return null;
  return (
    <div className="mark-pop" style={{
      position: "absolute", inset: 0, display: "flex",
      alignItems: "center", justifyContent: "center", pointerEvents: "none",
    }}>
      <svg width="110" height="110" viewBox="0 0 110 110">
        {mark === "ok" ? (
          <circle cx="55" cy="55" r="40" fill="none" stroke={RED} strokeWidth="7" opacity="0.9" />
        ) : (
          <g stroke={RED} strokeWidth="7" opacity="0.9" strokeLinecap="round">
            <line x1="25" y1="25" x2="85" y2="85" />
            <line x1="85" y1="25" x2="25" y2="85" />
          </g>
        )}
      </svg>
    </div>
  );
}

/* ============================================================
   問題カードと選択肢（検査と解き直しで同じもの）
   ============================================================ */
const MARKS = ["①", "②", "③", "④"];
/* キーの押しっぱなしで次々に答えないようにする */
const noRepeat = (e) => { if (e.repeat) e.preventDefault(); };

function Question({ q, mark, onAnswer }) {
  return (
    <>
      {/* 問題カード */}
      <div style={{
        position: "relative", background: "#fff",
        border: `1.5px solid ${INK}`, borderRadius: 6,
        padding: "22px 18px", marginBottom: 16, minHeight: 150,
        boxShadow: "2px 2px 0 rgba(28,43,69,.12)",
      }}>
        {q.kind === "D" && (
          <p style={{ margin: "0 0 10px", fontSize: 13, color: SUB }}>数字のつじつまは合っている？</p>
        )}
        {q.kind === "R" ? (
          <>
            <p style={{ margin: "0 0 10px", fontSize: 13, color: SUB }}>回答と理由はつながっている？</p>
            <dl style={{ margin: 0, fontSize: 15, lineHeight: 1.7 }}>
              <dt style={{ color: SUB, fontSize: 12 }}>質問</dt>
              <dd style={{ margin: "0 0 8px" }}>{q.text}</dd>
              <dt style={{ color: SUB, fontSize: 12 }}>回答</dt>
              <dd style={{ margin: "0 0 8px" }}>{q.reply}</dd>
              <dt style={{ color: SUB, fontSize: 12 }}>理由</dt>
              <dd style={{ margin: 0 }}>{q.reason}</dd>
            </dl>
          </>
        ) : (
          <p style={{ margin: 0, fontSize: q.kind === "D" ? 19 : 15, fontWeight: 600, lineHeight: 1.7 }}>{q.text}</p>
        )}

        {q.kind === "C" && <Sheets rows={q.rows} />}

        {q.kind === "N" && (
          <p className="mono" style={{ fontSize: 40, fontWeight: 700, textAlign: "center", margin: "22px 0 6px" }}>
            {q.text}
          </p>
        )}

        {q.kind === "S" && q.sub === "rotate" && (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 12 }}>
            <PolySVG cells={q.target} size={110} />
          </div>
        )}

        {q.kind === "S" && q.sub === "join" && (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, marginTop: 12 }}>
            <PolySVG cells={q.pieces[0]} size={90} />
            <span className="mono" style={{ fontSize: 22, fontWeight: 700 }}>＋</span>
            <PolySVG cells={q.pieces[1]} size={90} />
          </div>
        )}

        {q.kind === "S" && q.sub === "blocks" && (
          <div style={{ display: "flex", justifyContent: "center", marginTop: 4 }}>
            <BlocksSVG heights={q.heights} />
          </div>
        )}

        <MarkOverlay mark={mark} />
      </div>

      {/* 選択肢 */}
      {q.options ? (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {q.options.map((o, i) => (
            <button key={i} className="choice" aria-label={`選択肢${i + 1}`} onClick={() => onAnswer(i)} onKeyDown={noRepeat} style={{
              background: "#fff", border: `1.5px solid ${INK}`, borderRadius: 6,
              padding: 8, cursor: "pointer", display: "flex", alignItems: "center", gap: 8,
            }}>
              <span className="mono" style={{ fontWeight: 700 }}>{MARKS[i]}</span>
              <PolySVG cells={o.cells} size={72} />
            </button>
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {q.choices.map((c, i) => (
            <button key={i} className="choice" onClick={() => onAnswer(i)} onKeyDown={noRepeat} style={{
              background: "#fff", border: `1.5px solid ${INK}`, borderRadius: 6,
              padding: "16px 10px", cursor: "pointer",
              fontSize: q.kind === "N" ? 22 : 16, fontWeight: 600,
            }}>
              <span className="mono" style={{ color: SUB, marginRight: 8, fontSize: 14 }}>
                {MARKS[i]}
              </span>
              {c}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function MissList({ misses }) {
  if (misses.length === 0) return null;
  const answer = (q, i) =>
    q.options ? (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
        {MARKS[i]}
        <PolySVG cells={q.options[i].cells} size={64} />
      </span>
    ) : (
      <span>{q.choices[i]}</span>
    );
  return (
    <section style={{ marginTop: 30, textAlign: "left" }}>
      <h2 style={{ fontSize: 12, letterSpacing: "0.18em", color: SUB, fontWeight: 600 }}>間違えた問題</h2>
      <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {misses.map(({ q, chosen }, n) => (
          <li key={n} style={{
            background: "#fff", border: `1px solid ${RULE}`, borderRadius: 6,
            padding: "12px 14px", marginTop: 8, fontSize: 14,
          }}>
            <div style={{ fontWeight: 600 }}>{q.text}</div>
            {q.sub === "rotate" && <PolySVG cells={q.target} size={80} />}
            {q.sub === "join" && <PartsSVG parts={q.parts} size={120} />}
            {q.sub === "blocks" && <BlocksSVG heights={q.heights} />}
            {q.kind === "C" && <Sheets rows={q.rows} mark={q.answer} />}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginTop: 6, alignItems: "center" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: SUB }}>
                選んだ答え {answer(q, chosen)}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: RED, fontWeight: 700 }}>
                正解 {answer(q, q.answer)}
              </span>
            </div>
            {(q.kind === "D" || q.kind === "R") && <div style={{ marginTop: 6, fontSize: 13, color: SUB }}>{q.note}</div>}
            {q.kind === "R" && (
              <div style={{ marginTop: 4, fontSize: 13, color: SUB }}>回答：{q.reply} ／ 理由：{q.reason}</div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

const primaryButton = {
  background: INK, color: "#fff", border: "none", borderRadius: 6,
  padding: "12px 22px", fontSize: 15, fontWeight: 700, cursor: "pointer",
};
const plainButton = {
  background: "#fff", color: INK, border: `1.5px solid ${INK}`, borderRadius: 6,
  padding: "12px 22px", fontSize: 15, fontWeight: 700, cursor: "pointer",
};

/* ============================================================
   メインコンポーネント
   ============================================================ */
const R_ON = false;
const usableReview = (i) => (R_ON || !i.type.startsWith("R:")) && makeReview(i);

const MODES = {
  S: { label: "空間判断", desc: "図形の回転・積み木・組み合わせ" },
  V: { label: "言語", desc: "類義語・反対語" },
  N: { label: "数理", desc: "四則演算スピード" },
  D: { label: "数字の違和感", desc: "数字は合っている？おかしい？" },
  C: { label: "照合", desc: "原本と写しの違いを探す" },
  /* 理由付けは問題が仮の版なので、画面から外している。true で戻す */
  ...(R_ON && { R: { label: "理由付け", desc: "回答と理由はつながっている？" } }),
};

export default function App() {
  const [screen, setScreen] = useState("home"); // home | drill | result | review | reviewDone
  const [mode, setMode] = useState(null);
  const [data, setData] = useState({ history: {} });
  const [q, setQ] = useState(null);
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DRILL_SEC);
  const [mark, setMark] = useState(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [misses, setMisses] = useState([]);
  const [review, setReview] = useState({ list: [], i: 0, correct: 0 });
  const vQueue = useRef([]);
  const rQueue = useRef([]);
  const [summaryItem, setSummaryItem] = useState(null);
  const lock = useRef(false);
  const timerRef = useRef(null);
  const nextRef = useRef(null); // 採点の後、次へ進むまでの待ち
  const shownAt = useRef(0); // 今の画面が出た時刻
  const settled = () => performance.now() - shownAt.current > GUARD_MS;

  useEffect(() => {
    shownAt.current = performance.now();
  }, [screen]);

  // 開いたまま日付が変わったら、描き直す
  const [, setToday] = useState(dayKey);
  useEffect(() => {
    const check = () => setToday(dayKey());
    const id = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  useEffect(() => {
    loadData().then(setData);
  }, []);

  const nextQuestion = useCallback((m, idx) => {
    if (m === "N") setQ(genN(idx));
    else if (m === "V") setQ(genV(vQueue.current));
    else if (m === "S") setQ(genS());
    else if (m === "D") setQ(genD(idx));
    else if (m === "R") setQ(genR(rQueue.current));
    else setQ(genC(idx));
  }, []);

  const startDrill = (m) => {
    clearTimeout(nextRef.current);
    setMode(m);
    setScore(0);
    setAnswered(0);
    setQIdx(0);
    setTimeLeft(DRILL_SEC);
    setMark(null);
    lock.current = false;
    setMisses([]);
    if (m === "V") vQueue.current = makeVQueue();
    if (m === "R") rQueue.current = makeRQueue();
    nextQuestion(m, 0);
    setScreen("drill");
  };

  // タイマー
  useEffect(() => {
    if (screen !== "drill") return;
    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [screen, mode]);

  const points = pointsOf(mode, score, answered);
  const tally =
    (mode === "D" || mode === "R") ? `正答 ${score} − 誤答 ${answered - score}（点は 0 より下になりません）` : null;

  // 60 秒を終えたとき。点と解き直しの予定を、1 回の保存でまとめて書く
  const finishDrill = async () => {
    clearTimeout(nextRef.current);
    setMark(null);
    const day = dayKey();
    const d = await loadData();
    const prev = d.history[day]?.[mode] || 0;
    setIsNewBest(points > prev && prev > 0 ? true : prev === 0);
    const next = applyDrill(d, { mode, day, points, misses });
    await saveData(next);
    setData(next);
    setScreen("result");
  };

  // 途中でやめる。点も解き直しの予定も残さない。時間切れの後と、切り替えの直後は効かせない
  const quitDrill = () => {
    if (screen !== "drill" || timeLeft === 0 || !settled()) return;
    clearTimeout(nextRef.current);
    clearInterval(timerRef.current);
    setMark(null);
    setMisses([]);
    lock.current = false;
    setScreen("home");
  };

  // 終了処理
  useEffect(() => {
    if (screen === "drill" && timeLeft === 0) {
      // 保存を待ってから画面を切り替えるので、描画の連鎖は起きない
      // eslint-disable-next-line react-hooks/set-state-in-effect
      finishDrill();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  // 要約の「終える」。回答数だけを足して保存する。書いた文と印は残さない
  const finishSummary = async () => {
    const d = await loadData();
    const next = applySummary(d, dayKey());
    await saveData(next);
    setData(next);
    setScreen("home");
  };

  const updateReviews = async (change) => {
    const d = await loadData();
    d.reviews = change(d.reviews);
    await saveData(d);
    setData(d);
  };

  /* 採点して、少し待ってから次へ進む */
  const grade = (question, i, next) => {
    const ok = i === question.answer;
    setMark(ok ? "ok" : "ng");
    if (!ok) setMisses((m) => [...m, { q: question, chosen: i, day: dayKey() }]);
    nextRef.current = setTimeout(() => {
      setMark(null);
      lock.current = false;
      next(ok);
    }, ok ? 260 : 480);
    return ok;
  };

  const onAnswer = (i) => {
    if (lock.current || screen !== "drill" || timeLeft === 0 || !settled()) return;
    lock.current = true;
    const ok = grade(q, i, () => {
      const ni = qIdx + 1;
      setQIdx(ni);
      nextQuestion(mode, ni);
    });
    if (ok) setScore((s) => s + 1);
    setAnswered((a) => a + 1);
  };

  /* ---------- 解き直し（時間制限なし。点には入れない） ---------- */
  const startReview = () => {
    const list = dueToday(data.reviews, dayKey(), usableReview).map(makeReview);
    if (list.length === 0) return;
    setReview({ list, i: 0, correct: 0 });
    setMisses([]);
    setMark(null);
    lock.current = false;
    setScreen("review");
  };

  const onReviewAnswer = (i) => {
    if (lock.current || screen !== "review" || !settled()) return;
    lock.current = true;
    const question = review.list[review.i];
    const ok = grade(question, i, (right) => {
      const last = review.i + 1 === review.list.length;
      setReview((r) => ({ ...r, i: last ? r.i : r.i + 1, correct: r.correct + (right ? 1 : 0) }));
      if (last) setScreen("reviewDone");
    });
    updateReviews((r) => recordReview(r, question.type, ok, dayKey(), question.sig));
  };

  /* ---------- 集計 ---------- */
  const day = dayKey();
  const todayRec = data.history[day] || {};
  const streak = streakOf(data.history);
  const last14 = last14Of(data.history);
  const dueCount = dueToday(data.reviews, day, usableReview).length;

  /* ---------- 画面 ---------- */
  return (
    <div style={{
      minHeight: "100vh",
      // 連続日数と点のはんこは大きい所から縮むので、出る瞬間の横はみ出しを切る
      overflowX: "clip",
      background: `repeating-linear-gradient(${PAPER}, ${PAPER} 31px, ${RULE} 31px, ${RULE} 32px)`,
      color: INK,
      fontFamily: '"Hiragino Kaku Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif',
    }}>

      {/* 答案用紙の赤い縦罫 */}
      <div style={{
        position: "fixed", top: 0, bottom: 0, left: "14px",
        width: "1.5px", background: RED, opacity: 0.35, pointerEvents: "none",
      }} />

      <div style={{ maxWidth: 560, margin: "0 auto", padding: "20px 20px 48px 30px" }}>

        {/* ===== ヘッダー ===== */}
        <header style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: "0.22em", color: SUB }}>適性能力トレーニング</div>
            <h1 className="mono" style={{ fontSize: 26, fontWeight: 700, margin: "2px 0 0", letterSpacing: "0.04em" }}>
              SVN ドリル道場
            </h1>
          </div>
          {streak > 0 && (
            <div className="stamp" style={{
              width: 62, height: 62, borderRadius: "50%",
              border: `2.5px solid ${RED}`, color: RED,
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              transform: "rotate(-8deg)", fontWeight: 700,
              background: "rgba(250,250,249,.8)",
            }}>
              <span style={{ fontSize: 9, letterSpacing: "0.1em" }}>連続</span>
              <span className="mono" style={{ fontSize: 20, lineHeight: 1 }}>{streak}</span>
              <span style={{ fontSize: 9 }}>日</span>
            </div>
          )}
        </header>

        {/* ===== ホーム ===== */}
        {screen === "home" && (
          <main>
            {dueCount > 0 && (
              <button onClick={() => settled() && startReview()} style={{
                display: "block", width: "100%", textAlign: "left",
                background: "#FFFFFF", border: `2px solid ${RED}`, color: RED,
                borderRadius: 6, padding: "14px 16px", marginBottom: 16,
                fontSize: 16, fontWeight: 700, cursor: "pointer",
              }}>
                今日の解き直し <span className="mono">{dueCount}</span> 問
                <span style={{ display: "block", fontSize: 12, fontWeight: 400, color: SUB, marginTop: 2 }}>
                  前に間違えた型。時間制限なし、点には入りません。
                </span>
              </button>
            )}

            <p style={{ fontSize: 13, color: SUB, margin: "0 0 16px", lineHeight: 1.7 }}>
              各60秒。正答数がそのまま得点になります。<br />
              数字の違和感は、正答数から誤答数を引きます。<br />
              今日の記録：
              <span className="mono" style={{ marginLeft: 6 }}>
                {Object.keys(MODES).map((k) => `${k} ${todayRec[k] ?? "–"}`).join(" ／ ")}
              </span>
            </p>

            {Object.entries(MODES).map(([k, m]) => (
              <button
                key={k}
                onClick={() => settled() && startDrill(k)}
                style={{
                  display: "flex", alignItems: "center", gap: 16,
                  width: "100%", textAlign: "left",
                  background: "#FFFFFF", border: `1.5px solid ${INK}`,
                  borderRadius: 6, padding: "14px 16px", marginBottom: 12,
                  cursor: "pointer", boxShadow: "2px 2px 0 rgba(28,43,69,.12)",
                }}
              >
                <span className="mono" style={{
                  fontSize: 34, fontWeight: 700, width: 44, color: INK,
                  borderRight: `1px solid ${RULE}`, paddingRight: 12,
                }}>{k}</span>
                <span style={{ flex: 1 }}>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 16 }}>検査{k}｜{m.label}</span>
                  <span style={{ display: "block", fontSize: 12, color: SUB, marginTop: 2 }}>{m.desc}</span>
                </span>
                <span style={{ fontSize: 12, color: SUB }}>
                  本日 <span className="mono" style={{ fontSize: 18, color: INK }}>{todayRec[k] ?? "–"}</span>
                </span>
              </button>
            ))}

            <button
              onClick={() => { if (settled()) { setSummaryItem(pickItem(data.history)); setScreen("summary"); } }}
              style={{
                display: "flex", alignItems: "center", gap: 16, width: "100%", textAlign: "left",
                background: "#FFFFFF", border: `1.5px dashed ${INK}`, borderRadius: 6,
                padding: "14px 16px", marginBottom: 12, cursor: "pointer",
              }}
            >
              <span style={{ flex: 1 }}>
                <span style={{ display: "block", fontWeight: 700, fontSize: 16 }}>要約の練習</span>
                <span style={{ display: "block", fontSize: 12, color: SUB, marginTop: 2 }}>原文を読んで、タイトルとサマリーを書く。時間制限と点はありません。</span>
              </span>
              <span style={{ fontSize: 12, color: SUB }}>
                本日 <span className="mono" style={{ fontSize: 18, color: INK }}>{todayRec.Y ?? 0}</span> 問
              </span>
            </button>

            {/* 14日間の推移 */}
            <section style={{ marginTop: 26 }}>
              <h2 style={{ fontSize: 12, letterSpacing: "0.18em", color: SUB, fontWeight: 600 }}>
                直近14日の得点推移
              </h2>
              {Object.keys(MODES).map((k) => {
                const vals = last14.map((d) => d.rec[k] ?? null);
                const max = Math.max(10, ...vals.filter((v) => v !== null));
                return (
                  <div key={k} style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
                    <span className="mono" style={{ width: 16, fontWeight: 700 }}>{k}</span>
                    <svg width="100%" height="34" viewBox="0 0 280 34" preserveAspectRatio="none" style={{ background: "#fff", border: `1px solid ${RULE}`, borderRadius: 3 }}>
                      {vals.map((v, i) =>
                        v === null ? null : (
                          <rect
                            key={i}
                            x={4 + i * 19.6}
                            y={30 - (v / max) * 26}
                            width="12"
                            height={(v / max) * 26 + 1}
                            fill={i === 13 ? RED : "#9FB0C8"}
                          />
                        )
                      )}
                    </svg>
                  </div>
                );
              })}
              <p style={{ fontSize: 11, color: SUB, marginTop: 8 }}>
                右端（赤）が今日。記録はこの端末のアプリ内に保存されます。
              </p>
            </section>
          </main>
        )}

        {/* ===== 要約の練習 ===== */}
        {screen === "summary" && summaryItem && (
          <Summary item={summaryItem} onQuit={() => setScreen("home")} onDone={finishSummary} />
        )}

        {/* ===== ドリル ===== */}
        {screen === "drill" && q && (
          <main>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13, color: SUB }}>
                <button
                  onClick={quitDrill}
                  aria-label="検査をやめてホームへ戻る（記録しない）"
                  style={{
                    background: "none", border: `1px solid ${SUB}`, borderRadius: 4,
                    color: SUB, padding: "4px 8px", fontSize: 13, cursor: "pointer",
                  }}
                >
                  ← やめる
                </button>
                検査{mode}｜第 <span className="mono">{qIdx + 1}</span> 問
              </span>
              <span className="mono" style={{
                fontSize: 30, fontWeight: 700,
                color: timeLeft <= 10 ? RED : INK,
              }}>
                {String(Math.floor(timeLeft / 60))}:{String(timeLeft % 60).padStart(2, "0")}
              </span>
            </div>
            <div style={{ height: 5, background: "#E7EBF2", borderRadius: 3, marginBottom: 16 }}>
              <div style={{
                height: "100%", borderRadius: 3, background: timeLeft <= 10 ? RED : INK,
                width: `${(timeLeft / DRILL_SEC) * 100}%`, transition: "width 1s linear",
              }} />
            </div>

            <Question q={q} mark={mark} onAnswer={onAnswer} />

            <div style={{ textAlign: "right", marginTop: 14, fontSize: 13, color: SUB }}>
              {tally ?? (
                <>
                  正答 <span className="mono" style={{ fontSize: 18, color: INK }}>{score}</span> ／ {answered}
                </>
              )}
            </div>
          </main>
        )}

        {/* ===== 結果 ===== */}
        {screen === "result" && (
          <main style={{ textAlign: "center", paddingTop: 24 }}>
            <p style={{ fontSize: 13, color: SUB, margin: 0 }}>検査{mode}｜{MODES[mode].label} 採点結果</p>
            <div className="stamp" style={{
              width: 170, height: 170, margin: "22px auto 10px",
              borderRadius: "50%", border: `4px solid ${RED}`,
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              color: RED, transform: "rotate(-8deg)",
              background: "rgba(255,255,255,.75)",
            }}>
              <span className="mono" style={{ fontSize: 62, fontWeight: 700, lineHeight: 1 }}>{points}</span>
              <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.2em", marginTop: 4 }}>点</span>
            </div>
            <p style={{ fontSize: 14, margin: "6px 0 2px" }}>
              解答 {answered} 問中 {score} 問正解
              {answered > 0 && (
                <span className="mono" style={{ marginLeft: 8, color: SUB }}>
                  （正答率 {Math.round((score / answered) * 100)}%）
                </span>
              )}
            </p>
            {tally && <p style={{ fontSize: 13, color: SUB, margin: "4px 0 0" }}>{tally}</p>}
            {isNewBest && points > 0 && (
              <p style={{ color: RED, fontWeight: 700, fontSize: 14, margin: "4px 0 0" }}>本日の自己ベスト更新</p>
            )}
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 26 }}>
              <button onClick={() => settled() && startDrill(mode)} style={primaryButton}>
                もう一度挑戦
              </button>
              <button onClick={() => settled() && setScreen("home")} style={plainButton}>
                ホームへ
              </button>
            </div>
            <MissList misses={misses} />
          </main>
        )}

        {/* ===== 解き直し ===== */}
        {screen === "review" && (
          <main>
            <p style={{ fontSize: 13, color: SUB, margin: "0 0 16px" }}>
              解き直し｜第 <span className="mono">{review.i + 1}</span> ／ {review.list.length} 問（時間制限なし）
            </p>
            <Question q={review.list[review.i]} mark={mark} onAnswer={onReviewAnswer} />
          </main>
        )}

        {screen === "reviewDone" && (
          <main style={{ textAlign: "center", paddingTop: 24 }}>
            <p style={{ fontSize: 16, fontWeight: 700 }}>解き直しが終わりました</p>
            <p style={{ fontSize: 14 }}>
              {review.list.length} 問中 {review.correct} 問正解
            </p>
            <button onClick={() => settled() && setScreen("home")} style={primaryButton}>
              ホームへ
            </button>
            <MissList misses={misses} />
          </main>
        )}
      </div>
    </div>
  );
}
