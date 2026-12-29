import { useState } from "react";
import { canSubmit, countChars, LIMITS } from "./lib/summary.js";

/* 要約の練習。例文を読んで、タイトルかサマリーを書き、模範例で自己採点する。
   何も保存しない。保存は親（App）が「終える」のときに行う */
const INK = "#1C2B45";
const SUB = "#5A6B85";
const RED = "#C73E2E";
const RULE = "#DCE3EE";

const primaryButton = {
  background: INK, color: "#fff", border: "none", borderRadius: 6,
  padding: "12px 22px", fontSize: 15, fontWeight: 700, cursor: "pointer",
};
const plainButton = {
  background: "#fff", color: INK, border: `1.5px solid ${INK}`, borderRadius: 6,
  padding: "12px 22px", fontSize: 15, fontWeight: 700, cursor: "pointer",
};
const card = {
  background: "#fff", border: `1.5px solid ${INK}`, borderRadius: 6,
  padding: "16px 18px", marginBottom: 14, boxShadow: "2px 2px 0 rgba(28,43,69,.12)",
};
const label = { fontSize: 12, color: SUB, letterSpacing: "0.1em", marginBottom: 4 };

const KIND = {
  title: { name: "タイトル", limit: LIMITS.title },
  summary: { name: "サマリー", limit: LIMITS.summary },
};

export default function Summary({ item, onQuit, onDone }) {
  const [step, setStep] = useState("pick"); // pick | write | model
  const [kind, setKind] = useState(null);
  const [text, setText] = useState("");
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

  const example = (
    <div style={card}>
      <div style={label}>例文</div>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.8 }}>{item.text}</p>
    </div>
  );

  if (step === "pick") {
    return (
      <main>
        {quit}
        <p style={{ fontSize: 13, color: SUB, margin: "0 0 14px" }}>要約の練習｜どちらを書きますか？</p>
        {example}
        {["title", "summary"].map((k) => (
          <button
            key={k}
            onClick={() => { setKind(k); setText(""); setStep("write"); }}
            style={{ ...plainButton, display: "block", width: "100%", textAlign: "left", marginBottom: 10 }}
          >
            {KIND[k].name}（{KIND[k].limit} 字以内）
          </button>
        ))}
      </main>
    );
  }

  if (step === "write") {
    const n = countChars(text);
    const over = n > KIND[kind].limit;
    return (
      <main>
        {quit}
        <p style={{ fontSize: 13, color: SUB, margin: "0 0 14px" }}>要約の練習｜{KIND[kind].name}を書く</p>
        {example}
        <div style={card}>
          <label htmlFor="summary-input" style={label}>あなたの{KIND[kind].name}</label>
          <textarea
            id="summary-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            style={{
              width: "100%", boxSizing: "border-box", fontSize: 16, lineHeight: 1.6,
              border: `1px solid ${RULE}`, borderRadius: 4, padding: 8, fontFamily: "inherit",
            }}
          />
          <div style={{ textAlign: "right", fontSize: 13, color: over ? RED : SUB, marginTop: 6 }}>
            {n} ／ {KIND[kind].limit} 字{over ? "（超えています）" : ""}
          </div>
        </div>
        <button
          onClick={() => setStep("model")}
          disabled={!canSubmit(kind, text)}
          style={{ ...primaryButton, opacity: canSubmit(kind, text) ? 1 : 0.4, cursor: canSubmit(kind, text) ? "pointer" : "default" }}
        >
          模範例を見る
        </button>
      </main>
    );
  }

  // model：模範例と確認項目で自己採点する
  const done = async () => {
    if (busy) return;
    setBusy(true);
    await onDone();
  };
  return (
    <main>
      {quit}
      <p style={{ fontSize: 13, color: SUB, margin: "0 0 14px" }}>要約の練習｜模範例と見比べる</p>
      {example}
      <div style={card}>
        <div style={label}>あなたの{KIND[kind].name}</div>
        <p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.7 }}>{text.trim()}</p>
        <div style={label}>模範例の{KIND[kind].name}</div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, fontWeight: 600 }}>{item[kind]}</p>
      </div>
      <div style={card}>
        <div style={label}>確認項目（自分の文に入っているものに印）</div>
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
      <button onClick={done} disabled={busy} style={primaryButton}>終える</button>
    </main>
  );
}
