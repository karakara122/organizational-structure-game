// 画面の文字を作る部分(計算はしない)。
import {
  JOB_KINDS,
  STEP_COLOR,
  STEP_LABEL,
  STEPS,
  TUNING,
  bestStep,
  bossManage,
  children,
  getDept,
  getStaff,
  homeDept,
  manageEffects,
  manageNeed,
  members,
  nextWeekNews,
  skillText,
  stepLoad,
  subordinateCount,
  weekOf,
  workableSteps,
  isWithin,
  jobStep,
} from "../game";
import type { Dept, Job, Staff, Step, World } from "../game";

export type Speed = "pause" | "normal" | "fast";

export interface UiState {
  screen: "title" | "game";
  speed: Speed;
  picked: number[];
  sheet: null | { kind: "dept"; id: number } | { kind: "step"; step: Step } | { kind: "help" };
  confirm: null | "restart";
  best: Best | null;
  hasSave: boolean;
  /** 直前に異動した人と部署(しばらく光らせる) */
  moved: { ids: number[]; dept: number } | null;
}

export interface Best {
  weeks: number;
  revenue: number;
  cleared: boolean;
  rank: string;
}

export const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const pct = (x: number): string => `${Math.round(x * 100)}%`;

/** 部署長が管理できる部下の目安(管理の時間が1日に収まる人数) */
export function spanCap(w: World, manage: number): number {
  return Math.floor(manage / (TUNING.manageTimePerSub * TUNING.normalSkill * w.mods.manageMul));
}

function isHeadOf(w: World, s: Staff): Dept | undefined {
  return w.depts.find((d) => d.headId === s.id);
}

function avatar(w: World, s: Staff, ui: UiState, boss = false): string {
  const st = bestStep(s);
  const ramp = w.day < s.rampUntil && !w.mods.noRamp;
  const on = ui.picked.includes(s.id);
  const moved = ui.moved?.ids.includes(s.id) ?? false;
  return `<button class="av${moved ? " moved" : ""}${boss ? " boss" : ""}${ramp ? " ramp" : ""}${on ? " on" : ""}" style="--c:${STEP_COLOR[st]}" data-staff="${s.id}" aria-label="${esc(s.name)}">${boss ? '<span class="cr">👑</span>' : ""}${esc(s.name[0]!)}<span class="lv">${s.skills[st]}</span></button>`;
}

export function rankOf(cleared: boolean, revenue: number): string {
  if (!cleared) return revenue >= 1500 ? "C" : "D";
  if (revenue >= 3800) return "S";
  if (revenue >= 3400) return "A";
  return "B";
}

function deptStatus(w: World, d: Dept, eff: number, own: number): string {
  const out: string[] = [];
  if (d.parentId !== null && d.headId === null && members(w, d.id).length > 0) out.push(`<span class="badge bad">部署長なし 能率${pct(eff)}</span>`);
  else if (own < 0.999 && (d.parentId === null || d.headId !== null)) out.push(`<span class="badge bad">管理不足 能率${pct(eff)}</span>`);
  else if (eff < 0.999) out.push(`<span class="badge warn">上の管理不足 能率${pct(eff)}</span>`);
  const steps = workableSteps(w, d.id);
  if (steps.length === 0 && members(w, d.id).length > 0) out.push(`<span class="badge bad">担当の仕事なし</span>`);
  return out.join(" ");
}

