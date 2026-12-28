/* ============================================================
   記録の永続化レイヤー
   - ローカル/GitHub Pages では localStorage を使用
   - App.jsx 側は async API のまま呼び出す（将来バックエンドに
     差し替えるときもこのファイルだけ変更すればよい）
   ============================================================ */
const KEY = "svn-dojo:data";

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const validReviews = (r) =>
  isObj(r) &&
  isObj(r.items) &&
  Object.entries(r.items).every(
    ([k, i]) => isObj(i) && i.type === k && typeof i.due === "string" && typeof i.since === "string"
  );

/* 読めない記録を残せなかったときは、上書きしない */
let keepRaw = false;

function backup(raw) {
  try {
    localStorage.setItem(`${KEY}:broken-${Date.now()}`, raw);
    return true;
  } catch (e) {
    console.error("storage backup failed", e);
    return false;
  }
}

export async function loadData() {
  keepRaw = false;
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch (e) {
    console.error("storage load failed", e);
  }
  if (raw === null) return { history: {} };

  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    // 下で残す
  }
  const readable = isObj(data) && isObj(data.history);
  const days = readable ? Object.entries(data.history) : [];
  const goodDays = days.filter(([, rec]) => isObj(rec));
  const goodReviews = data?.reviews === undefined || validReviews(data.reviews);
  if (readable && goodReviews && goodDays.length === days.length) return data;

  console.warn("記録の一部が読めないため、元の内容を別の名前で残します");
  keepRaw = !backup(raw);
  const next = readable ? { ...data, history: Object.fromEntries(goodDays) } : { history: {} };
  if (!readable || !goodReviews) delete next.reviews;
  await saveData(next);
  return next;
}

export async function saveData(data) {
  if (keepRaw) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    console.error("storage save failed", e);
  }
}

/* 記録のエクスポート／インポート（バックアップ用の予備API） */
export function exportJSON() {
  return localStorage.getItem(KEY) ?? '{"history":{}}';
}
export function importJSON(json) {
  JSON.parse(json); // 妥当性チェック（不正なら例外）
  localStorage.setItem(KEY, json);
}
