const YUZU_DAILY_THEMES = [
 { key: "sunday", dayName: "日曜", themeName: "桜ローズ・休憩所感", note: "桜ピンク、ローズ、淡い白光を強め、文字は淡いピンク白で読みやすくしたテーマ。" },
 { key: "monday", dayName: "月曜", themeName: "紫ネオン・通常の秘密基地", note: "秘密基地の基本カラー。紫ネオンを中心にした通常テーマ。" },
 { key: "tuesday", dayName: "火曜", themeName: "魔界レッド・深紅マゼンタ", note: "深紅、マゼンタ、灼熱オレンジを強め、文字は明るい白桃色で読みやすくしたテーマ。" },
 { key: "wednesday", dayName: "水曜", themeName: "氷結シアン・白銀冷気", note: "氷青、白銀、冷たいブルーを強め、文字は青白く読みやすくしたテーマ。" },
 { key: "thursday", dayName: "木曜", themeName: "森緑ライム・たぬ森", note: "森緑、ライム、深い緑の光を強め、文字は淡い緑白で読みやすくしたテーマ。" },
 { key: "friday", dayName: "金曜", themeName: "黄金オレンジ・お祭り", note: "黄金、オレンジ、炎色の光を強め、文字は淡い金白で読みやすくしたテーマ。" },
 { key: "saturday", dayName: "土曜", themeName: "電脳ブルー・深夜配信", note: "電脳ブルー、シアン、紫の光を強め、文字は青白く読みやすくしたテーマ。" }
];
const YUZU_THEME_OVERRIDE_KEY = "yuzuThemeOverride";
function getYuzuThemeByKey(key) {
 return YUZU_DAILY_THEMES.find((theme) => theme.key === key) || null;
}
function getYuzuTodayTheme() {
 return YUZU_DAILY_THEMES[new Date().getDay()] || YUZU_DAILY_THEMES[1];
}
function getNextLocalMidnightTime() {
 const next = new Date();
 next.setHours(24, 0, 0, 0);
 return next.getTime();
}
function getSavedYuzuThemeOverride() {
 try {
  const raw = localStorage.getItem(YUZU_THEME_OVERRIDE_KEY);
  if (!raw) return null;
  const saved = JSON.parse(raw);
  const theme = saved && getYuzuThemeByKey(saved.themeKey);
  const expiresAt = Number(saved && saved.expiresAt);
  if (!theme || !expiresAt || Date.now() >= expiresAt) {
   localStorage.removeItem(YUZU_THEME_OVERRIDE_KEY);
   return null;
  }
  return { theme, expiresAt };
 } catch (error) {
  try { localStorage.removeItem(YUZU_THEME_OVERRIDE_KEY); } catch (_) {}
  return null;
 }
}
function getYuzuActiveThemeState() {
 const todayTheme = getYuzuTodayTheme();
 const override = getSavedYuzuThemeOverride();
 return {
  todayTheme,
  activeTheme: override ? override.theme : todayTheme,
  override
 };
}
function applyYuzuTheme() {
 const state = getYuzuActiveThemeState();
 document.documentElement.setAttribute("data-yuzu-theme", state.activeTheme.key);
 return state;
}
function setYuzuThemeOverride(themeKey) {
 const theme = getYuzuThemeByKey(themeKey);
 if (!theme) return null;
 const expiresAt = getNextLocalMidnightTime();
 localStorage.setItem(YUZU_THEME_OVERRIDE_KEY, JSON.stringify({ themeKey: theme.key, expiresAt }));
 return applyYuzuTheme();
}
function formatYuzuThemeExpiry(expiresAt) {
 const date = new Date(expiresAt);
 return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
(function setupYuzuTheme() {
 let midnightTimerId = null;
 const updateThemePage = () => {
  const state = applyYuzuTheme();
  const { todayTheme, activeTheme, override } = state;
  document.querySelectorAll("[data-theme-day]").forEach((row) => {
   row.classList.toggle("is-today", row.dataset.themeDay === todayTheme.key);
   row.classList.toggle("is-active", row.dataset.themeDay === activeTheme.key);
  });
  document.querySelectorAll("[data-theme-pick]").forEach((button) => {
   const isActive = button.dataset.themePick === activeTheme.key;
   button.classList.toggle("is-active", isActive);
   button.setAttribute("aria-pressed", isActive ? "true" : "false");
  });
  const todayLabel = document.getElementById("todayThemeLabel");
  if (todayLabel) {
   todayLabel.textContent = override
    ? `現在のテーマ：${activeTheme.dayName}｜${activeTheme.themeName}（0:00まで固定中）`
    : `今日のテーマ：${todayTheme.dayName}｜${todayTheme.themeName}`;
  }
  const todayCopy = document.getElementById("todayThemeCopy");
  if (todayCopy) {
   todayCopy.textContent = override
    ? `${activeTheme.note} 次の0:00になると曜日テーマへ戻ります。`
    : activeTheme.note;
  }
  const overrideStatus = document.getElementById("themeOverrideStatus");
  if (overrideStatus) {
   overrideStatus.textContent = override
    ? `${activeTheme.dayName}テーマを${formatYuzuThemeExpiry(override.expiresAt)}まで固定中です。`
    : "通常の曜日テーマで表示中です。好きな曜日テーマを押すと、次の0:00まで固定できます。";
  }
  if (midnightTimerId) window.clearTimeout(midnightTimerId);
  const msUntilMidnight = Math.max(1000, getNextLocalMidnightTime() - Date.now() + 1200);
  midnightTimerId = window.setTimeout(updateThemePage, Math.min(msUntilMidnight, 2147483000));
 };
 const bootThemeUi = () => {
  updateThemePage();
  document.querySelectorAll("[data-theme-pick]").forEach((button) => {
   button.addEventListener("click", () => {
    try {
     setYuzuThemeOverride(button.dataset.themePick);
     updateThemePage();
    } catch (_) {
     const status = document.getElementById("themeOverrideStatus");
     if (status) status.textContent = "テーマ設定を保存できません。このブラウザのサイトデータ保存設定を確認してください。";
    }
   });
  });
  document.querySelectorAll("[data-theme-reset]").forEach((button) => {
   button.addEventListener("click", () => {
    try { localStorage.removeItem(YUZU_THEME_OVERRIDE_KEY); updateThemePage(); }
    catch (_) { const status = document.getElementById("themeOverrideStatus"); if (status) status.textContent = "テーマ設定を戻せませんでした。時間をおいてもう一度お試しください。"; }
   });
  });
  document.addEventListener("visibilitychange", () => {
   if (!document.hidden) updateThemePage();
  });
 };
 if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootThemeUi, { once: true });
 } else {
  bootThemeUi();
 }
})();
const TWITCH_FUNCTION_URL = "/api/twitch";
let twitchRequestInFlight = false;
async function checkLiveStatus() {
 if (!document.getElementById("liveBadge") && !document.getElementById("scheduleStatus")) return;
 if (twitchRequestInFlight) return;
 twitchRequestInFlight = true;
 const refreshButton = document.getElementById("liveRefreshButton");
 if (refreshButton) { refreshButton.disabled = true; refreshButton.textContent = "配信情報を確認中…"; }
 const controller = new AbortController();
 const timeout = window.setTimeout(() => controller.abort(), 12000);
 try {
  const response = await fetch(TWITCH_FUNCTION_URL, { cache: "no-store", signal: controller.signal });
  if (!response.ok) throw new Error("Twitch情報の取得に失敗しました");
  const data = await response.json();
  if (data.configured === false || data.error) {
   showLiveError();
   updateScheduleArea(data);
   return;
  }
  updateLiveArea(data);
  updateScheduleArea(data);
 } catch (error) {
  console.error("Twitch取得エラー:", error);
  showLiveError();
  showScheduleError();
 } finally {
  window.clearTimeout(timeout);
  twitchRequestInFlight = false;
  if (refreshButton) { refreshButton.disabled = false; refreshButton.textContent = "🔄 配信情報を再確認"; }
 }
}
function updateLiveArea(data) {
 const liveBadge = document.getElementById("liveBadge");
 const liveBadgeText = document.getElementById("liveBadgeText");
 const liveDetail = document.getElementById("liveDetail");
 const todayGame = document.getElementById("todayGame");
 const twitchSwitch = document.getElementById("twitchSwitch");
 const twitchSwitchText = document.getElementById("twitchSwitchText");
 const liveThumb = document.getElementById("liveThumb");
 const scheduleBtn = document.querySelector(".schedule-btn");
 if (!liveBadge || !liveBadgeText || !liveDetail || !todayGame || !twitchSwitchText || !liveThumb) return;
 if (data.isLive && data.stream) {
  const stream = data.stream;
  liveBadge.classList.remove("is-checking", "is-offline");
  liveBadge.classList.add("is-live");
  if (scheduleBtn) scheduleBtn.classList.add("is-live");
  if (twitchSwitch) twitchSwitch.classList.add("is-live");
  liveBadgeText.innerText = "🔴 LIVE配信中";
  liveDetail.innerHTML = `
   ${escapeHtml(stream.title || "配信中")}<br>
   👀 ${stream.viewerCount ?? 0}人視聴中
  `;
  todayGame.innerHTML = `
   🎮 今日のゲーム：${escapeHtml(stream.gameName || "未設定")}
  `;
  twitchSwitchText.innerText = "LIVE中！";
  if (stream.thumbnailUrl) {
   liveThumb.src = `${stream.thumbnailUrl}?t=${Date.now()}`;
   liveThumb.hidden = false;
  } else {
   liveThumb.hidden = true;
  }
 } else {
  liveBadge.classList.remove("is-checking", "is-live");
  liveBadge.classList.add("is-offline");
  if (scheduleBtn) scheduleBtn.classList.remove("is-live");
  if (twitchSwitch) twitchSwitch.classList.remove("is-live");
  liveBadgeText.innerText = "⚫ OFFLINE";
  liveDetail.innerText = "現在オフラインです";
  todayGame.innerHTML = "🎮 今日のゲーム：未定";
  twitchSwitchText.innerText = "現在オフライン";
  liveThumb.hidden = true;
 }
}
function updateScheduleArea(data) {
 const scheduleStatus = document.getElementById("scheduleStatus");
 const scheduleList = document.getElementById("scheduleList");
 const scheduleNote = document.getElementById("scheduleNote");
 if (!scheduleStatus || !scheduleList || !scheduleNote) return;
 if (!data.scheduleConfigured) {
  scheduleStatus.innerText = "配信予定を取得できませんでした";
  scheduleList.innerHTML = `
   <li>
    <span class="schedule-title">予定取得の準備中</span>
    <span class="schedule-category">
     予定が決まったら、ここでもチェックしてね
    </span>
   </li>
  `;
  scheduleNote.innerText =
   data.scheduleMessage || "予定はXやDiscordでもお知らせするよ";
  return;
 }
 const segments = Array.isArray(data.schedule)
  ? data.schedule
  : [];
 if (segments.length === 0) {
  scheduleStatus.innerText =
   "Twitchの次の予定はまだありません";
  scheduleList.innerHTML = `
   <li>
    <span class="schedule-title">次の配信もお楽しみに</span>
    <span class="schedule-category">
     XやDiscordでもお知らせするよ
    </span>
   </li>
  `;
  scheduleNote.innerText =
   "Twitchに予定が入ると、ここにも自動で表示されるよ";
  return;
 }
 scheduleStatus.innerText = "配信予定";
 scheduleList.innerHTML = segments.map((item) => {
  const startText = formatScheduleDate(item.startTime);
  const title = item.title || "配信予定";
  const category = item.category || "カテゴリ未設定";
  return `
   <li>
    <span class="schedule-date">
     ${escapeHtml(startText)}
    </span>
    <span class="schedule-title">
     ${escapeHtml(title)}
    </span>
    <span class="schedule-category">
     🎮 ${escapeHtml(category)}
    </span>
   </li>
  `;
 }).join("");
 scheduleNote.innerText =
  "予定変更はTwitch・X・Discordで確認してね。";
}
function showLiveError() {
 const liveBadge = document.getElementById("liveBadge");
 if (liveBadge) liveBadge.classList.remove("is-checking", "is-live", "is-offline");
 document.querySelector(".schedule-btn")?.classList.remove("is-live");
 document.getElementById("twitchSwitch")?.classList.remove("is-live");
 const liveBadgeText = document.getElementById("liveBadgeText");
 const liveDetail = document.getElementById("liveDetail");
 const todayGame = document.getElementById("todayGame");
 const twitchSwitchText = document.getElementById("twitchSwitchText");
 const liveThumb = document.getElementById("liveThumb");
 if (liveBadgeText)
  liveBadgeText.innerText = "Twitchで確認 ↗";
 if (liveDetail)
  liveDetail.innerText =
   "配信状態を確認できません。上のボタンからTwitchを開けます。";
 if (todayGame)
  todayGame.innerHTML =
   "🎮 今日のゲーム：確認失敗";
 if (twitchSwitchText)
  twitchSwitchText.innerText =
   "配信状態を確認できません";
 if (liveThumb)
  liveThumb.hidden = true;
}
function showScheduleError() {
 const scheduleStatus = document.getElementById("scheduleStatus");
 const scheduleList = document.getElementById("scheduleList");
 const scheduleNote = document.getElementById("scheduleNote");
 if (scheduleStatus)
  scheduleStatus.innerText =
   "配信予定を取得できませんでした";
 if (scheduleList) {
  scheduleList.innerHTML = `
   <li>
    <span class="schedule-title">取得エラー</span>
    <span class="schedule-category">
     時間をおいて再読み込みしてね。
    </span>
   </li>
  `;
 }
 if (scheduleNote)
  scheduleNote.innerText =
   "配信予定が取れない場合はX・Discordを確認してね。";
}
function formatScheduleDate(value) {
 if (!value) return "日時未定";
 const date = new Date(value);
 if (Number.isNaN(date.getTime()))
  return "日時未定";
 return new Intl.DateTimeFormat("ja-JP", {
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit"
 }).format(date);
}
function queueLowPriorityTask(callback, timeout = 1800) {
 if (typeof callback !== "function") return;
 if ("requestIdleCallback" in window) {
  window.requestIdleCallback(callback, { timeout });
  return;
 }
 window.setTimeout(callback, Math.min(timeout, 1200));
}
function runAfterWindowLoad(callback, delay = 0) {
 const start = () => window.setTimeout(callback, delay);
 if (document.readyState === "complete") {
  start();
  return;
 }
 window.addEventListener("load", start, { once: true });
}
function escapeHtml(value) {
 return String(value)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");
}
const ghostMascot = document.getElementById("ghostMascot");
const tanuMascot = document.getElementById("tanuMascot");
const ghostBubble = document.getElementById("ghostBubble");
const tanuBubble = document.getElementById("tanuBubble");
const ghostFaces = [
 {
  src: "assets/stamp-friends/honori.webp",
  text: "Xでお知らせ出すから見てね！"
 },
 {
  src: "assets/stamp-friends/honori.webp",
  text: "コメントくれるとめっちゃ嬉しいよ〜！"
 }
];
const tanuFaces = [
 {
  src: "assets/stamp-friends/tanu.webp",
  text: "Discordでも待ってるよ〜！"
 },
 {
  src: "assets/stamp-friends/tanu.webp",
  text: "応援ほんとにありがとうぽん！"
 },
 {
  src: "assets/stamp-friends/tanu.webp",
  text: "秘密基地でのんびりしてってね！"
 }
];
let faceIndex = 0;
function rotateMascots() {
 if (document.hidden || document.documentElement.dataset.lightMode === "on") return;
 if (
  !ghostMascot ||
  !tanuMascot ||
  !ghostBubble ||
  !tanuBubble
 ) return;
 faceIndex =
  (faceIndex + 1) % ghostFaces.length;
 ghostMascot.src =
  ghostFaces[faceIndex].src;
 ghostBubble.innerText =
  ghostFaces[faceIndex].text;
 tanuMascot.src =
  tanuFaces[faceIndex].src;
 tanuBubble.innerText =
  tanuFaces[faceIndex].text;
}
function hasTwitchStatusTargets() {
 return Boolean(
  document.getElementById("liveBadge") ||
  document.getElementById("scheduleStatus") ||
  document.getElementById("twitchSwitchText")
 );
}
function startTwitchStatusPolling() {
 if (!hasTwitchStatusTargets()) return;
 checkLiveStatus();
 setInterval(() => {
  if (!document.hidden) checkLiveStatus();
 }, 60000);
}
function scheduleTwitchStatusPolling() {
 if (!hasTwitchStatusTargets()) return;
 const start = () => startTwitchStatusPolling();
 runAfterWindowLoad(() => {
  queueLowPriorityTask(start, 2600);
 }, 700);
}
scheduleTwitchStatusPolling();
function scheduleMascotRotation() {
 if (!ghostMascot || !tanuMascot || !ghostBubble || !tanuBubble) return;
 let timerId = null;
 const start = () => {
  if (timerId) return;
  timerId = setInterval(rotateMascots, 14000);
 };
 const area = document.querySelector(".mascot-area");
 const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if (prefersReducedMotion) return;
 if (!area || !("IntersectionObserver" in window)) {
  runAfterWindowLoad(() => queueLowPriorityTask(start, 3500), 900);
  return;
 }
 const observer = new IntersectionObserver((entries) => {
  if (!entries.some((entry) => entry.isIntersecting)) return;
  start();
  observer.disconnect();
 }, {
  rootMargin: "180px 0px",
  threshold: 0.01
 });
 observer.observe(area);
}
scheduleMascotRotation();
function getTodayKey() {
 const now = new Date();
 return [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, "0"),
  String(now.getDate()).padStart(2, "0")
 ].join("-");
}
const omikujiItems = [
 {
  fortune: "大吉",
  comment: "今日は流れが味方しやすい日。思いついたことを小さく動かすと、次のきっかけにつながりやすいよ。",
  stream: "初見さんとの会話が広がりやすい",
  game: "集中力が続きやすい。強気でOK",
  chat: "ひとことコメントが流れを作る"
 },
 {
  fortune: "中吉",
  comment: "派手な勝負より、いつものペースが強い日。無理に盛らず、自然体でいくと安定します。",
  stream: "いつもの空気を大事にすると吉",
  game: "深追いせず、区切りを作ると良い",
  chat: "あいさつから会話が伸びる"
 },
 {
  fortune: "小吉",
  comment: "小さいラッキーを拾える日。大きな成果を狙うより、少し整えるだけで十分です。",
  stream: "短めの雑談が効く",
  game: "準備運あり。設定確認が吉",
  chat: "軽いツッコミが刺さりやすい"
 },
 {
  fortune: "吉",
  comment: "目立つ出来事は少なくても、じわっと良い日。焦らず進めば、ちゃんと前に進めます。",
  stream: "落ち着いた配信が合う",
  game: "堅実プレイが安定",
  chat: "返事を丁寧にすると吉"
 },
 {
  fortune: "末吉",
  comment: "最初は重くても、後半に流れが戻りやすい日。うまくいかない時はいったん休憩が正解。",
  stream: "後半に空気が温まりやすい",
  game: "序盤のミスを引きずらない",
  chat: "聞き役に回ると流れが良くなる"
 },
 {
  fortune: "ぽん吉",
  comment: "細かいことは一回置いておく日。勢いで笑える瞬間が来たら、それが今日の当たりです。",
  stream: "ぽんで解決する場面あり",
  game: "ノリの良さが武器になる",
  chat: "短いコメントほど強い"
 },
 {
  fortune: "たぬ吉",
  comment: "たぬちゃんが見守る日。無理に前へ出るより、かわいく様子見してから動くと吉。",
  stream: "癒やし枠が強い",
  game: "待ってから動くと成功しやすい",
  chat: "やさしい一言が残りやすい"
 },
 {
  fortune: "幽霊吉",
  comment: "静かに存在感が出る日。目立たない一言や小ネタが、あとから効いてきます。",
  stream: "急な一言がウケる可能性あり",
  game: "隠密・奇襲・様子見が吉",
  chat: "ROMからの一言に運あり"
 },
 {
  fortune: "沼吉",
  comment: "ハマりすぎ注意の日。ただし、沼った先においしい展開があるかもしれません。撤退ラインだけ決めておくと安全。",
  stream: "沼展開はネタにすると吉",
  game: "連敗時はいったん水分補給",
  chat: "共感コメントが集まりやすい"
 },
 {
  fortune: "配信吉",
  comment: "配信まわりに運がある日。タイトル、音量、画面、ひとこと案内を整えると見やすさが上がります。",
  stream: "開始前チェックが大吉行動",
  game: "見せ場を作りやすい",
  chat: "固定コメントや案内が効く"
 },
 {
  fortune: "超大吉",
  comment: "かなりレアな当たり。今日は勢いを借りて、やりたいことを一つだけ前に進める日です。",
  stream: "見せ場が自然に生まれやすい",
  game: "勝負勘あり。大事な場面ほど落ち着く",
  chat: "ひとことが流れを変える",
  rare: true,
  weight: 1
 },
 {
  fortune: "伝説のぽん吉",
  comment: "細かい理屈を置いて、なぜか全部ぽんで通る日。見つけた人はかなり運がいいです。",
  stream: "謎の一体感が出る",
  game: "ミスすらネタに変わる",
  chat: "短文コメントが最強",
  rare: true,
  weight: 1
 },
 {
  fortune: "たぬ神",
  comment: "たぬちゃんが本気で見守っている日。焦らず、でも逃げずに動くと良い流れを拾えます。",
  stream: "癒やしと笑いが両方出る",
  game: "待ちからの反撃が強い",
  chat: "やさしいコメントが刺さる",
  rare: true,
  weight: 1
 },
 {
  fortune: "幽霊覚醒",
  comment: "見えてないところで運が動く日。静かな一言、急なひらめき、変な偶然を拾うと吉。",
  stream: "急な神展開に注意",
  game: "隠密・読み合い・奇襲が強い",
  chat: "ROM勢の一言にレア運あり",
  rare: true,
  weight: 1
 }
];
// Append only. The stored daily index and the shared catalogue id are different.
// 001–014 keep the definitions above. 015–018 stay in the members' secret room.
// [catalogue id, fortune, advice, friend, asset, accent, stream, game, chat]
const extraOmikuji = [
 ["fortune-019","大凶","忘れ物を確認してから出発しよう！","へろばら","herobara","#384869","開始前に音と画面をもう一度確認","回復アイテムを忘れずに","宛先を見てから送ろう"],
 ["fortune-020","ぴょこ吉","今日は新しいことに一つ挑戦すると吉！","ぴょこまめ","pyokomame","#608e45","初めての企画をちょっとお試し","行ったことのない道へ一歩","初コメは短い挨拶から"],
 ["fortune-021","へろばら吉","無理せずのんびり過ごすと吉！","へろばら","herobara","#bf9666","まったり雑談がよく似合う日","休憩を挟むと調子が戻る","返事は自分のペースで"],
 ["fortune-022","爆吉","思い切って笑うと吉！","ばくもち","bakumochi","#b33b37","思わぬハプニングが見どころに","珍プレーも笑って次へ","一緒に笑うと空気が弾む"],
 ["fortune-023","神回吉","今日の面白い瞬間を覚えておくと吉！","ごりまる","gorimaru","#d4a452","笑った場面の時刻をメモ","ここぞの一手を見逃さずに","好きな場面を言葉にしよう"],
 ["fortune-024","虹吉","いつもと違う色を選ぶと吉！","くるりん","kururin","#9274b5","小物の色を一つ変えてみよう","いつもと違う衣装で出発","好きな色の絵文字が話の種に"],
 ["fortune-025","星空吉","夜に空を眺めてみると吉！","ゆきぽん","yukipon","#384869","夜空の話で静かなひと息","夜の景色に寄り道してみよう","今日見た景色をひと言"],
 ["fortune-026","大福吉","温かい飲み物でひと息つくと吉！","もちゅ","mochu","#b6926a","飲み物を用意してのんびりと","一区切りで手を休めよう","ほっとする話題を一つ"],
 ["fortune-027","もふ吉","柔らかいものに触れると吉！","もふね","mofune","#c2778c","お気に入りの相棒と一緒に","かわいいおともに出番あり","推しの好きなところを教えて"],
 ["fortune-028","おやつ吉","好きなおやつでひと休みすると吉！","こめち","komechi","#d7a94e","おやつの話で会話が弾む","小休止のあとの一戦にツキ","地元のお菓子を紹介しよう"],
 ["fortune-029","焼肉吉","ご飯を楽しむ時間を作ると吉！","ごりまる","gorimaru","#b33b37","今日のごはんが話題の主役","腹ごしらえしてから強敵へ","好きな部位を挙げてみよう"],
 ["fortune-030","ラーメン吉","熱いものはゆっくり食べると吉！","くまこむぎ","kumakomugi","#c77841","麺の好みで意外な仲間を発見","焦らず一手ずつ進めよう","おすすめの一杯をひと言"],
 ["fortune-031","お昼寝吉","眠いときは短く休むと吉！","つむねむ","tsumunemu","#426c9e","元気な時間を選んで楽しもう","眠くなったらセーブを忘れずに","無理せず「またね」でひと休み"],
 ["fortune-032","夜更かし吉","寝る前に時間を確認しよう！","からすん","karasun","#384869","終わりの時間を先に決めよう","あと一戦の前に時計を確認","眠る前の挨拶にツキ"],
 ["fortune-033","爆笑吉","面白かったことを話すと吉！","ばくもち","bakumochi","#c77841","面白かった話を一つ用意","失敗談が次の作戦のヒントに","笑ったポイントを伝えよう"],
 ["fortune-034","平和吉","争わず穏やかに過ごすと吉！","ぷかり","pukari","#5598b3","ゆったりした話題が好評","仲間との協力が実を結ぶ","意見が違ったらひと呼吸"],
 ["fortune-035","友情吉","友達に挨拶してみると吉！","こんちゃん","kon","#c77841","いつもの仲間にも一声を","二人で役割を決めると有利","久しぶりの挨拶も大歓迎"],
 ["fortune-036","応援吉","頑張る人に一言送ると吉！","たぬちゃん","tanu","#b33b37","頑張った場面をみんなで称えよう","味方の援護で流れを変えよう","「ナイス！」が次の力に"],
 ["fortune-037","集中吉","一つずつ片付けると吉！","ねじろ","nejiro","#426c9e","話したいことを一つに絞ろう","目の前の目標から順番に","短い質問で会話が深まる"],
 ["fortune-038","反射神経吉","慌てず深呼吸してから動くと吉！","ぱたりん","patarin","#d7a94e","ひと呼吸置いた返しが光る","相手の動き出しをよく見よう","早さより読みやすさを大切に"],
 ["fortune-039","逆転吉","失敗したら方法を変えてみると吉！","おにころ","onikoro","#b33b37","予定外の展開を楽しもう","装備を変えると突破口が開く","別の見方をそっと提案"],
 ["fortune-040","お散歩吉","少し外を歩くと吉！","ぽてる","poteru","#608e45","散歩で見つけた小話が活躍","寄り道で思わぬ発見がありそう","散歩で見かけた花をひと言"],
 ["fortune-041","温泉吉","ゆっくりお風呂に入ると吉！","かもぷに","kamopuni","#5598b3","肩の力を抜いた雑談が吉","疲れたら拠点でひと休み","おすすめの休み方を教えて"],
 ["fortune-042","晴天吉","日光を浴びて気分転換すると吉！","はすころ","hasukoro","#d7a94e","明るい挨拶で気持ちよく開始","広い場所で視界を確保","晴れやかなひと言が喜ばれる"],
 ["fortune-043","桜吉","きれいな景色を探してみると吉！","くまこむぎ","kumakomugi","#c2778c","季節の話で会話が花開く","お気に入りの景色を写真に","最近見つけた小さな春をひと言"],
 ["fortune-044","迷子吉","出かける前に道を確認しよう！","もぐりん","mogurin","#8f6a4a","話がそれたらお題に戻ろう","地図で目印を決めてから出発","マップ名を添えて質問しよう"],
 ["fortune-045","寝坊吉","目覚ましを確認しておくと吉！","つむねむ","tsumunemu","#426c9e","予定の時刻をもう一度確認","遊ぶ前にタイマーをセット","途中参加も気軽に挨拶を"],
 ["fortune-046","空回り吉","頑張りすぎたら力を抜こう！","へろばら","herobara","#bf9666","無理に盛り上げず間を楽しもう","一度立ち止まると道が見える","言葉に迷ったら短く素直に"],
 ["fortune-047","ドタバタ吉","急ぐ時ほど足元に気をつけよう！","ぱたりん","patarin","#c77841","慌てたらまず深呼吸","足元の仕掛けをよく見よう","連投を控えて一つずつ"],
 ["fortune-048","うっかり吉","送信前にもう一度読み返そう！","くるりん","kururin","#d7a94e","タイトルの誤字をチェック","決定前に選んだ項目を確認","名前と変換を見直そう"],
 ["fortune-049","宇宙吉","気になったことを調べると吉！","ぷくじら","pukujira","#384869","素朴な疑問が新しい話題に","図鑑で気になるものを調べよう","「どうして？」から話が広がる"],
 ["fortune-050","柚胡椒大明神吉","好きなことを全力で楽しむと吉！","たぬちゃん","tanu","#d4a452","大好きな企画を思い切り楽しもう","得意技を披露する好機","とっておきの推しを語ろう"]
].map(([catalogueId,fortune,comment,character,art,accent,stream,game,chat]) =>
 ({catalogueId,fortune,comment,character,art,accent,stream,game,chat}));