function deptCard(w: World, d: Dept, ui: UiState, eff: Map<number, number>, own: Map<number, number>): string {
  const isRoot = d.parentId === null;
  const ppl = members(w, d.id).filter((s) => s.id !== d.headId);
  const head = d.headId !== null ? getStaff(w, d.headId) : null;
  const owned = STEPS.filter((st) => w.stepOwner[st] === d.id);
  const chips = owned.map((st) => `<span class="tag" style="background:${STEP_COLOR[st]}">${STEP_LABEL[st]}</span>`).join("");
  const helps = owned.length === 0 && !isRoot ? workableSteps(w, d.id).map((st) => `<span class="tag" style="background:${STEP_COLOR[st]};opacity:.55">${STEP_LABEL[st]}</span>`).join("") : "";
  const subs = subordinateCount(w, d.id);
  const capN = spanCap(w, isRoot ? TUNING.presidentManage : (head?.manage ?? 0));
  const target = ui.picked.length > 0 && ui.picked.some((id) => getStaff(w, id).deptId !== d.id);
  const status = deptStatus(w, d, eff.get(d.id) ?? 1, own.get(d.id) ?? 1);
  const bossHtml = isRoot
    ? `<button class="av boss pres" data-dept="${d.id}" aria-label="社長"><span class="cr">👑</span>社</button>`
    : head
      ? avatar(w, head, ui, true)
      : ppl.length > 0
        ? `<span class="empty">部署長なし</span>`
        : "";
  const kids = children(w, d.id);
  const flash = ui.moved?.dept === d.id;
  return `<div class="dept${target ? " target" : ""}${flash ? " flash" : ""}${status.includes("bad") ? " warn" : ""}" data-drop="${d.id}">
    ${target ? `<button class="moveto" data-moveto="${d.id}">⬇ ここへ移す</button>` : ""}
    <div class="dh"><button class="name" data-dept="${d.id}">${esc(d.name)}</button>${chips}${helps}<span class="meta">部下 ${subs}/${capN}人</span></div>
    ${status ? `<div style="margin-top:4px">${status}</div>` : ""}
    <div class="people">${bossHtml}${ppl.map((s) => avatar(w, s, ui)).join("")}</div>
  </div>${kids.length ? `<div class="kids">${kids.map((k) => deptCard(w, k, ui, eff, own)).join("")}</div>` : ""}`;
}

function jobDot(w: World, j: Job): string {
  if (j.phase === "approval") return `<i class="dot a"></i>`;
  const left = j.deadlineDay - w.day;
  const cls = j.late ? "r" : left <= 2 ? "y" : "";
  return `<i class="dot ${cls}"></i>`;
}

/** 一番詰まっている工程(仕事量 ÷ 作業できる人の力) */
export function hotStep(w: World): { step: Step; ratio: number } {
  const load = stepLoad(w);
  let best: { step: Step; ratio: number } = { step: "make", ratio: 0 };
  for (const st of STEPS) {
    let power = 0;
    for (const s of w.staff) if (isWithin(w, s.deptId, w.stepOwner[st]) && !isHeadOf(w, s)) power += s.skills[st] / 3;
    const r = load[st].work / Math.max(0.3, power);
    if (r > best.ratio) best = { step: st, ratio: r };
  }
  return best;
}

function flow(w: World): string {
  const hot = hotStep(w);
  return `<div class="flow">${STEPS.map((st, i) => {
    const jobs = w.jobs.filter((j) => jobStep(j) === st);
    const appr = w.approval[st] !== "none" ? `<span class="tag" style="background:#8b6fd0">承認</span>` : "";
    const dots = jobs.slice(0, 40).map((j) => jobDot(w, j)).join("") + (jobs.length > 40 ? "…" : "");
    const isHot = hot.step === st && hot.ratio >= 3;
    return `${i ? '<span class="arrow">▶</span>' : ""}<button class="fstep${isHot ? " hot" : ""}" data-step="${st}"><div class="nm" style="color:${STEP_COLOR[st]}">${STEP_LABEL[st]}${isHot ? " 🔥" : ""}</div><div class="q">${jobs.length}件 ${appr}</div><div class="dots">${dots}</div></button>`;
  }).join("")}</div>`;
}

