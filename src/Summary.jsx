import { useState } from "react";
import { canSubmit, countChars, LIMITS } from "./lib/summary.js";

/* 要約の練習。原文を読んで、タイトルとサマリーを 1 つの画面で書き、例と見比べて自己採点する。
   何も保存しない。保存は親（App）が「終える」のときに行う */
const INK = "#1C2B45";
const SUB = "#5A6B85";
const RED = "#C73E2E";
const RULE = "#DCE3EE";

const primaryButton = {
  background: INK, color: "#fff", border: "none", borderRadius: 6,
  padding: "12px 22px", fontSize: 15, fontWeight: 700, cursor: "pointer",
};
const card = {
  background: "#fff", border: `1.5px solid ${INK}`, borderRadius: 6,
  padding: "16px 18px", marginBottom: 14, boxShadow: "2px 2px 0 rgba(28,43,69,.12)",
};
const label = { fontSize: 12, color: SUB, letterSpacing: "0.1em", marginBottom: 4 };
const heading = { ...label, color: INK, fontWeight: 700, fontSize: 14 };
const inputStyle = {
  width: "100%", boxSizing: "border-box", fontSize: 16, lineHeight: 1.6,
  border: `1px solid ${RULE}`, borderRadius: 4, padding: 8, fontFamily: "inherit",
};

function Counter({ n, max }) {
  const over = n > max;
  return (
    <div style={{ textAlign: "right", fontSize: 13, color: over ? RED : SUB, marginTop: 6 }}>
      {n} ／ {max} 字{over ? "（超えています）" : ""}
    </div>
  );
}

export default function Summary({ item, onQuit, onDone }) {
  const [step, setStep] = useState("write"); // write | model
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [checks, setChecks] = useState([false, false, false]);
  const [busy, setBusy] = useState(false);

  const quit = (
    <button
      onClick={onQuit}
      aria-label="要約の練習をやめてホームへ戻る（記録しない）"
      style={{
        background: "none", border: `1px solid ${SUB}`, borderRadius: 4,
        color: SUB, padding: "4px 8px", fontSize: 13, cursor: "pointer", marginBottom: 14,
      }}
    >
      ← やめる
    </button>
  );

  const source = (
    <div style={card}>
      <div style={label}>原文</div>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.8 }}>{item.text}</p>
    </div>
  );

  if (step === "write") {
    const ok = canSubmit("title", title) && canSubmit("summary", body);
    return (
      <main>
        {quit}
        <p style={{ fontSize: 13, color: SUB, margin: "0 0 14px" }}>要約の練習｜タイトルとサマリーを書く</p>
        {source}
        <div style={card}>
          <label htmlFor="summary-title" style={label}>タイトル（{LIMITS.title}字以内）</label>
          <input
            id="summary-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={inputStyle}
          />
          <Counter n={countChars(title)} max={LIMITS.title} />
        </div>
        <div style={card}>
          <label htmlFor="summary-body" style={label}>サマリー（{LIMITS.summary}字以内）</label>
          <textarea
            id="summary-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            style={inputStyle}
          />
          <Counter n={countChars(body)} max={LIMITS.summary} />
        </div>
        <button
          onClick={() => { setStep("model"); window.scrollTo(0, 0); }}
          disabled={!ok}
          style={{ ...primaryButton, opacity: ok ? 1 : 0.4, cursor: ok ? "pointer" : "default" }}
        >
          例を見る
        </button>
      </main>
    );
  }

  // model：例と確認項目で自己採点する
  const done = async () => {
    if (busy) return;
    setBusy(true);
    await onDone();
  };
  return (
    <main>
      {quit}
      <p style={{ fontSize: 13, color: SUB, margin: "0 0 14px" }}>要約の練習｜例と見比べる</p>
      {source}
      <div style={card}>
        <div style={heading}>タイトル</div>
        <div style={label}>あなた</div>
        <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.7 }}>{title.trim()}</p>
        <div style={label}>例</div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, fontWeight: 700 }}>{item.title}</p>
      </div>
      <div style={card}>
        <div style={heading}>サマリー</div>
        <div style={label}>あなた</div>
        <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.7 }}>{body.trim()}</p>
        <div style={label}>例</div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, fontWeight: 700 }}>{item.summary}</p>
      </div>
      <div style={card}>
        <div style={label}>確認項目（自分のタイトルかサマリーに入っているものに印）</div>
        {item.check.map((c, i) => (
          <label key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 15, marginTop: 8 }}>
            <input
              type="checkbox"
              checked={checks[i]}
              onChange={(e) => setChecks((cs) => cs.map((v, j) => (j === i ? e.target.checked : v)))}
              style={{ marginTop: 4 }}
            />
            <span>{c}</span>
          </label>
        ))}
      </div>
      <p style={{ fontSize: 12, color: SUB, margin: "0 0 6px" }}>例は 1 つの書き方です。同じでなくてもかまいません。</p>
      <p style={{ fontSize: 12, color: SUB, margin: "0 0 14px", overflowWrap: "anywhere" }}>
        出典：
        <a
          href={item.source.url}
          target="_blank"
          rel="noreferrer"
          style={{ color: INK }}
        >
          {item.source.name}
        </a>
      </p>
      <button onClick={done} disabled={busy} style={primaryButton}>終える</button>
    </main>
  );
}