omikujiItems.push(...extraOmikuji);
const dailyPool = {ordinary:50,rare:21,count:46};

function fortunePortrait(container,item){
 const img = document.createElement("img");
 img.alt = ""; img.width = 120; img.height = 120;
 img.loading = "lazy"; img.decoding = "async"; img.fetchPriority = "low";
 img.addEventListener("error", () => {img.hidden = true}, {once:true});
 img.src = "/assets/fortune-50/" + item.art + ".webp";
 const person = document.createElement("span");
 person.textContent = item.character;
 container.replaceChildren(img,person);
}
function showOmikujiFriend(item){
 const face = document.getElementById("fortuneFace");
 const host = document.getElementById("fortuneFriend");
 if (!face || !host) return;
 face.classList.toggle("fortune-ticket",!!item?.art);
 host.hidden = !item?.art;
 if (host.hidden) {
  host.replaceChildren();
  face.style.removeProperty("--ticket-ink");
  return;
 }
 face.style.setProperty("--ticket-ink",item.accent);
 fortunePortrait(host,item);
}
function showOmikujiResult(item) {
 const ready = document.getElementById("omikujiReady");
 const result = document.getElementById("omikujiResult");
 const fortune = document.getElementById("omikujiFortune");
 const comment = document.getElementById("omikujiComment");
 const stream = document.getElementById("omikujiStream");
 const game = document.getElementById("omikujiGame");
 const chat = document.getElementById("omikujiChat");
 if (ready) ready.hidden = true;
 if (result) {
  result.hidden = false;
  result.classList.toggle("is-rare-result", Boolean(item.rare));
 }
 showOmikujiFriend(item);
 if (fortune) fortune.textContent = item.fortune;
 if (comment) comment.textContent = item.comment;
 if (stream) stream.textContent = item.stream;
 if (game) game.textContent = item.game;
 if (chat) chat.textContent = item.chat;
}
const SITE_SHARE_URL = "https://yuzukosyo.pages.dev/";
function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 99) {
 const rawText = String(text || "");
 const paragraphs = rawText.split(/\n+/);
 let lines = [];
 paragraphs.forEach((paragraph) => {
  let line = "";
  Array.from(paragraph).forEach((char) => {
   const testLine = line + char;
   if (ctx.measureText(testLine).width > maxWidth && line) {
    lines.push(line);
    line = char;
   } else {
    line = testLine;
   }
  });
  if (line) lines.push(line);
 });
 if (lines.length > maxLines) {
  lines = lines.slice(0, maxLines);
  lines[maxLines - 1] = `${lines[maxLines - 1].replace(/…$/,"")}…`;
 }
 lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
 return y + lines.length * lineHeight;
}
function canvasToPngBlob(canvas) {
 return new Promise((resolve) => {
  canvas.toBlob((blob) => resolve(blob), "image/png");
 });
}
function downloadBlobFile(blob, filename) {
 if (!blob) return;
 const url = URL.createObjectURL(blob);
 const link = document.createElement("a");
 link.href = url;
 link.download = filename;
 document.body.appendChild(link);
 link.click();
 link.remove();
 window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}