/** 状況に合わせた、ひとことの助言(一番大事なもの1つ) */
export function hint(w: World, eff: Map<number, number>, own: Map<number, number>): string {
  if (w.day === 0) return "▶ を押すと時間が進みます。注文は <b>見積→制作→検査</b> の順に進み、期限までに終わらせると売上になります。";
  for (const d of w.depts) {
    if (d.parentId !== null && d.headId === null && members(w, d.id).length > 0)
      return `<b>${esc(d.name)}</b>に部署長がいません(能率${pct(eff.get(d.id) ?? 0)})。部署名をタップして、部署長を選びましょう。`;
  }
  const root = w.depts.find((d) => d.parentId === null)!;
  if ((own.get(root.id) ?? 1) < 0.999)
    return `社長の部下が多すぎます(${subordinateCount(w, root.id)}人)。部署名「本社」をタップして <b>工程の部署</b> を作り、部署長に任せましょう。`;
  for (const d of w.depts) {
    if (d.headId !== null && (own.get(d.id) ?? 1) < 0.999)
      return `<b>${esc(d.name)}</b>の部署長の部下が多すぎます。部署名をタップして、下に<b>チーム</b>を作って分けましょう。`;
  }
  for (const d of w.depts) {
    if (workableSteps(w, d.id).length === 0 && members(w, d.id).length > 0) return `<b>${esc(d.name)}</b>の人は、担当の仕事がありません。工程を受け持たせるか、人を移しましょう。`;
  }
  const hot = hotStep(w);
  if (hot.ratio >= 3) return `<b>${STEP_LABEL[hot.step]}</b>が詰まっています🔥。${STEP_LABEL[hot.step]}が得意な人(${STEP_LABEL[hot.step]}の色)を、その工程の部署へ移しましょう。`;
  if (w.stats.returns >= 6 && STEPS.every((st) => w.approval[st] === "none"))
    return `客からの差し戻しが${w.stats.returns}件。工程(上の 見積・制作・検査)をタップして<b>承認</b>をつけると、ミスを早く見つけられます。`;
  const late = w.jobs.filter((j) => !j.late && j.deadlineDay - w.day <= 2).length;
  if (late > 0) return `期限が近い注文が${late}件(黄色の点)。期限を過ぎると信用❤️が減ります。`;
  return "人の丸をタップして選び、移したい部署の「ここへ移す」をタップすると異動できます。部署名をタップすると、部署長や受け持ちを変えられます。";
}

export function header(w: World, ui: UiState): string {
  const wk = Math.min(TUNING.weeks, weekOf(w.day + 1));
  const hearts = `${w.trust <= 3 ? "💔" : "❤️"}<b style="color:${w.trust <= 3 ? "#d64545" : "inherit"}">${w.trust}</b><small>/${TUNING.trustMax}</small>`;
  const news = nextWeekNews(wk + 1);
  const prog = Math.min(1, w.day / (TUNING.weeks * 7));
  return `<div class="hdr"><div class="hrow"><span class="wk">${wk}週目<small>/${TUNING.weeks}</small></span><span class="hearts" title="信用">${hearts}</span><span class="money">💰${w.stats.revenue}</span>
  <span class="spd">${(["pause", "normal", "fast"] as Speed[]).map((s) => `<button data-speed="${s}" class="${ui.speed === s ? "on" : ""}" aria-label="${s}">${{ pause: "⏸", normal: "▶", fast: "⏩" }[s]}</button>`).join("")}</span></div>
  <div class="bar"><i style="width:${prog * 100}%"></i></div>${news.length && w.day % 7 >= 3 ? `<div class="news">📣 来週: ${esc(news.join(" / "))}</div>` : ""}</div>`;
}

export function main(w: World, ui: UiState): string {
  const { effect, own } = manageEffects(w);
  const root = w.depts.find((d) => d.parentId === null)!;
  let sel = "";
  if (ui.picked.length > 0) {
    const ps = ui.picked.map((id) => getStaff(w, id));
    const one = ps.length === 1 ? ps[0]! : null;
    const headD = one ? isHeadOf(w, one) : undefined;
    sel = `<div class="sel"><div>${one ? `<b>${esc(one.name)}</b>${headD ? `(${esc(headD.name)}の部署長)` : ""}<br><span style="font-size:12px">${skillText(one)}</span>` : `<b>${ps.length}人</b>を選択中`}<br><span style="font-size:12px">${w.depts.length > 1 ? "→ 移したい部署の「ここへ移す」をタップ" : "→ 移せる部署がまだありません。部署名「本社」をタップして、先に部署を作りましょう"}</span></div>
    <div class="btns">${one && !headD && one.deptId !== root.id ? `<button class="btn sm" data-act="make-head">部署長にする</button>` : ""}<button class="btn sm" data-act="unpick">やめる</button></div></div>`;
  } else {
    sel = `<div class="hint">💡 ${hint(w, effect, own)}</div>`;
  }
  return `${flow(w)}<div class="legend"><span><i style="background:var(--sales)"></i>見積が得意</span><span><i style="background:var(--make)"></i>制作が得意</span><span><i style="background:var(--check)"></i>検査が得意</span><span>数字=能力</span></div>
  ${sel}<div class="tree">${deptCard(w, root, ui, effect, own)}</div>
  <div class="foot"><button class="btn sm" data-act="help">遊び方</button><button class="btn sm" data-act="restart">最初から</button></div>`;
}