function openXShareText(text) {
 const shareText = `${text}\n\n#柚胡椒の秘密基地\n${SITE_SHARE_URL}`;
 const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
 window.open(url, "_blank", "noopener,noreferrer");
}
async function shareOrDownloadImage(blob, filename, text, title) {
 if (!blob) return;
 const file = new File([blob], filename, { type: "image/png" });
 const shareData = {
  title: title || "柚胡椒の秘密基地",
  text: `${text}\n\n#柚胡椒の秘密基地\n${SITE_SHARE_URL}`,
  files: [file]
 };
 try {
  if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
   await navigator.share(shareData);
   return;
  }
 } catch (error) {
 }
 downloadBlobFile(blob, filename);
 openXShareText(`${text}\n\n画像を保存したので、投稿画面で添付してね。`);
}
async function shareImageOnly(blob, filename, text, title) {
 if (!blob) return false;
 const file = new File([blob], filename, { type: "image/png" });
 const shareText = `${text}\n\n#柚胡椒の秘密基地\n${SITE_SHARE_URL}`;
 try {
  if (navigator.share) {
   if (!navigator.canShare || navigator.canShare({ files: [file] })) {
    await navigator.share({
     title: title || "柚胡椒の秘密基地",
     text: shareText,
     files: [file]
    });
    return true;
   }
   await navigator.share({
    title: title || "柚胡椒の秘密基地",
    text: shareText,
    url: SITE_SHARE_URL
   });
   return true;
  }
 } catch (error) {
  return false;
 }
 window.alert("このブラウザでは共有画面を開けません。下の保存ボタンから画像を保存して投稿してください。");
 return false;
}
function pickWeightedOmikujiIndex() {
 // The 4 rare results retain the original chance of 1 in 104 each.
 const {ordinary,rare,count}=dailyPool;
 const slot=Math.floor(Math.random()*((count-4)*ordinary+4*rare));
 const rareStart=10*ordinary,extraStart=rareStart+4*rare;
 if(slot<rareStart)return Math.floor(slot/ordinary);
 if(slot<extraStart)return 10+Math.floor((slot-rareStart)/rare);
 return 14+Math.floor((slot-extraStart)/ordinary);
}
const OMIKUJI_HISTORY_STORAGE_KEY = "yuzukosyoOmikujiHistoryV1";
const OMIKUJI_DAILY_STORAGE_KEY = "yuzukosyoDailyOmikuji";
const OMIKUJI_HISTORY_MAX_ENTRIES = 730;
function getOmikujiItemByIndex(index) {
 return Number.isInteger(index) && omikujiItems[index] ? omikujiItems[index] : null;
}
function sanitizeOmikujiHistoryEntry(entry) {
 if (!entry || typeof entry !== "object") return null;
 const date = String(entry.date || "").trim();
 if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
 const parsed = parseDateKeyToLocalDate(date);
 if (!parsed || formatDateKeyFromDate(parsed) !== date) return null;
 const index = Number(entry.index);
 const item = getOmikujiItemByIndex(index);
 if (!item) return null;
 return {
  date,
  index,
  fortune: String(entry.fortune || item.fortune || "-"),
  comment: String(entry.comment || item.comment || "-"),
  stream: String(entry.stream || item.stream || "-"),
  game: String(entry.game || item.game || "-"),
  chat: String(entry.chat || item.chat || "-"),
  rare: Boolean(entry.rare || item.rare),
  savedAt: String(entry.savedAt || new Date().toISOString())
 };
}
function mergeOmikujiHistoryEntries(entries) {
 const map = new Map();
 (Array.isArray(entries) ? entries : []).forEach((entry) => {
  const normalized = sanitizeOmikujiHistoryEntry(entry);
  if (!normalized) return;
  const current = map.get(normalized.date);
  if (!current || String(normalized.savedAt || "") >= String(current.savedAt || "")) {
   map.set(normalized.date, normalized);
  }
 });
 return Array.from(map.values())
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, OMIKUJI_HISTORY_MAX_ENTRIES);
}
function loadOmikujiHistory() {
 try {
  const raw = JSON.parse(localStorage.getItem(OMIKUJI_HISTORY_STORAGE_KEY) || "[]");
  return mergeOmikujiHistoryEntries(raw);
 } catch (error) {
  return [];
 }
}
function saveOmikujiHistory(entries) {
 try {
  localStorage.setItem(OMIKUJI_HISTORY_STORAGE_KEY, JSON.stringify(mergeOmikujiHistoryEntries(entries)));
 } catch (error) {
 }
}
function getOmikujiHistoryEntryForDate(dateKey) {
 const key = String(dateKey || "");
 return loadOmikujiHistory().find((entry) => entry.date === key) || null;
}
function getStoredDailyOmikujiIndex(dateKey) {
 try {
  const saved = JSON.parse(localStorage.getItem(OMIKUJI_DAILY_STORAGE_KEY) || "null");
  if (
   saved &&
   saved.date === dateKey &&
   Number.isInteger(saved.index) &&
   omikujiItems[saved.index]
  ) {
   return saved.index;
  }
 } catch (error) {
 }
 return null;
}
function saveDailyOmikujiRecord(dateKey, index) {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || "")) || !getOmikujiItemByIndex(index)) return false;
 try {
  localStorage.setItem(OMIKUJI_DAILY_STORAGE_KEY, JSON.stringify({
   date: dateKey,
   index
  }));
  return true;
 } catch (error) {
  return false;
 }
}
function getDailyOmikujiIndexForDate(dateKey) {
 const storedIndex = getStoredDailyOmikujiIndex(dateKey);
 if (Number.isInteger(storedIndex)) return storedIndex;
 const historyEntry = getOmikujiHistoryEntryForDate(dateKey);
 if (historyEntry && getOmikujiItemByIndex(historyEntry.index)) {
  saveDailyOmikujiRecord(dateKey, historyEntry.index);
  return historyEntry.index;
 }
 return null;
}
function lockDailyOmikujiButton(button, index) {
 const item = getOmikujiItemByIndex(index);
 if (!button || !item) return false;
 showOmikujiResult(item);
 button.textContent = "今日はもう引いたよ";
 button.classList.add("omikuji-button-done");
 button.disabled = true;
 button.setAttribute("aria-disabled", "true");
 updateOmikujiShareButtonState();
 return true;
}
function refreshDailyOmikujiStateFromHistory() {
 window.yuzuFortunes?.local();
}
function recordOmikujiHistory(dateKey, index) {
 const item = getOmikujiItemByIndex(index);
 if (!item || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ""))) return;
 const entry = {
  date: dateKey,
  index,
  fortune: item.fortune,
  comment: item.comment,
  stream: item.stream,
  game: item.game,
  chat: item.chat,
  rare: Boolean(item.rare),
  savedAt: new Date().toISOString()
 };
 saveOmikujiHistory([entry, ...loadOmikujiHistory().filter((item) => item.date !== dateKey)]);
}
function formatDateKeyWithWeekdayJa(dateKey) {
 const date = parseDateKeyToLocalDate(dateKey);
 if (!date) return String(dateKey || "");
 const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
 return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}
function renderOmikujiHistoryList(entries, end=entries.length, secret=false, start=0) {
 const list = document.getElementById("omikujiHistoryList");
 const empty = document.getElementById("omikujiHistoryEmpty");
 const total = document.getElementById("omikujiHistoryTotal");
 const rareTotal = document.getElementById("omikujiHistoryRareTotal");
 const latest = document.getElementById("omikujiHistoryLatest");
 if (total) total.textContent = String(entries.length);
 if (rareTotal) rareTotal.textContent = String(entries.filter((entry) => entry.rare).length);
 if (latest) latest.textContent = entries[0] ? formatDateKeyWithWeekdayJa(entries[0].date) : "まだなし";
 if (!list) return;
 if (!start) list.replaceChildren();
 if (!entries.length) {
  if (empty) empty.hidden = false;
  return;
 }
 if (empty) empty.hidden = true;
 entries.slice(start,end).forEach(entry => {
  const details = document.createElement("details");
  details.className = "omikuji-history-item";
  const summary = document.createElement("summary");
  const dateSpan = document.createElement("span");
  dateSpan.className = "omikuji-history-date";
  dateSpan.textContent = formatDateKeyWithWeekdayJa(entry.date);
  const fortuneSpan = document.createElement("strong");
  fortuneSpan.className = entry.rare ? "omikuji-history-fortune is-rare" : "omikuji-history-fortune";
  fortuneSpan.textContent = entry.fortune;
  summary.append(dateSpan, fortuneSpan);
  const body = document.createElement("div");
  body.className = "omikuji-history-body";
  const comment = document.createElement("p");
  comment.className = "omikuji-history-comment";
  comment.textContent = entry.comment;
  const dl = document.createElement("dl");
  dl.className = "omikuji-history-detail";
  [["配信運", entry.stream], ["ゲーム運", entry.game], ["コメント運", entry.chat]].forEach(([label, value]) => {
   const row = document.createElement("div");
   const dt = document.createElement("dt");
   const dd = document.createElement("dd");
   dt.textContent = label;
   dd.textContent = value;
   row.append(dt, dd);
   dl.appendChild(row);
  });
  // A restored device entry can supply text, never an image path.
  const friend = !secret && (Number.isInteger(entry.index)
   ? getOmikujiItemByIndex(entry.index) : entry);
  if (friend?.art) {
   details.addEventListener("toggle",function reveal(){
    if (!details.open) return;
    details.removeEventListener("toggle",reveal);
    const figure = document.createElement("div");
    figure.className = "fortune-memory";
    figure.style.setProperty("--ticket-ink",friend.accent);
    fortunePortrait(figure,friend);
    body.prepend(figure);
   });
  }
  body.append(comment);
  if(!secret)body.append(dl);
  details.append(summary, body);
  list.appendChild(details);
 });
}
function setupOmikujiHistoryPage() {
 if(document.getElementById("omikujiHistoryList"))window.yuzuFortunes?.local();
}
function createOmikujiBackupData(entries) {
 const months = {};
 mergeOmikujiHistoryEntries(entries).forEach((entry) => {
  const match = /^(\d{4}-\d{2})-(\d{2})$/.exec(entry.date);
  if (!match) return;
  const monthKey = match[1];
  const day = String(Number(match[2]));
  if (!months[monthKey]) months[monthKey] = {};
  months[monthKey][day] = entry.index;
 });
 return {
  v: 1,
  months
 };
}
function expandOmikujiBackupData(data) {
 const source = data && data.omikuji ? data.omikuji : data;
 if (!source || typeof source !== "object") return [];
 if (Array.isArray(source.entries)) return mergeOmikujiHistoryEntries(source.entries);
 const months = source.months && typeof source.months === "object" ? source.months : null;
 if (!months) return [];
 const entries = [];
 Object.keys(months).forEach((monthKey) => {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
  const days = months[monthKey];
  if (!days || typeof days !== "object") return;
  Object.keys(days).forEach((dayKey) => {
   const day = Number(dayKey);
   const index = Number(days[dayKey]);
   if (!Number.isInteger(day) || day < 1 || day > 31 || !getOmikujiItemByIndex(index)) return;
   const date = `${monthKey}-${String(day).padStart(2, "0")}`;
   const parsed = parseDateKeyToLocalDate(date);
   if (!parsed || formatDateKeyFromDate(parsed) !== date) return;
   const item = getOmikujiItemByIndex(index);
   entries.push({
    date,
    index,
    fortune: item.fortune,
    comment: item.comment,
    stream: item.stream,
    game: item.game,
    chat: item.chat,
    rare: Boolean(item.rare),
    savedAt: new Date().toISOString()
   });
  });
 });
 return mergeOmikujiHistoryEntries(entries);
}