function seg<T extends string>(act: string, cur: T, opts: [T, string][], extra = ""): string {
  return `<div class="seg">${opts.map(([v, l]) => `<button class="${v === cur ? "on" : ""}" data-act="${act}" data-v="${v}"${extra}>${l}</button>`).join("")}</div>`;
}

export function sheet(w: World, ui: UiState): string {
  const s = ui.sheet;
  if (!s) return "";
  if (s.kind === "help") return `<div class="shade" data-act="close"><div class="sheet" data-stop>${helpHtml()}</div></div>`;
  if (s.kind === "step") {
    const st = s.step;
    const owner = getDept(w, w.stepOwner[st]);
    const load = stepLoad(w)[st];
    return `<div class="shade" data-act="close"><div class="sheet" data-stop><button class="x" data-act="close">✕</button>
    <h2 style="color:${STEP_COLOR[st]}">工程「${STEP_LABEL[st]}」</h2>
    <p class="note">待ち ${load.queued}件(残りの作業 ${load.work.toFixed(1)}人日)・承認待ち ${load.approval}件</p>
    <h3>受け持つ部署</h3><div class="row">${w.depts.map((d) => `<button class="btn sm${d.id === owner.id ? " pri" : ""}" data-act="owner" data-step="${st}" data-v="${d.id}">${esc(d.name)}</button>`).join("")}</div>
    <p class="note">受け持つ部署と、その下の部署の人が、この工程の作業をします。</p>
    <h3>承認(終わった作業を確認する人)</h3>${seg("approval", w.approval[st], [["none", "なし"], ["head", "部署長"], ["above", "その上の上司"]], ` data-step="${st}"`)}
    <p class="note">承認をつけると、ミスの多くを客に渡す前に見つけて、半分の手間で直せます。ただし承認する人の時間を使い(1件 ${TUNING.approvalTime}日)、その人の管理や作業が減ります。いまのミスの確率は能力3で${pct(Math.max(0, TUNING.mistakeBase - TUNING.mistakePerSkill * 3 - w.mods.mistakeDown))}。</p></div></div>`;
  }
  const d = w.depts.find((x) => x.id === s.id);
  if (!d) return "";
  const isRoot = d.parentId === null;
  const ppl = members(w, d.id);
  const head = d.headId !== null ? getStaff(w, d.headId) : null;
  const subs = subordinateCount(w, d.id);
  const mg = isRoot ? TUNING.presidentManage : (head?.manage ?? 0);
  const need = manageNeed(w, d.id);
  const { effect } = manageEffects(w);
  const owned = STEPS.filter((st) => w.stepOwner[st] === d.id);
  const work = workableSteps(w, d.id);
  const others = w.depts.filter((x) => x.id !== d.id && !isWithin(w, x.id, d.id));
  return `<div class="shade" data-act="close"><div class="sheet" data-stop><button class="x" data-act="close">✕</button>
  <h2>${esc(d.name)}</h2>
  <p class="note">${isRoot ? "社長(管理能力3)が直接みる部署です。" : head ? `部署長: ${esc(head.name)}(管理${head.manage})` : "部署長がいません。"} 部下 ${subs}人 / 目安 ${spanCap(w, mg)}人。管理に1日の${pct(Math.min(9, need))}を使います。能率 ${pct(effect.get(d.id) ?? 1)}。<br>作業できる工程: ${work.map((x) => STEP_LABEL[x]).join("・") || "なし"}</p>
  ${isRoot ? "" : `<h3>部署長を選ぶ(管理と承認をして、残りの時間で作業)</h3><div class="plist">${ppl.map((p) => `<button class="pitem${p.id === d.headId ? " on" : ""}" data-act="head" data-v="${p.id}"><span>${p.id === d.headId ? "👑 " : ""}<b>${esc(p.name)}</b></span><span class="sk">管理${p.manage}・目安${spanCap(w, p.manage)}人 / ${skillText(p)}</span></button>`).join("") || '<p class="note">人がいません。人を選んで、この部署をタップすると移せます。</p>'}${d.headId !== null ? `<button class="btn sm" data-act="head" data-v="">部署長をやめさせる</button>` : ""}</div>`}
  <h3>この部署が受け持つ工程</h3><div class="row">${STEPS.map((st) => `<button class="btn sm${owned.includes(st) ? " pri" : ""}" data-act="owner" data-step="${st}" data-v="${d.id}">${STEP_LABEL[st]}${owned.includes(st) ? " ✓" : ""}</button>`).join("")}</div>
  <h3>下に部署を作る</h3><div class="row">${STEPS.map((st) => `<button class="btn sm" data-act="create" data-step="${st}">${STEP_LABEL[st]}の部署</button>`).join("")}<button class="btn sm" data-act="create" data-step="">チーム(この部署の仕事を手伝う)</button></div>
  <p class="note">工程の部署を作ると、その工程の受け持ちが新しい部署に移ります。チームは、この部署の工程を一緒にやる下の部署です(部署長の部下を分けられます)。</p>
  ${isRoot ? "" : `<h3>置き場所(上の部署)</h3><div class="row">${others.map((x) => `<button class="btn sm${x.id === d.parentId ? " pri" : ""}" data-act="parent" data-v="${x.id}">${esc(x.name)}</button>`).join("")}</div>
  <h3>部署をなくす</h3><button class="btn sm bad" data-act="delete">なくす(中の人と受け持ちは上の部署へ)</button>`}
  </div></div>`;
}

export function helpHtml(): string {
  return `<button class="x" data-act="close">✕</button><h2>遊び方</h2><div class="how" style="margin:8px 0">
  <b>目的</b>: 社員4人の会社を${TUNING.weeks}週間つぶさずに育て、売上💰を増やす。<br>
  <b>注文</b>は 見積→制作→検査 の順に進みます。期限を過ぎると<b>信用❤️</b>が1つ減り、0になると終わり。遅れゼロの週は❤️が1つ戻ります。<br>
  <b>毎週</b>、カードを1枚えらびます(入社・仕組み・研修)。注文はだんだん増え、急ぎ・大口の注文も来ます。<br>
  <b>異動</b>: 人の丸をタップ → 移したい部署の「ここへ移す」をタップ。慣れるまで数日、能率が下がります(半透明)。<br>
  <b>部署長</b>: 部下が多すぎると管理が追いつかず、部署全体の能率が落ちます。目安は「部下 ○/○人」。部署を分けて、部署長に任せましょう。<br>
  <b>承認</b>: 工程をタップして設定。ミスを早く見つけられますが、承認する人の時間を使います。<br>
  色は得意な工程(<span style="color:var(--sales)">見積</span>・<span style="color:var(--make)">制作</span>・<span style="color:var(--check)">検査</span>)、数字はその能力(3がふつう)。</div>`;
}

export function draftModal(w: World): string {
  if (!w.draft) return "";
  const wk = weekOf(w.day + 1);
  const news = nextWeekNews(wk);
  const kindLabel = { hire: "入社", perk: "仕組み", train: "研修", trust: "信用" } as const;
  return `<div class="shade center"><div class="modal"><h2>${wk}週目がはじまります</h2>
  <p class="note">カードを1枚えらんでください。社員 ${w.staff.length}人・信用 ${w.trust}・いちばん忙しい工程は <b style="color:${STEP_COLOR[hotStep(w).step]}">${STEP_LABEL[hotStep(w).step]}</b>。</p>${news.length ? `<div class="newsbox">📣 今週から: ${esc(news.join(" / "))}</div>` : ""}
  <div class="cards">${w.draft.map((c, i) => `<button class="card" data-card="${i}"><span class="ic">${c.icon}</span><span><span class="t">${esc(c.title)}</span><span class="k ${c.kind}">${kindLabel[c.kind]}</span><div class="d">${esc(c.desc)}${c.hires ? `<br>→ ${c.hires.map((h) => esc(getDept(w, homeDept(w, h)).name)).join("・")}に入ります` : ""}</div></span></button>`).join("")}</div></div></div>`;
}