async function fortuneImageForSave(item) {
 const img = document.querySelector("#fortuneFriend img");
 if (!img || img.hidden || img.getAttribute("src") !== "/assets/fortune-50/"+item.art+".webp") return null;
 if (!img.complete) {
  img.loading = "eager";
  try { await img.decode(); } catch { return null; }
 }
 return img.naturalWidth && img.isConnected ? img : null;
}
function createOmikujiShareCanvas(item,portrait=null) {
 const scale = 2;
 const width = 980;
 const height = 1180;
 const canvas = document.createElement("canvas");
 canvas.width = width * scale;
 canvas.height = height * scale;
 const ctx = canvas.getContext("2d");
 if (!ctx) return null;
 ctx.scale(scale, scale);
 const bg = ctx.createLinearGradient(0, 0, width, height);
 bg.addColorStop(0, "#160726");
 bg.addColorStop(0.52, "#0b0314");
 bg.addColorStop(1, "#21071f");
 ctx.fillStyle = bg;
 ctx.fillRect(0, 0, width, height);
 ctx.fillStyle = "rgba(168,85,247,.26)";
 ctx.beginPath();
 ctx.arc(120, 120, 190, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "rgba(112,214,255,.16)";
 ctx.beginPath();
 ctx.arc(840, 180, 210, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "rgba(250,204,21,.10)";
 ctx.beginPath();
 ctx.arc(490, 1040, 260, 0, Math.PI * 2);
 ctx.fill();
 ctx.strokeStyle = "rgba(216,180,254,.62)";
 ctx.lineWidth = 3;
 drawRoundedRect(ctx, 46, 46, width - 92, height - 92, 38);
 ctx.stroke();
 ctx.textAlign = "center";
 ctx.shadowColor = "rgba(168,85,247,.85)";
 ctx.shadowBlur = 18;
 ctx.fillStyle = "#f7ecff";
 ctx.font = "900 34px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillText("🔮 今日の柚胡椒くじ", width / 2, 118);
 ctx.shadowBlur = 0;
 ctx.font = "800 20px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillStyle = "rgba(237,225,255,.76)";
 ctx.fillText(formatDateJa(new Date()), width / 2, 156);
 ctx.fillStyle = item && item.rare ? "rgba(250,204,21,.18)" : "rgba(112,214,255,.13)";
 ctx.strokeStyle = item && item.rare ? "rgba(250,204,21,.62)" : "rgba(112,214,255,.52)";
 ctx.lineWidth = 2;
 drawRoundedRect(ctx, 105, 210, width - 210, 190, 28);
 ctx.fill();
 ctx.stroke();
 ctx.shadowColor = item && item.rare ? "rgba(250,204,21,.82)" : "rgba(112,214,255,.78)";
 ctx.shadowBlur = 20;
 ctx.fillStyle = "#ffffff";
 ctx.font = "900 58px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 if (item.art) {
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff3d7";
  ctx.strokeStyle = item.accent;
  ctx.lineWidth = 6;
  drawRoundedRect(ctx,105,210,width-210,190,28);
  ctx.fill();
  ctx.stroke();
  if (portrait) ctx.drawImage(portrait,135,224,162,162);
  const mid = portrait ? 565 : width / 2;
  ctx.fillStyle = "#492913";
  ctx.fillText(item.fortune,mid,305,portrait ? 524 : 680);
  ctx.font = "800 26px -apple-system,BlinkMacSystemFont,'Hiragino Sans','Noto Sans JP',sans-serif";
  ctx.fillText(item.character + " のお告げ",mid,357);
  ctx.restore();
 } else ctx.fillText(item.fortune || "-", width / 2, 322);
 ctx.shadowBlur = 0;
 ctx.textAlign = "left";
 ctx.fillStyle = "#f7ecff";
 ctx.font = "900 28px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 let y = 470;
 ctx.fillText("ひとこと", 120, y);
 ctx.font = "800 25px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillStyle = "rgba(245,234,255,.94)";
 y = wrapCanvasText(ctx, item.comment || "-", 120, y + 48, width - 240, 38, 5) + 34;
 const rows = [
  ["配信運", item.stream || "-"],
  ["ゲーム運", item.game || "-"],
  ["コメント運", item.chat || "-"]
 ];
 rows.forEach(([label, value]) => {
  ctx.fillStyle = "rgba(10,4,20,.70)";
  ctx.strokeStyle = "rgba(216,180,254,.34)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 120, y, width - 240, 82, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#d8f3ff";
  ctx.font = "900 22px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
  ctx.fillText(label, 150, y + 51);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 25px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
  wrapCanvasText(ctx, value, 310, y + 51, width - 460, 30, 1);
  y += 102;
 });
 ctx.textAlign = "center";
 ctx.fillStyle = "rgba(237,225,255,.78)";
 ctx.font = "800 22px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillText("柚胡椒の秘密基地", width / 2, height - 122);
 ctx.fillStyle = "#d8b4fe";
 ctx.font = "900 24px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillText(SITE_SHARE_URL, width / 2, height - 84);
 return canvas;
}
function getTodayOmikujiItem() {
 return window.yuzuFortunes?.current()||null;
}
function updateOmikujiShareButtonState() {
 const shareButton = document.getElementById("omikujiShareButton");
 const saveButton = document.getElementById("omikujiSaveButton");
 const item = getTodayOmikujiItem();
 const disabled = !item;
 if (shareButton) {
  shareButton.disabled = disabled;
  shareButton.setAttribute("aria-disabled", disabled ? "true" : "false");
  shareButton.textContent = disabled ? "柚胡椒くじ後にSNS投稿できます" : "柚胡椒くじ画像をSNSに投稿 →";
 }
 if (saveButton) {
  saveButton.disabled = disabled;
  saveButton.setAttribute("aria-disabled", disabled ? "true" : "false");
  saveButton.textContent = disabled ? "柚胡椒くじ後に画像保存できます" : "柚胡椒くじ画像を保存 →";
 }
}
function setupOmikujiShareButton() {
 const shareButton = document.getElementById("omikujiShareButton");
 if (!shareButton) return;
 updateOmikujiShareButtonState();
 shareButton.addEventListener("click", async () => {
  const item = getTodayOmikujiItem();
  if (!item) {
   updateOmikujiShareButtonState();
   return;
  }
  const requestVersion = window.yuzuFortunes.version();
  const photo = item.art ? await fortuneImageForSave(item) : null;
  if(requestVersion !== window.yuzuFortunes.version() || item !== getTodayOmikujiItem())return;
  const canvas = createOmikujiShareCanvas(item,photo);
  const blob = canvas ? await canvasToPngBlob(canvas) : null;
  if(requestVersion !== window.yuzuFortunes.version() || item !== getTodayOmikujiItem())return;
  await shareImageOnly(
   blob,
   `yuzukosyo-omikuji-${window.yuzuFortunes.day()}.png`,
   `今日の柚胡椒くじを引いたよ！\n運勢：${item.fortune}\n配信運：${item.stream}\nゲーム運：${item.game}\nコメント運：${item.chat}`,
   "今日の柚胡椒くじ"
  );
 });
}
function setupOmikujiSaveButton() {
 const saveButton = document.getElementById("omikujiSaveButton");
 if (!saveButton) return;
 updateOmikujiShareButtonState();
 saveButton.addEventListener("click", async () => {
  const item = getTodayOmikujiItem();
  if (!item) {
   updateOmikujiShareButtonState();
   return;
  }
  const requestVersion = window.yuzuFortunes.version();
  const photo = item.art ? await fortuneImageForSave(item) : null;
  if(requestVersion !== window.yuzuFortunes.version() || item !== getTodayOmikujiItem())return;
  const canvas = createOmikujiShareCanvas(item,photo);
  const blob = canvas ? await canvasToPngBlob(canvas) : null;
  if(requestVersion !== window.yuzuFortunes.version() || item !== getTodayOmikujiItem())return;
  downloadBlobFile(blob, `yuzukosyo-omikuji-${window.yuzuFortunes.day()}.png`);
 });
}
const VISIT_STAMP_STORAGE_KEY = "yuzukosyoVisitStampsV1";
const VISIT_STAMP_BACKUP_PARAM = "stampBackup";
const VISIT_STAMP_HISTORY_MONTHS = 24;
const SECRET_ROOM_UNLOCK_DAYS = 20;
const SECRET_REWARD_TIERS = [20, 40, 60, 80, 100];
function parseDateKeyToLocalDate(dateKey) {
 const parts = String(dateKey).split("-").map(Number);
 if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
 return new Date(parts[0], parts[1] - 1, parts[2]);
}
function formatDateKeyFromDate(date) {
 return [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0")
 ].join("-");
}
function addDays(date, offset) {
 const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
 next.setDate(next.getDate() + offset);
 return next;
}
function addMonths(date, offset) {
 return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}
function getVisitStampRetentionStartDate(today = new Date()) {
 const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
 return addMonths(currentMonth, -(VISIT_STAMP_HISTORY_MONTHS - 1));
}
function getVisitStampRetentionRange(today = new Date()) {
 const startDate = getVisitStampRetentionStartDate(today);
 const endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
 const nextExpiryDate = addMonths(new Date(today.getFullYear(), today.getMonth(), 1), 1);
 return { startDate, endDate, nextExpiryDate };
}
// Guest stamps use the same calendar as the existing account and visit receipts.
function visitDayKey() {
 return new Date(Date.now()+9*3600000).toISOString().slice(0,10);
}
function pruneVisitStampDatesToRetention(dates, today = parseDateKeyToLocalDate(visitDayKey())) {
 const { startDate, endDate } = getVisitStampRetentionRange(today);
 const startKey = formatDateKeyFromDate(startDate);
 const endKey = formatDateKeyFromDate(endDate);
 return Array.from(new Set(dates.filter((dateKey) => dateKey >= startKey && dateKey <= endKey))).sort();
}
function formatYearMonthJa(date) {
 return `${date.getFullYear()}年${date.getMonth() + 1}月`;
}
function formatDateJa(date) {
 return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}
function loadVisitStampDates() {
 if(window.yuzuRecord)return window.yuzuRecord.days.slice();
 return deviceVisitDays();
}
function deviceVisitDays() {
 try {
  const raw = JSON.parse(localStorage.getItem(VISIT_STAMP_STORAGE_KEY) || "[]");
  if (!Array.isArray(raw)) return [];
  const validDates = Array.from(new Set(raw.filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(String(item))))).sort();
  return pruneVisitStampDatesToRetention(validDates);
 } catch (error) {
  return [];
 }
}
function saveVisitStampDates(dates) {
 try {
  localStorage.setItem(VISIT_STAMP_STORAGE_KEY, JSON.stringify(pruneVisitStampDatesToRetention(dates)));
 } catch (error) {
 }
}
function createVisitStampBackupData(dates) {
 const months = {};
 pruneVisitStampDatesToRetention(dates).forEach((dateKey) => {
  const match = /^(\d{4}-\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return;
  const monthKey = match[1];
  const day = Number(match[2]);
  if (!Number.isInteger(day) || day < 1 || day > 31) return;
  months[monthKey] = (months[monthKey] || 0) + Math.pow(2, day - 1);
 });
 return {
  v: 1,
  createdAt: new Date().toISOString(),
  months
 };
}
function expandVisitStampBackupData(data) {
 if (!data || typeof data !== "object") return [];
 if (Array.isArray(data.dates)) {
  return pruneVisitStampDatesToRetention(data.dates.filter((dateKey) => /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey))));
 }
 const months = data.months && typeof data.months === "object" ? data.months : null;
 if (!months) return [];
 const dates = [];
 Object.keys(months).forEach((monthKey) => {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
  const mask = Number(months[monthKey]);
  if (!Number.isFinite(mask) || mask <= 0) return;
  for (let day = 1; day <= 31; day += 1) {
   const flag = Math.pow(2, day - 1);
   if (Math.floor(mask / flag) % 2 !== 1) continue;
   const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
   const parsed = parseDateKeyToLocalDate(dateKey);
   if (!parsed || formatDateKeyFromDate(parsed) !== dateKey) continue;
   dates.push(dateKey);
  }
 });
 return pruneVisitStampDatesToRetention(dates);
}
function encodeVisitStampBackupPayload(dates, omikujiEntries = loadOmikujiHistory()) {
 try {
  const data = createVisitStampBackupData(dates);
  data.v = 2;
  data.omikuji = createOmikujiBackupData(omikujiEntries);
  const json = JSON.stringify(data);
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
 } catch (error) {
  return "";
 }
}
function decodeVisitStampBackupBundle(payload) {
 try {
  const normalized = String(payload || "").trim().replace(/-/g, "+").replace(/_/g, "/");
  if (!normalized) return { dates: [], omikujiEntries: [] };
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const data = JSON.parse(atob(padded));
  return {
   dates: expandVisitStampBackupData(data),
   omikujiEntries: expandOmikujiBackupData(data)
  };
 } catch (error) {
  return { dates: [], omikujiEntries: [] };
 }
}
function decodeVisitStampBackupPayload(payload) {
 return decodeVisitStampBackupBundle(payload).dates;
}
function buildVisitStampBackupUrl() {
 const payload = encodeVisitStampBackupPayload(deviceVisitDays(), loadOmikujiHistory());
 if (!payload) return "";
 const url = new URL(window.location.href);
 url.searchParams.delete(VISIT_STAMP_BACKUP_PARAM);
 url.hash = "";
 return `${url.origin}${url.pathname}${url.search}#${VISIT_STAMP_BACKUP_PARAM}=${encodeURIComponent(payload)}`;
}
function getVisitStampBackupPayloadFromLocation() {
 try {
  const url = new URL(window.location.href);
  const queryPayload = url.searchParams.get(VISIT_STAMP_BACKUP_PARAM);
  if (queryPayload) return queryPayload;
  const hash = (window.location.hash || "").replace(/^#/, "");
  if (!hash) return "";
  if (hash.startsWith(`${VISIT_STAMP_BACKUP_PARAM}=`)) {
   return decodeURIComponent(hash.slice(VISIT_STAMP_BACKUP_PARAM.length + 1));
  }
  const hashParams = new URLSearchParams(hash);
  return hashParams.get(VISIT_STAMP_BACKUP_PARAM) || "";
 } catch (error) {
  return "";
 }
}
function clearVisitStampBackupFromUrl() {
 try {
  const url = new URL(window.location.href);
  url.searchParams.delete(VISIT_STAMP_BACKUP_PARAM);
  const hash = (url.hash || "").replace(/^#/, "");
  if (hash.startsWith(`${VISIT_STAMP_BACKUP_PARAM}=`)) {
   url.hash = "";
  } else if (hash) {
   const hashParams = new URLSearchParams(hash);
   if (hashParams.has(VISIT_STAMP_BACKUP_PARAM)) {
    hashParams.delete(VISIT_STAMP_BACKUP_PARAM);
    const nextHash = hashParams.toString();
    url.hash = nextHash ? `#${nextHash}` : "";
   }
  }
  if (history.replaceState) {
   history.replaceState(null, document.title, `${url.pathname}${url.search}${url.hash}`);
  }
 } catch (error) {
 }
}
let visitStampBackupProcessed = false;
function processVisitStampBackupFromLocation() {
 if (visitStampBackupProcessed) return false;
 const payload = getVisitStampBackupPayloadFromLocation();
 if (!payload) return false;
 visitStampBackupProcessed = true;
 const backupBundle = decodeVisitStampBackupBundle(payload);
 const backupDates = backupBundle.dates;
 const backupOmikujiEntries = backupBundle.omikujiEntries;
 if (!backupDates.length && !backupOmikujiEntries.length) {
  window.alert("復元リンクを読み取れませんでした。リンクが途中で切れている可能性があります。");
  clearVisitStampBackupFromUrl();
  return false;
 }
 const currentDates = deviceVisitDays();
 const mergedDates = pruneVisitStampDatesToRetention([...currentDates, ...backupDates]);
 const addedStampCount = Math.max(0, mergedDates.length - currentDates.length);
 const currentOmikujiEntries = loadOmikujiHistory();
 const currentOmikujiDateSet = new Set(currentOmikujiEntries.map((entry) => entry.date));
 const mergedOmikujiEntries = mergeOmikujiHistoryEntries([...currentOmikujiEntries, ...backupOmikujiEntries]);
 const addedOmikujiCount = mergedOmikujiEntries.filter((entry) => !currentOmikujiDateSet.has(entry.date)).length;
 const message = [
  "復元リンクが見つかりました。",
  `来場スタンプ：${backupDates.length}日分 / 新しく戻せる分 ${addedStampCount}日分`,
  `柚胡椒くじ履歴：${backupOmikujiEntries.length}件 / 新しく戻せる分 ${addedOmikujiCount}件`,
  "今のデータと合体して復元しますか？"
 ].join("\n");
 if (!window.confirm(message)) return false;
 if (mergedDates.length) saveVisitStampDates(mergedDates);
 if (mergedOmikujiEntries.length) saveOmikujiHistory(mergedOmikujiEntries);
 const todayOmikujiEntry = mergedOmikujiEntries.find((entry) => entry.date === getTodayKey());
 if (todayOmikujiEntry && getOmikujiItemByIndex(todayOmikujiEntry.index)) {
  saveDailyOmikujiRecord(todayOmikujiEntry.date, todayOmikujiEntry.index);
  refreshDailyOmikujiStateFromHistory();
 }
 clearVisitStampBackupFromUrl();
 window.alert(`復元しました。\n来場スタンプ：${mergedDates.length}日分\n柚胡椒くじ履歴：${mergedOmikujiEntries.length}件`);
 return true;
}

async function copyTextToClipboard(text) {
 if (navigator.clipboard && window.isSecureContext) {
  await navigator.clipboard.writeText(text);
  return true;
 }
 const textarea = document.createElement("textarea");
 textarea.value = text;
 textarea.setAttribute("readonly", "readonly");
 textarea.style.position = "fixed";
 textarea.style.left = "-9999px";
 textarea.style.top = "0";
 document.body.appendChild(textarea);
 textarea.focus();
 textarea.select();
 const copied = document.execCommand("copy");
 textarea.remove();
 if (!copied) throw new Error("copy failed");
 return true;
}
function setupStampBackupButtons() {
 const buttons = document.querySelectorAll("[data-stamp-backup-copy]");
 if (!buttons.length) return;
 buttons.forEach((button) => {
  if (button.dataset.stampBackupReady === "1") return;
  button.dataset.stampBackupReady = "1";
  button.addEventListener("click", async () => {
   const panel = button.closest(".stamp-backup-panel");
   const status = panel ? panel.querySelector(".stamp-backup-status") : null;
   const originalText = button.textContent;
   const url = buildVisitStampBackupUrl();
   if (!url) {
    if (status) status.textContent = "復元リンクを作れませんでした。ページを再読み込みしてからもう一度試してください。";
    return;
   }
   button.disabled = true;
   button.textContent = "コピー中…";
   try {
    await copyTextToClipboard(url);
    button.textContent = "コピーしました";
    if (status) status.textContent = "PC・スマホでサイトデータを消す前に、コピーしたリンクをメモ・LINE・自分宛メールなどに保存してください。消えた後はそのリンクから復元できます。";
    if (typeof showSecretToast === "function") {
     showSecretToast("復元リンクをコピーしました", "サイトデータを消す前に、メモ・LINE・自分宛メールなどへ保存してください。", false);
    }
   } catch (error) {
    button.textContent = originalText;
    if (status) status.textContent = "自動コピーできませんでした。Safari/Chromeの共有や長押しコピーで保存してください。";
   } finally {
    window.setTimeout(() => {
     button.disabled = false;
     button.textContent = originalText;
    }, 1800);
   }
  });
 });
}
function getConsecutiveVisitStreak(stampedSet, todayKey) {
 const today = parseDateKeyToLocalDate(todayKey);
 if (!today) return 0;
 let streak = 0;
 let cursor = today;
 while (stampedSet.has(formatDateKeyFromDate(cursor))) {
  streak += 1;
  cursor = addDays(cursor, -1);
 }
 return streak;
}
function getSecretMilestoneInfo(streak) {
 const cycle = SECRET_ROOM_UNLOCK_DAYS;
 const unlockedTiers = SECRET_REWARD_TIERS.filter((days) => streak >= days);
 const nextTier = SECRET_REWARD_TIERS.find((days) => streak < days) || null;
 const previousTier = unlockedTiers.length ? unlockedTiers[unlockedTiers.length - 1] : 0;
 const isUnlocked = streak >= SECRET_ROOM_UNLOCK_DAYS;
 const isAllUnlocked = !nextTier;
 const nextMilestone = nextTier || SECRET_REWARD_TIERS[SECRET_REWARD_TIERS.length - 1];
 const remaining = nextTier ? Math.max(0, nextTier - streak) : 0;
 const progressCount = nextTier ? Math.max(0, streak - previousTier) : cycle;
 const cycleProgress = streak % cycle;
 const isMilestoneDay = streak > 0 && cycleProgress === 0;
 const milestoneCount = unlockedTiers.length;
 const milestoneLabel = isUnlocked ? `${milestoneCount}個目` : "1個目";
 return { cycle, milestoneCount, cycleProgress, isMilestoneDay, isUnlocked, isAllUnlocked, nextMilestone, remaining, progressCount, milestoneLabel };
}
function getTwoMonthRangeKeys(today) {
 const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
 const previousMonth = addMonths(currentMonth, -1);
 return { previousMonth, currentMonth };
}
function countVisitsInTwoMonths(dates, today) {
 const { previousMonth } = getTwoMonthRangeKeys(today);
 const startKey = formatDateKeyFromDate(previousMonth);
 const endKey = formatDateKeyFromDate(today);
 return dates.filter((dateKey) => dateKey >= startKey && dateKey <= endKey).length;
}
function countVisitsInRetentionMonths(dates, today) {
 const startKey = formatDateKeyFromDate(getVisitStampRetentionStartDate(today));
 const endKey = formatDateKeyFromDate(today);
 return dates.filter((dateKey) => dateKey >= startKey && dateKey <= endKey).length;
}
function getStampHistoryMonths(today = new Date()) {
 const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
 return Array.from({ length: VISIT_STAMP_HISTORY_MONTHS }, (_, index) => addMonths(currentMonth, -index));
}
// Freeze this schedule. Future rosters need their own start date so old stamps never change.
const visitPortrait = (() => {
 const roster = [
  ["tanu","たぬちゃん"], ["kon","こんちゃん"], ["komechi","こめち"], ["mofune","もふね"],
  ["pukari","ぷかり"], ["mogurin","もぐりん"], ["kumakomugi","くまこむぎ"],
  ["gorimaru","ごりまる"], ["harimochi","はりもち"], ["yukipon","ゆきぽん"],
  ["pyokomame","ぴょこまめ"], ["kururin","くるりん"], ["upachi","ウパち"],
  ["honori","ほのり"], ["nejiro","ねじろ"], ["dakkomachi","だっこまち"], ["mochu","もちゅ"]
 ].map(([id,name]) => ({name, src:"assets/stamp-friends/" + id + ".webp" + (id === "dakkomachi" ? "?v=2" : "")}));
 const legacy = {...roster[0], legacy:true};
 const start = Date.UTC(2026,11,27);
 // Preserve the original 17-day cycle through 2027-01-12 JST.
 const expanded = roster.concat([
  {"name": "ぽよのすけ", "src": "assets/stamp-friends/poyonosuke.webp"},
  {"name": "ばくもち", "src": "assets/stamp-friends/bakumochi.webp"},
  {"name": "かもぷに", "src": "assets/stamp-friends/kamopuni.webp"}
 ]);
 const rounds = new Map();
 function shuffle(round) {
  const deck = (round === 0 ? roster : expanded).slice();
  const size = deck.length;
  let state = Math.imul(round + 1, 0x9e3779b1);
  for (let i = size - 1; i > 0; i--) {
   state = (Math.imul(1664525, state) + 1013904223) >>> 0;
   const j = Math.floor(state / 4294967296 * (i + 1));
   [deck[i],deck[j]] = [deck[j],deck[i]];
  }
  return deck;
 }
 return key => {
  // The persisted YYYY-MM-DD is already a visit day. Treat it as a calendar
  // label, without applying another local offset or a daylight-saving shift.
  const n = (Date.parse(key + "T00:00:00Z") - start) / 86400000;
  if (!(n >= 0)) return legacy;
  const offset = n - roster.length;
  const round = offset < 0 ? 0 : 1 + Math.floor(offset / expanded.length);
  if (!rounds.has(round)) {
   const deck = shuffle(round);
   // Only the first two can swap, so the preceding last card is independent.
   const last = round ? shuffle(round - 1).slice(-1)[0] : roster[0];
   if (deck[0] === last) [deck[0],deck[1]] = [deck[1],deck[0]];
   rounds.set(round,deck);
  }
  return rounds.get(round)[round ? offset % expanded.length : n];
 };
})();

function buildStampMonth(monthDate,stampedSet,todayKey,freshlyStampedToday=false,options={}){
const year=monthDate.getFullYear();
const month=monthDate.getMonth();
const title=options.showYear ? `${year}年${month+1}月の出席表` : `${month+1}月の出席表`;
const accessibleTitle=`${year}年${month+1}月`;
const firstDay=new Date(year,month,1).getDay();
const daysInMonth=new Date(year,month+1,0).getDate();
const today=parseDateKeyToLocalDate(todayKey);
const todayTime=today ? today.getTime():Date.now();
const weekdays=["日","月","火","水","木","金","土"];
const blanks=Array.from({length:firstDay},()=>'<div class="stamp-day is-empty" aria-hidden="true"></div>').join("");
const days=Array.from({length:daysInMonth},(_,index)=>{
const day=index+1;
const date=new Date(year,month,day);
const dateKey=formatDateKeyFromDate(date);
const classes=["stamp-day"];
if(stampedSet.has(dateKey))classes.push("is-stamped");
if(dateKey===todayKey)classes.push("is-today");
if(freshlyStampedToday && dateKey===todayKey && stampedSet.has(dateKey))classes.push("is-new-stamp");
if(date.getTime()>todayTime)classes.push("is-future");
const stamp=stampedSet.has(dateKey) ? visitPortrait(dateKey) : null;
const label=accessibleTitle+day+"日"+(stamp ? " 来場済み・"+stamp.name : "");
let portrait="";
if(stamp && !stamp.legacy){
 classes.push("has-portrait");
 portrait=`<img class="visit-portrait" alt="" width="48" height="48" loading="lazy" decoding="async" src="${stamp.src}">`;
}
return `<div class="${classes.join(" ")}" aria-label="${escapeHtml(label)}"><span>${day}</span>${portrait}</div>`;
}).join("");
const monthBody=`
<div class="stamp-weekdays" aria-hidden="true">${weekdays.map((day)=>`<div class="stamp-weekday">${day}</div>`).join("")}</div>
<div class="stamp-grid">${blanks}${days}</div>
`;
if(options.collapsible){
const count=Array.from({length:daysInMonth},(_,index)=>{
const dateKey=formatDateKeyFromDate(new Date(year,month,index+1));
return stampedSet.has(dateKey)?1:0;
}).reduce((total,value)=>total+value,0);
return `
<details class="stamp-month-card stamp-month-accordion" aria-label="${escapeHtml(accessibleTitle)}の来場スタンプ">
<summary class="stamp-month-summary">
<span class="stamp-month-summary-main"><span class="stamp-month-summary-icon" aria-hidden="true">📅</span><span>${escapeHtml(title)}</span></span>
<span class="stamp-month-summary-sub">${count}日 来場</span>
</summary>
<div class="stamp-month-accordion-body">
${monthBody}
</div>
</details>
`;
}
return `
<section class="stamp-month-card" aria-label="${escapeHtml(accessibleTitle)}の来場スタンプ">
<h3 class="stamp-month-title">${escapeHtml(title)}</h3>
${monthBody}
</section>
`;
}
function triggerVisitStampAnimation(root, streak) {
 if (!root) return;
 const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 root.classList.add("is-stamp-pressed");
 if (!prefersReducedMotion) {
  const effect = document.createElement("div");
  effect.className = "stamp-press-effect";
  effect.setAttribute("aria-hidden", "true");
  effect.innerHTML = `<span>済</span><small>来場スタンプ押しました</small>`;
  root.appendChild(effect);
  window.setTimeout(() => effect.remove(), 1900);
 }
 window.setTimeout(() => root.classList.remove("is-stamp-pressed"), 1900);
}
let arrivalStampHideTimer = null;
let arrivalStampRemoveTimer = null;
function closeArrivalStampOverlay() {
 const overlay = document.getElementById("arrivalStampOverlay");
 const previewEl = document.getElementById("arrivalStampPreview");
 if (!overlay || overlay.hidden) return;
 clearTimeout(arrivalStampHideTimer);
 clearTimeout(arrivalStampRemoveTimer);
 overlay.classList.add("is-hiding");
 arrivalStampRemoveTimer = window.setTimeout(() => {
  overlay.classList.remove("is-showing", "is-hiding");
  overlay.hidden = true;
  if (previewEl) {
   previewEl.innerHTML = "";
   delete previewEl.dataset.previewTitle;
  }
 }, 520);
}
function showArrivalStampOverlay(streak, monthDate, stampedSet, todayKey, options = {}) {
 const overlay = document.getElementById("arrivalStampOverlay");
 const streakEl = document.getElementById("arrivalStampStreak");
 const previewEl = document.getElementById("arrivalStampPreview");
 const closeButton = document.getElementById("arrivalStampClose");
 if (!overlay) return;
 const { autoHide = true, hideDelay = 7000 } = options;
 clearTimeout(arrivalStampHideTimer);
 clearTimeout(arrivalStampRemoveTimer);
 if (streakEl) streakEl.textContent = String(streak);
 const sourceLink=document.getElementById("stampSourceLink");
 if(sourceLink){
  sourceLink.href=window.yuzuRecord?"/stamp-history":"/account";
  sourceLink.textContent=window.yuzuRecord?"アカウントに保存済み・出席表へ":"端末分のみ・ログインして記録を戻す";
 }
 const stamp = visitPortrait(todayKey);
 const hero = overlay.querySelector(".daily-portrait");
 if (hero) {
  hero.src = stamp.src;
  hero.alt = stamp.name;
  overlay.querySelector(".arrival-stamp-mascot-copy").textContent = "今日は" + stamp.name + "！";
 }
 if (previewEl && monthDate && stampedSet && todayKey) {
  previewEl.dataset.previewTitle = `${monthDate.getMonth() + 1}月の出席表`;
  previewEl.innerHTML = buildStampMonth(monthDate, stampedSet, todayKey, true);
 }
 if (closeButton) {
  closeButton.onclick = closeArrivalStampOverlay;
 }
 overlay.hidden = false;
 overlay.classList.remove("is-hiding");
 overlay.classList.add("is-showing");
 if (!autoHide) return;
 arrivalStampHideTimer = window.setTimeout(() => {
  overlay.classList.add("is-hiding");
 }, hideDelay);
 arrivalStampRemoveTimer = window.setTimeout(() => {
  overlay.classList.remove("is-showing", "is-hiding");
  overlay.hidden = true;
  if (previewEl) {
   previewEl.innerHTML = "";
   delete previewEl.dataset.previewTitle;
  }
 }, hideDelay + 650);
}
function setupVisitStampCard() {
 const root = document.getElementById("visitStamp");
 const todayStatus = document.getElementById("stampTodayStatus");
 const streakCount = document.getElementById("stampStreakCount");
 const twoMonthCount = document.getElementById("stampTwoMonthCount");
 const months = document.getElementById("stampMonths");
 const replayButton = document.getElementById("stampReplayButton");
 const stampShareButton = document.getElementById("stampShareButton");
 const stampSaveButton = document.getElementById("stampSaveButton");
 const unlockCard = document.getElementById("secretUnlockCard");
 const unlockTitle = document.getElementById("secretUnlockTitle");
 const unlockText = document.getElementById("secretUnlockText");
 const secretRoomLink = document.getElementById("secretRoomLink");
 const unlockProgressBar = document.getElementById("secretUnlockProgressBar");
 const unlockProgressText = document.getElementById("secretUnlockProgressText");
 if (!root || !months) return;
 const todayKey = window.yuzuRecord?.today || visitDayKey();
 const today = parseDateKeyToLocalDate(todayKey);
 const dates = loadVisitStampDates();
 const hadTodayStamp = dates.includes(todayKey)&&!window.yuzuRecord?.added&&!window.yuzuLocalAdded;
 window.yuzuLocalAdded=false;
 if(window.yuzuRecord)window.yuzuRecord.added=false;
 const stampedSet = new Set(dates);
 const streak = getConsecutiveVisitStreak(stampedSet, todayKey);
 const retentionVisits = countVisitsInRetentionMonths(dates, today);
 const { currentMonth } = getTwoMonthRangeKeys(today);
 if (todayStatus) {
  todayStatus.textContent = window.yuzuStorageFailed ? "この端末に保存できませんでした" : hadTodayStamp ? "今日の来場スタンプ：済" : "今日の来場スタンプ：済（今日分を押しました）";
  todayStatus.classList.toggle("is-new-stamp-status", !hadTodayStamp);
 }
 if (streakCount) {
  streakCount.textContent = String(streak);
  streakCount.classList.toggle("is-long-streak", String(streak).length >= 4);
  streakCount.setAttribute("aria-label", `連続来場${streak}日`);
 }
 if (twoMonthCount) twoMonthCount.textContent = String(retentionVisits);
 months.innerHTML = buildStampMonth(currentMonth, stampedSet, todayKey, !hadTodayStamp, { showYear: true });
 if (replayButton) {
  replayButton.disabled=!!window.yuzuStorageFailed;
  const stamp = visitPortrait(todayKey);
  replayButton.querySelector("img").src = stamp.src;
  replayButton.querySelector("small").textContent = window.yuzuStorageFailed ? "記録できませんでした" : stamp.name + "と、もう一度！";
  replayButton.onclick = () => {
   showArrivalStampOverlay(streak, currentMonth, stampedSet, todayKey, { autoHide: false });
   triggerVisitStampAnimation(root, streak);
  };
 }
 if (stampShareButton) {
  stampShareButton.onclick = () => shareStampMonthImage(currentMonth, stampedSet, todayKey);
 }
 if (stampSaveButton) {
  stampSaveButton.onclick = () => downloadStampMonthImage(currentMonth, stampedSet, todayKey);
 }
 if (!hadTodayStamp && !window.yuzuStorageFailed) {
  showArrivalStampOverlay(streak, currentMonth, stampedSet, todayKey, { autoHide: true, hideDelay: 7000 });
  triggerVisitStampAnimation(root, streak);
 }
 if (unlockTitle && unlockText && secretRoomLink) {
  const milestone = getSecretMilestoneInfo(streak);
  const progressPercent = Math.round((milestone.progressCount / milestone.cycle) * 100);
  if (unlockProgressBar) unlockProgressBar.style.width = `${progressPercent}%`;
  if (milestone.isUnlocked) {
   unlockCard?.classList.add("is-unlocked");
   secretRoomLink.hidden = false;
   if (milestone.isAllUnlocked) {
    unlockTitle.textContent = "連続来場特典をすべて解放済み";
    unlockText.textContent = `連続${streak}日来場中。100日連続までの壁紙特典はすべて見られます。`;
    if (unlockProgressText) unlockProgressText.textContent = "100日連続までの壁紙をすべて解放しました。";
   } else {
    unlockTitle.textContent = `隠しページ解放中（${milestone.milestoneCount}個解放済み）`;
    unlockText.textContent = `連続${streak}日来場中。解放済みの壁紙を隠しページで見られます。次は連続${milestone.nextMilestone}日で新しい壁紙が解放されます。`;
    if (unlockProgressText) unlockProgressText.textContent = `${milestone.progressCount}/${milestone.cycle}日。次の壁紙まであと${milestone.remaining}日です。`;
   }
  } else {
   unlockCard?.classList.remove("is-unlocked");
   unlockTitle.textContent = `隠しページまであと${milestone.remaining}回`;
   unlockText.textContent = `現在、連続${streak}日来場中。連続20日達成で、最初の壁紙特典が開きます。`;
   if (unlockProgressText) unlockProgressText.textContent = `${milestone.progressCount}/${milestone.cycle}日。あと${milestone.remaining}回、毎日1回来場すると解放されます。`;
   secretRoomLink.hidden = true;
  }
 }
}
let visitStampLastRefreshKey = "";
function refreshVisitStampViewsForCurrentDay(options = {}) {
 if(!window.yuzuStampReady)return;
 if(window.yuzuStampState&&!options.force)return;
 const hasVisitStampCard = Boolean(document.getElementById("visitStamp"));
 const hasStampHistoryPage = Boolean(document.getElementById("stampHistoryPage"));
 if (!hasVisitStampCard && !hasStampHistoryPage) return;
 const todayKey = window.yuzuRecord?.today || visitDayKey();
 if (!options.force && visitStampLastRefreshKey === todayKey) return;
 visitStampLastRefreshKey = todayKey;
 setupVisitStampCard();
 setupStampHistoryPage();
}
function setupVisitStampResumeChecks() {
 if (window.__yuzukosyoVisitStampResumeChecksReady) return;
 window.__yuzukosyoVisitStampResumeChecksReady = true;
 const refresh = () => {
  if (document.visibilityState && document.visibilityState !== "visible") return;
  window.setTimeout(() => refreshVisitStampViewsForCurrentDay(), 0);
 };
 document.addEventListener("visibilitychange", refresh, { passive: true });
 window.addEventListener("pageshow", refresh, { passive: true });
 window.addEventListener("focus", refresh, { passive: true });
}
function countVisitsInMonth(monthDate, stampedSet) {
 const year = monthDate.getFullYear();
 const month = monthDate.getMonth();
 const daysInMonth = new Date(year, month + 1, 0).getDate();
 let count = 0;
 for (let day = 1; day <= daysInMonth; day += 1) {
  if (stampedSet.has(formatDateKeyFromDate(new Date(year, month, day)))) count += 1;
 }
 return count;
}
function buildStampHistoryMonth(monthDate, stampedSet, todayKey) {
 const year = monthDate.getFullYear();
 const monthNumber = monthDate.getMonth() + 1;
 const count = countVisitsInMonth(monthDate, stampedSet);
 const monthKey = `${year}-${String(monthNumber).padStart(2, "0")}`;
 return `
<article class="stamp-history-month-card" data-stamp-history-month="${monthKey}">
 <div class="stamp-history-month-actions">
  <div>
   <strong>${year}年${monthNumber}月</strong>
   <span>${count}日 来場</span>
  </div>
  <button class="mini-btn stamp-history-save-btn" type="button" data-save-stamp-month="${monthKey}">この月を画像保存 →</button>
 </div>
 ${buildStampMonth(monthDate, stampedSet, todayKey, false, { showYear: true })}
</article>
`;
}
function drawRoundedRect(ctx, x, y, width, height, radius) {
 const r = Math.min(radius, width / 2, height / 2);
 ctx.beginPath();
 ctx.moveTo(x + r, y);
 ctx.lineTo(x + width - r, y);
 ctx.quadraticCurveTo(x + width, y, x + width, y + r);
 ctx.lineTo(x + width, y + height - r);
 ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
 ctx.lineTo(x + r, y + height);
 ctx.quadraticCurveTo(x, y + height, x, y + height - r);
 ctx.lineTo(x, y + r);
 ctx.quadraticCurveTo(x, y, x + r, y);
 ctx.closePath();
}
function drawTanukiVisitStamp(ctx, cx, cy, size = 48) {
 const r = size / 2;
 ctx.save();
 ctx.shadowColor = "rgba(250,204,21,.46)";
 ctx.shadowBlur = 12;
 ctx.fillStyle = "rgba(250,204,21,.18)";
 ctx.strokeStyle = "rgba(250,204,21,.70)";
 ctx.lineWidth = 3;
 ctx.beginPath();
 ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
 ctx.fill();
 ctx.stroke();
 ctx.shadowBlur = 0;
 ctx.fillStyle = "#8b4a21";
 ctx.beginPath();
 ctx.moveTo(cx - r * 0.78, cy - r * 0.34);
 ctx.lineTo(cx - r * 1.05, cy - r * 0.98);
 ctx.lineTo(cx - r * 0.32, cy - r * 0.72);
 ctx.closePath();
 ctx.fill();
 ctx.beginPath();
 ctx.moveTo(cx + r * 0.78, cy - r * 0.34);
 ctx.lineTo(cx + r * 1.05, cy - r * 0.98);
 ctx.lineTo(cx + r * 0.32, cy - r * 0.72);
 ctx.closePath();
 ctx.fill();
 ctx.fillStyle = "#b86b2d";
 ctx.beginPath();
 ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#f2c48d";
 ctx.beginPath();
 ctx.ellipse(cx, cy + r * 0.18, r * 0.56, r * 0.42, 0, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#3b1f13";
 ctx.beginPath();
 ctx.ellipse(cx - r * 0.32, cy - r * 0.08, r * 0.18, r * 0.22, -0.28, 0, Math.PI * 2);
 ctx.fill();
 ctx.beginPath();
 ctx.ellipse(cx + r * 0.32, cy - r * 0.08, r * 0.18, r * 0.22, 0.28, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#fff7ed";
 ctx.beginPath();
 ctx.arc(cx - r * 0.36, cy - r * 0.12, r * 0.055, 0, Math.PI * 2);
 ctx.fill();
 ctx.beginPath();
 ctx.arc(cx + r * 0.28, cy - r * 0.12, r * 0.055, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "#2a130b";
 ctx.beginPath();
 ctx.arc(cx, cy + r * 0.12, r * 0.10, 0, Math.PI * 2);
 ctx.fill();
 ctx.strokeStyle = "#2a130b";
 ctx.lineWidth = 2;
 ctx.beginPath();
 ctx.arc(cx - r * 0.10, cy + r * 0.25, r * 0.12, 0.15, Math.PI - 0.1);
 ctx.stroke();
 ctx.beginPath();
 ctx.arc(cx + r * 0.10, cy + r * 0.25, r * 0.12, 0.1, Math.PI - 0.15);
 ctx.stroke();
 ctx.strokeStyle = "rgba(255,255,255,.58)";
 ctx.lineWidth = 2;
 ctx.beginPath();
 ctx.arc(cx, cy, r * 0.98, -0.35, Math.PI * 1.35);
 ctx.stroke();
 ctx.restore();
}
function loadImageAsset(src) {
 return new Promise((resolve) => {
  const img = new Image();
  img.decoding = "async";
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
 });
}
function drawStampShareCellBase(ctx, x, y, size, strokeStyle, fillStyle, lineWidth) {
 ctx.fillStyle = fillStyle;
 ctx.strokeStyle = strokeStyle;
 ctx.lineWidth = lineWidth;
 drawRoundedRect(ctx, x, y, size, size, 18);
 ctx.fill();
 ctx.stroke();
}
async function createStampMonthCanvas(monthDate, stampedSet, todayKey) {
 const year = monthDate.getFullYear();
 const month = monthDate.getMonth();
 const monthNumber = month + 1;
 const daysInMonth = new Date(year, month + 1, 0).getDate();
 const firstDay = new Date(year, month, 1).getDay();
 const todayDate = parseDateKeyToLocalDate(todayKey);
 const todayTime = todayDate ? todayDate.getTime() : Date.now();
 // Load only distinct portraits used in the selected month, only on save/share.
 const portraits = new Map();
 for (let d = 1; d <= daysInMonth; d++) {
  const key = formatDateKeyFromDate(new Date(year, month, d));
  if (stampedSet.has(key)) portraits.set(visitPortrait(key).src, null);
 }
 await Promise.all(Array.from(portraits.keys(), async src => portraits.set(src, await loadImageAsset(src))));
 const scale = 2;
 const width = 980;
 const height = 1080;
 const canvas = document.createElement("canvas");
 canvas.width = width * scale;
 canvas.height = height * scale;
 const ctx = canvas.getContext("2d");
 if (!ctx) return null;
 ctx.scale(scale, scale);
 const bg = ctx.createLinearGradient(0, 0, width, height);
 bg.addColorStop(0, "#12051f");
 bg.addColorStop(0.55, "#170620");
 bg.addColorStop(1, "#030006");
 ctx.fillStyle = bg;
 ctx.fillRect(0, 0, width, height);
 ctx.fillStyle = "rgba(168, 85, 247, 0.10)";
 ctx.beginPath();
 ctx.arc(160, 140, 150, 0, Math.PI * 2);
 ctx.fill();
 ctx.fillStyle = "rgba(112, 214, 255, 0.08)";
 ctx.beginPath();
 ctx.arc(820, 130, 170, 0, Math.PI * 2);
 ctx.fill();
 const cardX = 68;
 const cardY = 42;
 const cardW = width - 136;
 const cardH = 872;
 ctx.fillStyle = "rgba(10, 3, 19, 0.72)";
 ctx.strokeStyle = "rgba(125,211,252,.42)";
 ctx.lineWidth = 2.6;
 drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 34);
 ctx.fill();
 ctx.stroke();
 ctx.textAlign = "center";
 ctx.fillStyle = "#ffffff";
 ctx.font = "900 48px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.shadowColor = "rgba(168,85,247,.85)";
 ctx.shadowBlur = 22;
 ctx.fillText(`${monthNumber}月の出席表`, width / 2, 118);
 ctx.shadowBlur = 0;
 ctx.font = "800 17px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillStyle = "rgba(237,225,255,.62)";
 ctx.fillText(`${year}年 / 来場 ${countVisitsInMonth(monthDate, stampedSet)}日`, width / 2, 148);
 const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
 const cell = 92;
 const gap = 12;
 const gridWidth = cell * 7 + gap * 6;
 const gridX = Math.round((width - gridWidth) / 2);
 const weekY = 222;
 const firstRowY = 256;
 ctx.font = "900 21px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 weekdays.forEach((day, index) => {
  ctx.fillStyle = index === 0 ? "rgba(244,214,255,.88)" : index === 6 ? "rgba(201,233,255,.92)" : "rgba(233,213,255,.82)";
  ctx.fillText(day, gridX + index * (cell + gap) + cell / 2, weekY);
 });
 for (let day = 1; day <= daysInMonth; day += 1) {
  const date = new Date(year, month, day);
  const dateKey = formatDateKeyFromDate(date);
  const cellIndex = firstDay + day - 1;
  const col = cellIndex % 7;
  const row = Math.floor(cellIndex / 7);
  const x = gridX + col * (cell + gap);
  const y = firstRowY + row * (cell + gap);
  const isStamped = stampedSet.has(dateKey);
  const isToday = dateKey === todayKey;
  const isFuture = date.getTime() > todayTime;
  let fillStyle = "rgba(7,3,14,.72)";
  let strokeStyle = "rgba(216,180,254,.24)";
  let lineWidth = 2;
  if (isStamped) {
   fillStyle = "rgba(85, 146, 196, 0.28)";
   strokeStyle = "rgba(125,211,252,.88)";
  }
  if (isToday) {
   lineWidth = 4.5;
   strokeStyle = "rgba(250,204,21,.96)";
  }
  drawStampShareCellBase(ctx, x, y, cell, strokeStyle, fillStyle, lineWidth);
  ctx.fillStyle = isFuture ? "rgba(237,225,255,.32)" : "#ffffff";
  ctx.font = "900 22px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
  ctx.fillText(String(day), x + cell / 2, y + 30);
  if (isStamped) {
   const portrait = visitPortrait(dateKey);
   const image = portraits.get(portrait.src);
   if (image) {
    const imgSize = 54;
    const imgX = x + (cell - imgSize) / 2;
    const imgY = y + 28;
    ctx.save();
    ctx.shadowColor = isToday ? "rgba(250,204,21,.42)" : "rgba(125,211,252,.32)";
    ctx.shadowBlur = isToday ? 16 : 12;
    const ratio = portrait.legacy ? 1 : image.naturalWidth / image.naturalHeight;
    const w = imgSize * Math.min(1, ratio), h = imgSize / Math.max(1, ratio);
    ctx.drawImage(image, imgX + (imgSize-w)/2, imgY + (imgSize-h)/2, w, h);
    ctx.restore();
   } else if (portrait.legacy) {
    drawTanukiVisitStamp(ctx, x + cell / 2, y + 58, 42);
   } else {
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(portrait.name, x + cell / 2, y + 62, cell - 6);
   }
  }
 }
 ctx.textAlign = "center";
 ctx.fillStyle = "rgba(237,225,255,.68)";
 ctx.font = "800 18px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillText("柚胡椒の秘密基地 / 来場スタンプカード", width / 2, cardY + cardH + 56);
 ctx.fillStyle = "#d8b4fe";
 ctx.font = "900 20px -apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', sans-serif";
 ctx.fillText(SITE_SHARE_URL, width / 2, cardY + cardH + 92);
 return canvas;
}
async function downloadStampMonthImage(monthDate, stampedSet, todayKey) {
 const canvas = await createStampMonthCanvas(monthDate, stampedSet, todayKey);
 if (!canvas) return;
 canvas.toBlob((blob) => {
  const year = monthDate.getFullYear();
  const monthNumber = monthDate.getMonth() + 1;
  downloadBlobFile(blob, `yuzukosyo-stamp-${year}-${String(monthNumber).padStart(2, "0")}.png`);
 }, "image/png");
}
async function shareStampMonthImage(monthDate, stampedSet, todayKey) {
 const canvas = await createStampMonthCanvas(monthDate, stampedSet, todayKey);
 const blob = canvas ? await canvasToPngBlob(canvas) : null;
 const monthLabel = `${monthDate.getFullYear()}年${monthDate.getMonth() + 1}月`;
 const visitCount = countVisitsInMonth(monthDate, stampedSet);
 await shareImageOnly(
  blob,
  `yuzukosyo-stamp-${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}.png`,
  `${monthLabel}の来場スタンプカード！\n今月の来場：${visitCount}日`,
  "来場スタンプカード"
 );
}
function setupStampHistoryPage() {
 const root = document.getElementById("stampHistoryPage");
 const monthsRoot = document.getElementById("stampHistoryMonths");
 if (!root || !monthsRoot) return;
 const todayKey = window.yuzuRecord?.today || visitDayKey();
 const today = parseDateKeyToLocalDate(todayKey);
 const dates = loadVisitStampDates();
 const stampedSet = new Set(dates);
 const range = getVisitStampRetentionRange(today);
 const months = getStampHistoryMonths(today);
 const total = countVisitsInRetentionMonths(Array.from(stampedSet), today);
 const streak = getConsecutiveVisitStreak(stampedSet, todayKey);
 const rangeText = document.getElementById("stampHistoryRangeText");
 const expiryText = document.getElementById("stampHistoryExpiryText");
 const totalEl = document.getElementById("stampHistoryTotal");
 const streakEl = document.getElementById("stampHistoryStreak");
 if (rangeText) {
  rangeText.textContent = `現在の保存対象：${formatYearMonthJa(range.startDate)}〜${formatYearMonthJa(today)}の24ヶ月分。`;
 }
 if (expiryText) {
  expiryText.textContent = `次に保存期間が切れるのは ${formatYearMonthJa(range.startDate)} 分です。${formatDateJa(range.nextExpiryDate)} 以降は表示・画像保存の対象外になります。`;
 }
 if (totalEl) totalEl.textContent = String(total);
 if (streakEl) streakEl.textContent = String(streak);
 try {
  monthsRoot.innerHTML = months.map((monthDate) => buildStampHistoryMonth(monthDate, stampedSet, todayKey)).join("");
 } catch (error) {
  monthsRoot.innerHTML = months.map((monthDate) => {
   const year = monthDate.getFullYear();
   const monthNumber = monthDate.getMonth() + 1;
   const count = countVisitsInMonth(monthDate, stampedSet);
   return `<article class="stamp-history-month-card"><div class="stamp-history-month-actions"><div><strong>${year}年${monthNumber}月</strong><span>${count}日 来場</span></div></div>${buildStampMonth(monthDate, stampedSet, todayKey, false, { showYear: true })}</article>`;
  }).join("");
 }
 if(monthsRoot.dataset.saveReady)return;
 monthsRoot.dataset.saveReady="1";
 monthsRoot.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target.closest("[data-save-stamp-month]") : null;
  if (!target) return;
  const monthKey = target.getAttribute("data-save-stamp-month");
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey || "");
  if (!match) return;
  const monthDate = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  downloadStampMonthImage(monthDate, new Set(loadVisitStampDates()), window.yuzuRecord?.today || visitDayKey());
 });
}
let secretToastTimer = null;
function showSecretToast(title, text, rare = false) {
 const toast = document.getElementById("secretToast");
 const toastTitle = document.getElementById("secretToastTitle");
 const toastText = document.getElementById("secretToastText");
 if (!toast || !toastTitle || !toastText) return;
 toastTitle.textContent = title;
 toastText.textContent = text;
 toast.classList.toggle("is-rare", rare);
 toast.hidden = false;
 clearTimeout(secretToastTimer);
 secretToastTimer = window.setTimeout(() => {
  toast.hidden = true;
  toast.classList.remove("is-rare");
 }, rare ? 5200 : 3600);
}
function setupSecretInteractions() {
 const tanuLines = [
  "今日も来てくれてありがとうぽん。来場スタンプ押しておいたよ。",
  "無理せず、のんびり秘密基地で休んでってね。",
  "迷言が増えると、基地も少しにぎやかになるぽん。",
  "水分補給してからゲームすると吉。"
 ];
 const ghostLines = [
  "見つけたね。ここは少しだけ秘密の場所です。",
  "コメント一言でも、けっこう残るものだよ。",
  "静かに見てるだけでも、ちゃんと来場者です。",
  "今日の小ネタはここまで。たぶん。"
 ];
 if (tanuMascot) {
  tanuMascot.setAttribute("tabindex", "0");
  tanuMascot.setAttribute("role", "button");
  tanuMascot.setAttribute("aria-label", "たぬちゃんのひとことを見る");
  const speak = () => {
   const line = tanuLines[Math.floor(Math.random() * tanuLines.length)];
   if (tanuBubble) tanuBubble.textContent = line;
   tanuMascot.src = "assets/stamp-friends/tanu.webp";
   showSecretToast("たぬちゃんのひとこと", line);
  };
  tanuMascot.addEventListener("click", speak);
  tanuMascot.addEventListener("keydown", (event) => {
   if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    speak();
   }
  });
 }
 if (ghostMascot) {
  ghostMascot.setAttribute("tabindex", "0");
  ghostMascot.setAttribute("role", "button");
  ghostMascot.setAttribute("aria-label", "ほのりの小ネタを見る");
  const speak = () => {
   const rare = Math.random() < 0.08;
   if (rare) {
    const line = "レア演出発生。ほのりが今日は少し本気です。";
    if (ghostBubble) ghostBubble.textContent = line;
    ghostMascot.src = "assets/stamp-friends/honori.webp";
    document.body.classList.remove("ghost-rare-mode");
    void document.body.offsetWidth;
    document.body.classList.add("ghost-rare-mode");
    window.setTimeout(() => document.body.classList.remove("ghost-rare-mode"), 1500);
    showSecretToast("ほのりレア演出", line, true);
    return;
   }
   const line = ghostLines[Math.floor(Math.random() * ghostLines.length)];
   if (ghostBubble) ghostBubble.textContent = line;
   showSecretToast("ほのりの小ネタ", line);
  };
  ghostMascot.addEventListener("click", speak);
  ghostMascot.addEventListener("keydown", (event) => {
   if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    speak();
   }
  });
 }
 const footerSecret = document.getElementById("footerSecretTrigger");
 if (footerSecret) {
  const footerSecretMessage = "よくここが分かったねΣ（・□・；）\n君はもう立派な柚胡椒ファミリーや！！\nこれからもよろしくね♪";
  footerSecret.addEventListener("click", () => {
   showSecretToast("隠しメッセージ", footerSecretMessage);
  });
 }
}


setupOmikujiShareButton();
setupOmikujiSaveButton();
processVisitStampBackupFromLocation();
setupOmikujiHistoryPage();
refreshVisitStampViewsForCurrentDay({ force: true });
setupStampBackupButtons();
setupVisitStampResumeChecks();
document.addEventListener("yuzu:visit",()=>refreshVisitStampViewsForCurrentDay({force:true}));
setupSecretInteractions();
function setupCursorParticles() {
 const cursorLight = document.getElementById("cursorLight");
 const particleLayer = document.getElementById("particleLayer");
 const canHover = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
 const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if (!canHover || prefersReducedMotion) {
  if (cursorLight) cursorLight.style.display = "none";
  return;
 }
 document.body.classList.add("has-pointer");
 let lastParticleAt = 0;
 let cursorFrame = null;
 let cursorX = 0;
 let cursorY = 0;
 const updateCursorLight = () => {
  cursorFrame = null;
  if (cursorLight) {
   cursorLight.style.transform = `translate(${cursorX - 110}px, ${cursorY - 110}px)`;
  }
 };
 window.addEventListener("mousemove", (event) => {
  if (document.hidden || document.documentElement.dataset.lightMode === "on") return;
  cursorX = event.clientX;
  cursorY = event.clientY;
  if (cursorLight && !cursorFrame) {
   cursorFrame = window.requestAnimationFrame(updateCursorLight);
  }
  const now = Date.now();
  if (!particleLayer || now - lastParticleAt < 380) return;
  lastParticleAt = now;
  const particle = document.createElement("span");
  particle.className = "cursor-particle";
  particle.style.left = `${event.clientX}px`;
  particle.style.top = `${event.clientY}px`;
  particle.style.setProperty("--px", `${Math.round((Math.random() - 0.5) * 34)}px`);
  particle.style.setProperty("--py", `${Math.round((Math.random() - 0.8) * 38)}px`);
  particleLayer.appendChild(particle);
  window.setTimeout(() => particle.remove(), 620);
 }, { passive: true });
}
function setupAmbientParticles() {
 const particleLayer = document.getElementById("particleLayer");
 const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if (!particleLayer || prefersReducedMotion) return;
 const count = window.innerWidth < 760 ? 0 : 3;
 if (count <= 0) return;
 const fragment = document.createDocumentFragment();
 for (let i = 0; i < count; i += 1) {
  const particle = document.createElement("span");
  particle.className = "ambient-particle";
  particle.style.setProperty("--x", `${Math.round(Math.random() * 100)}vw`);
  particle.style.setProperty("--y", `${Math.round(Math.random() * 100)}vh`);
  particle.style.setProperty("--s", `${Math.round(2 + Math.random() * 4)}px`);
  particle.style.setProperty("--dx", `${Math.round((Math.random() - 0.5) * 90)}px`);
  particle.style.setProperty("--dy", `${Math.round(20 + Math.random() * 58)}px`);
  particle.style.setProperty("--d", `${Math.round(14 + Math.random() * 12)}s`);
  particle.style.setProperty("--delay", `${Math.round(Math.random() * -14)}s`);
  fragment.appendChild(particle);
 }
 particleLayer.appendChild(fragment);
}
function setupScrollReveal() {
 const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if (prefersReducedMotion || window.innerWidth < 760) return;
 const targets = [
  ".hero",
  ".base-counter-card",
  ".stamp-card",
  ".mascot-area",
  ".cards > article",
  ".gear-card",
  ".gear-product-card",
  ".profile-card",
  ".mascot-profile-card",
  ".update-history-card"
 ];
 const elements = Array.from(document.querySelectorAll(targets.join(",")));
 if (!elements.length) return;
 elements.forEach((el, index) => {
  el.classList.add("reveal-on-scroll", `reveal-delay-${(index % 3) + 1}`);
 });
 if (!("IntersectionObserver" in window)) {
  elements.forEach((el) => el.classList.add("is-visible"));
  return;
 }
 const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
   if (!entry.isIntersecting) return;
   entry.target.classList.add("is-visible");
   observer.unobserve(entry.target);
  });
 }, {
  threshold: 0.12,
  rootMargin: "0px 0px -8% 0px"
 });
 elements.forEach((el) => observer.observe(el));
}
function setupAnimationPack() {
 setupScrollReveal();
}
function scheduleVisualEffects() {
 runAfterWindowLoad(() => {
  queueLowPriorityTask(() => {
   setupAmbientParticles();
   setupCursorParticles();
  }, 2800);
 }, 500);
}
setupAnimationPack();
scheduleVisualEffects();
function setupUpdateHistoryMore() {
 const card = document.querySelector(".update-history-card");
 const button = document.getElementById("updateMoreBtn");
 const viewport = document.getElementById("updateHistoryViewport");
 if (!card || !button || !viewport) return;
 const items = viewport.querySelectorAll(".update-history-list li");
 if (items.length <= 2) {
  button.style.display = "none";
  card.classList.add("is-expanded");
  return;
 }
 card.classList.remove("is-expanded");
 button.textContent = "もっと見る";
 button.addEventListener("click", () => {
  const expanded = card.classList.toggle("is-expanded");
  button.setAttribute("aria-expanded", expanded ? "true" : "false");
  button.textContent = expanded ? "閉じる" : "もっと見る";
  if (!expanded) {
   viewport.scrollTo({ top: 0, behavior: "smooth" });
   card.scrollIntoView({ behavior: "smooth", block: "center" });
  }
 });
}
setupUpdateHistoryMore();
function setupStableShortcutJumps() {
 const nav = document.querySelector(".topbar-actions");
 if (!nav) return;
 const anchorMap = new Set(["#yuzuTown", "#top", "#lineStampShop", "#appSalesShop", "#mainContent", "#stampHistoryPage", "#omikujiHistoryPage", "#socialLinks", "#visitStamp", "#schedule", "#omikuji", "#themeColors", "#novel", "#updates", "#stream-gear"]);
 const jumpPrepareTargets = [
  ".social-anchor",
  ".social-switches",
  ".shop-switches",
  ".site-guide",
  ".visit-stamp-section",
  ".mascot-area",
  ".beginner-section",
  ".town-home-section",
  ".schedule-wide-section",
  ".schedule-wide-card",
  ".extra-cards",
  ".page-links-section",
  ".theme-link-section",
  ".novel-link-section",
  ".app-hub-section",
  ".update-history-section",
  ".gear-market-section"
 ].join(",");
 let shortcutLayoutPrepared = false;
 function prepareShortcutLayoutOnce() {
  if (shortcutLayoutPrepared) return;
  shortcutLayoutPrepared = true;
  document.body.classList.add("anchor-jump-prep");
  document.querySelectorAll(jumpPrepareTargets).forEach((element) => {
   element.getBoundingClientRect();
  });
  document.documentElement.getBoundingClientRect();
  document.body.offsetHeight;
 }
 function getShortcutOffset(hash) {
  if (hash === "#top") return 0;
  const toggle = document.querySelector(".mobile-shortcut-toggle");
  const bottom = toggle ? toggle.getBoundingClientRect().bottom : 58;
  return Math.max(80, Math.ceil(bottom) + 18);
 }
 function getTargetTop(hash) {
  if (hash === "#top") return 0;
  const target = document.querySelector(hash);
  if (!target) return null;
  const offset = getShortcutOffset(hash);
  return Math.max(0, Math.round(window.scrollY + target.getBoundingClientRect().top - offset));
 }
 function scrollToShortcutTarget(hash) {
  const top = getTargetTop(hash);
  if (top === null) return;
  window.scrollTo({
   top,
   behavior: "auto"
  });
 }
 function performStableJump(hash, shouldUpdateHash) {
  if (!anchorMap.has(hash) || !document.querySelector(hash)) return;
  prepareShortcutLayoutOnce();
  window.requestAnimationFrame(() => {
   scrollToShortcutTarget(hash);
   if (shouldUpdateHash) {
    const destination = document.querySelector(hash);
    if (destination) {
     if (!destination.matches("a, button, input, select, textarea, [tabindex]")) destination.setAttribute("tabindex", "-1");
     destination.focus({ preventScroll: true });
    }
   }
   if (shouldUpdateHash && location.hash !== hash && history.pushState) {
    history.pushState(null, "", hash);
   }
  });
 }
 document.addEventListener("click", (event) => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const target = event.target instanceof Element ? event.target : event.target && event.target.parentElement;
  const link = target ? target.closest('a[href^="#"]') : null;
  if (!link) return;
  const hash = link.hash;
  if (!anchorMap.has(hash) || !document.querySelector(hash)) return;
  event.preventDefault();
  performStableJump(hash, true);
  const mobileToggle = document.querySelector(".mobile-shortcut-toggle");
  if (nav.classList.contains("is-open")) {
   window.requestAnimationFrame(() => {
    nav.classList.remove("is-open");
    if (mobileToggle) mobileToggle.setAttribute("aria-expanded", "false");
   });
  }
 });
 window.addEventListener("popstate", () => performStableJump(window.location.hash || "#top", false));
 window.addEventListener("hashchange", () => performStableJump(window.location.hash || "#top", false));
 function runInitialShortcutJump() {
  const initialHash = window.location.hash;
  if (!initialHash || !anchorMap.has(initialHash)) return;
  performStableJump(initialHash, false);
 }
 if (window.location.hash && anchorMap.has(window.location.hash)) {
  window.requestAnimationFrame(runInitialShortcutJump);
  window.setTimeout(runInitialShortcutJump, 80);
  window.addEventListener("load", () => {
   window.setTimeout(runInitialShortcutJump, 80);
  }, { once: true });
 }
}
setupStableShortcutJumps();
function setupMobileShortcutMenu() {
 const actions = document.querySelector(".topbar-actions");
 const toggle = document.querySelector(".mobile-shortcut-toggle");
 if (!actions || !toggle) return;
 document.documentElement.classList.add("navigation-ready");
 function closeMenu(returnFocus = false) {
  actions.classList.remove("is-open");
  toggle.setAttribute("aria-expanded", "false");
  if (returnFocus) toggle.focus({ preventScroll: true });
 }
 function openMenu() {
  actions.classList.add("is-open");
  toggle.setAttribute("aria-expanded", "true");
 }
 actions.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && actions.classList.contains("is-open")) {
   event.preventDefault(); closeMenu(true);
  }
 });
 actions.addEventListener("focusout", () => {
  window.requestAnimationFrame(() => { if (!actions.contains(document.activeElement)) closeMenu(); });
 });
 actions.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
 });
 toggle.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  if (actions.classList.contains("is-open")) {
   closeMenu();
  } else {
   openMenu();
  }
 });
 document.addEventListener("click", (event) => {
  if (!actions.classList.contains("is-open")) return;
  const target = event.target instanceof Element ? event.target : null;
  if (target && actions.contains(target)) return;
  closeMenu();
 });
}
setupMobileShortcutMenu();
function getNovelReleaseDateKey(date = new Date()) {
 const parts = new Intl.DateTimeFormat("en", {timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const values = Object.fromEntries(parts.map(part => [part.type,part.value]));
 return `${values.year}-${values.month}-${values.day}`;
}
(function(){
 var releaseTimer = null;
 function setupNovelReleaseGates(){
  var gates=document.querySelectorAll(".novel-release-gate[data-release-date]");
  if(!gates.length && !document.getElementById("novelPublicationStatus")){return;}
  var today=getNovelReleaseDateKey();
  gates.forEach(function(gate){
   var release=(gate.getAttribute("data-release-date")||"").trim();
   if(release && today>=release){
    gate.classList.add("is-unlocked");
   }else{
    gate.classList.remove("is-unlocked");
   }
  });
  document.dispatchEvent(new CustomEvent("yuzu:novel-release-update"));
  if(releaseTimer) window.clearTimeout(releaseTimer);
  var untilMidnight = 86400000 - ((Date.now() + 32400000) % 86400000) + 100;
  releaseTimer = window.setTimeout(setupNovelReleaseGates, Math.max(1000, untilMidnight));
 }
 document.addEventListener("visibilitychange", function(){if(!document.hidden) setupNovelReleaseGates();});
 window.addEventListener("pageshow",setupNovelReleaseGates);
 if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",setupNovelReleaseGates);
 }else{
  setupNovelReleaseGates();
 }
})();



(function(){
 const s=document.createElement('script'); s.src='/yuzu-access.js?v=fortune322a';
 s.onerror=()=>{
 window.yuzuFortunes?.reset();
  const target=document.getElementById('visitStamp')||document.getElementById('stampHistoryPage')||document.getElementById('secretRoomLocked');
  if(!target)return;
  const note=document.createElement('p'),retry=document.createElement('button');
  note.setAttribute('role','alert');note.textContent='スタンプを読み込めません。通信状態を確認してください。';
  retry.type='button';retry.className='mini-btn';retry.textContent='再読み込み';retry.onclick=()=>location.reload();
  note.append(retry);target.before(note);window.yuzuStampState='error';document.dispatchEvent(new Event('yuzu:visit'));
 };
 document.head.append(s);
})();