function sparkline(w: World): string {
  const h = w.history;
  if (h.length < 2) return "";
  const maxOpen = Math.max(5, ...h.map((x) => x.open));
  const W = 300;
  const H = 60;
  const pts = (f: (x: (typeof h)[0]) => number, max: number) =>
    h.map((x, i) => `${((i / (h.length - 1)) * W).toFixed(1)},${(H - (f(x) / max) * H).toFixed(1)}`).join(" ");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline fill="none" stroke="#d64545" stroke-width="2" points="${pts((x) => x.open, maxOpen)}"/><polyline fill="none" stroke="#2f5fb3" stroke-width="2" points="${pts((x) => x.staff, Math.max(...h.map((x) => x.staff)))}"/></svg><div class="legend" style="padding:0"><span style="color:#d64545">― たまった注文</span><span style="color:#2f5fb3">― 社員数</span></div>`;
}

export function endModal(w: World, ui: UiState, isNewBest: boolean): string {
  if (!w.over) return "";
  const cleared = w.over === "clear";
  const rank = rankOf(cleared, w.stats.revenue);
  const weeks = cleared ? TUNING.weeks : Math.floor(w.day / 7);
  const best = ui.best;
  return `<div class="shade center"><div class="modal"><h2>${cleared ? "🎉 16週間、会社を守りきった!" : `💀 信用がなくなりました(${weekOf(w.day)}週目)`}</h2>
  <div class="rank" style="color:${cleared ? "#2f5fb3" : "#888"}">${rank}</div>
  ${isNewBest ? '<p style="text-align:center;font-weight:800;color:#d64545;margin:0">最高記録!</p>' : ""}
  <div class="stats"><div>売上<b>💰${w.stats.revenue}</b></div><div>生き残った週<b>${weeks}週</b></div><div>完了(期限内)<b>${w.stats.onTime}件</b></div><div>期限切れ<b>${w.stats.late}件</b></div><div>社員<b>${w.staff.length}人</b></div><div>部署<b>${w.depts.length}つ</b></div></div>
  ${sparkline(w)}
  <p class="note">ランク: B=クリア / A=クリア+売上3400 / S=クリア+売上3800${best ? `<br>これまでの最高: ${best.rank}(${best.cleared ? "クリア" : `${best.weeks}週`}・💰${best.revenue})` : ""}</p>
  <div class="foot"><button class="btn pri big" data-act="new">もう一度</button><button class="btn" data-act="view">組織図を見る</button></div></div></div>`;
}

export function titleScreen(ui: UiState): string {
  const best = ui.best;
  return `<div class="title"><div style="font-size:56px">🏢</div><h1>組織構造ゲーム</h1><p class="lead">社員4人の会社を、${TUNING.weeks}週間で大きく育てよう</p>
  <div class="how">📦 注文は <b>見積→制作→検査</b> の順に流れる<br>👥 人を動かし、部署を作り、<b>部署長</b>を選ぶ<br>🃏 毎週 <b>カード</b>を1枚(入社・仕組み・研修)<br>❤️ 期限切れで信用が減る。0で終わり</div>
  ${best ? `<p class="note">最高記録: <b>${best.rank}</b>(${best.cleared ? "クリア" : `${best.weeks}週`}・💰${best.revenue})</p>` : ""}
  <div class="foot">${ui.hasSave ? `<button class="btn pri big" data-act="continue">つづきから</button><button class="btn big" data-act="new">はじめから</button>` : `<button class="btn pri big" data-act="new">はじめる</button>`}</div></div>`;
}

export { JOB_KINDS, bossManage };
