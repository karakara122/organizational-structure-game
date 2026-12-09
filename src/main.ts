import { GAME_TITLE, SAVE_KEY } from "./config";
import {
  bestStep,
  members,
  chooseCard,
  createDept,
  createWorld,
  deleteDept,
  getStaff,
  moveStaff,
  setApproval,
  setHead,
  setParent,
  setStepOwner,
  stepDay,
  TUNING,
} from "./game";
import type { ActionResult, ApprovalChoice, Step, World } from "./game";
import { STYLE } from "./ui/style";
import { draftModal, endModal, esc, header, main, rankOf, sheet, titleScreen } from "./ui/view";
import type { Best, Speed, UiState } from "./ui/view";

/** 1日進める間隔(ミリ秒) */
const INTERVAL: Record<Speed, number | null> = { pause: null, normal: 1600, fast: 450 };
const FORMAT = 2;
const BEST_KEY = `${SAVE_KEY}-best`;

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function store(key: string, v: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // 保存できない環境でも遊べるように
  }
}

const app = document.getElementById("app")!;
document.title = GAME_TITLE;
const style = document.createElement("style");
style.textContent = STYLE;
document.head.appendChild(style);

const saved = load<{ format: number; world: World }>(SAVE_KEY);
let world: World | null = saved && saved.format === FORMAT && saved.world && !saved.world.over ? saved.world : null;
const ui: UiState = { screen: "title", speed: "pause", picked: [], sheet: null, confirm: null, best: load<Best>(BEST_KEY), hasSave: world !== null, moved: null };
let newBest = false;

app.innerHTML = `<div id="hdr"></div><div id="main"></div><div id="sheet"></div><div id="modal"></div><div class="toasts" id="toasts"></div>`;
const el = (id: string) => document.getElementById(id)!;
const last: Record<string, string> = {};
function put(id: string, html: string): void {
  if (last[id] === html) return;
  last[id] = html;
  el(id).innerHTML = html;
}

function toast(text: string, cls = ""): void {
  const t = document.createElement("div");
  t.className = `toast ${cls}`;
  t.textContent = text;
  el("toasts").appendChild(t);
  setTimeout(() => t.remove(), 2300);
  while (el("toasts").children.length > 3) el("toasts").firstElementChild?.remove();
}

function draw(): void {
  if (ui.screen === "title" || !world) {
    put("hdr", "");
    put("main", titleScreen(ui));
    put("sheet", ui.sheet?.kind === "help" ? sheet(createWorld(1), ui) : "");
    put("modal", "");
    return;
  }
  put("hdr", header(world, ui));
  put("main", main(world, ui));
  put("sheet", sheet(world, ui));
  put(
    "modal",
    ui.confirm === "restart"
      ? `<div class="shade center"><div class="modal"><h2>最初からやりなおしますか?</h2><p class="note">いまの会社は消えます。</p><div class="foot"><button class="btn bad" data-act="new">やりなおす</button><button class="btn" data-act="cancel">やめる</button></div></div></div>`
      : world.over && !viewOnly
        ? endModal(world, ui, newBest)
        : draftModal(world),
  );
}
let viewOnly = false;

function persist(): void {
  if (world) store(SAVE_KEY, { format: FORMAT, world });
}

let timer: number | undefined;
function schedule(): void {
  window.clearInterval(timer);
  const ms = INTERVAL[ui.speed];
  if (ms === null || !world) return;
  timer = window.setInterval(tick, ms);
}

function tick(): void {
  if (!world) return;
  if (world.draft || world.over) {
    return;
  }
  world.events = [];
  stepDay(world);
  let lates = 0;
  let earned = 0;
  let returns = 0;
  for (const e of world.events) {
    if (e.type === "late") lates++;
    else if (e.type === "done") earned += e.value ?? 0;
    else if (e.type === "return") returns++;
    else if (e.type === "trust") toast(`❤️ ${e.text}`, "good");
  }
  if (returns > 0) toast(`↩ ミスで客から差し戻し ${returns}件`);
  if (lates > 0) {
    toast(`⏰ 期限切れ ${lates}件  信用 −${lates}`, "late");
    navigator.vibrate?.(60);
  }
  if (earned > 0) popMoney(earned);
  world.events = [];
  if (world.over) onOver();
  else if (world.draft) {
    ui.picked = [];
    ui.sheet = null;
  }
  persist();
  draw();
}

function popMoney(v: number): void {
  const m = el("hdr").querySelector(".money");
  if (!m) return;
  const r = m.getBoundingClientRect();
  const p = document.createElement("div");
  p.className = "pop";
  p.textContent = `+${v}`;
  p.style.left = `${r.left}px`;
  p.style.top = `${r.bottom}px`;
  document.body.appendChild(p);
  setTimeout(() => p.remove(), 1000);
}

function onOver(): void {
  if (!world) return;
  ui.speed = "pause";
  schedule();
  const cleared = world.over === "clear";
  const cur: Best = { weeks: cleared ? TUNING.weeks : Math.floor(world.day / 7), revenue: world.stats.revenue, cleared, rank: rankOf(cleared, world.stats.revenue) };
  const b = ui.best;
  newBest = !b || cur.cleared > b.cleared || (cur.cleared === b.cleared && (cur.weeks > b.weeks || (cur.weeks === b.weeks && cur.revenue > b.revenue)));
  if (newBest) {
    ui.best = cur;
    store(BEST_KEY, cur);
  }
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* 何もしない */
  }
}

function result(r: ActionResult, okText?: string): void {
  if (!r.ok) toast(r.reason, "late");
  else if (okText) toast(okText);
  persist();
}

function newGame(): void {
  world = createWorld(Math.floor(Math.random() * 1_000_000) + 1);
  ui.screen = "game";
  ui.picked = [];
  ui.sheet = null;
  ui.confirm = null;
  ui.speed = "pause";
  newBest = false;
  viewOnly = false;
  persist();
  schedule();
}

function handle(t: HTMLElement): void {
  const sp = t.closest<HTMLElement>("[data-speed]");
  if (sp) {
    ui.speed = sp.dataset.speed as Speed;
    schedule();
    return;
  }
  const card = t.closest<HTMLElement>("[data-card]");
  if (card && world?.draft) {
    const c = chooseCard(world, Number(card.dataset.card));
    if (c?.kind === "hire") toast(`🎉 ${c.hires?.map((h) => h.name).join("・")} が入社しました`, "good");
    else if (c) toast(`${c.icon} ${c.title}`, "good");
    if (ui.speed === "pause") {
      ui.speed = "normal";
    }
    schedule();
    persist();
    return;
  }
  const actEl = t.closest<HTMLElement>("[data-act]");
  const act = actEl?.dataset.act;
  // シートの中のタップは、外側(閉じる)に伝えない
  if (act === "close" && t.closest("[data-stop]") && !t.closest(".x")) return;
  if (act) {
    const v = actEl!.dataset.v ?? "";
    const step = actEl!.dataset.step as Step | undefined;
    switch (act) {
      case "new":
        newGame();
        return;
      case "continue":
        ui.screen = "game";
        schedule();
        return;
      case "restart":
        ui.confirm = "restart";
        return;
      case "cancel":
        ui.confirm = null;
        return;
      case "view":
        viewOnly = true;
        return;
      case "help":
        ui.sheet = { kind: "help" };
        return;
      case "close":
        ui.sheet = null;
        return;
      case "unpick":
        ui.picked = [];
        return;
      case "make-head": {
        if (!world || ui.picked.length !== 1) return;
        const s = getStaff(world, ui.picked[0]!);
        result(setHead(world, s.deptId, s.id), `👑 ${s.name}が部署長になりました`);
        ui.picked = [];
        return;
      }
    }
    if (!world || !ui.sheet) return;
    const deptId = ui.sheet.kind === "dept" ? ui.sheet.id : null;
    switch (act) {
      case "approval":
        if (step) result(setApproval(world, step, v as ApprovalChoice));
        return;
      case "owner":
        if (step) result(setStepOwner(world, step, Number(v)));
        return;
      case "head":
        if (deptId !== null) result(setHead(world, deptId, v === "" ? null : Number(v)));
        return;
      case "create":
        if (deptId !== null) {
          const r = createDept(world, deptId, (step as Step) || null);
          if (r.ok && r.id) {
            ui.sheet = null;
            toast(staffNewDept(world, deptId, r.id, (step as Step) || null), "good");
          } else result(r);
        }
        return;
      case "parent":
        if (deptId !== null) result(setParent(world, deptId, Number(v)));
        return;
      case "delete":
        if (deptId !== null) {
          result(deleteDept(world, deptId));
          ui.sheet = null;
        }
        return;
    }
    return;
  }
  if (!world || world.over) {
    return;
  }
  const staffEl = t.closest<HTMLElement>("[data-staff]");
  if (staffEl) {
    const id = Number(staffEl.dataset.staff);
    // 選んでいる人がいて、別の部署の人をタップしたら、その部署へ移す
    const s = getStaff(world, id);
    if (ui.picked.length > 0 && !ui.picked.includes(id) && ui.picked.every((p) => getStaff(world!, p).deptId !== s.deptId)) {
      moveTo(s.deptId);
      return;
    }
    ui.picked = ui.picked.includes(id) ? ui.picked.filter((x) => x !== id) : [...ui.picked, id];
    return;
  }
  const mt = t.closest<HTMLElement>("[data-moveto]");
  if (mt && ui.picked.length > 0) {
    moveTo(Number(mt.dataset.moveto));
    return;
  }
  const deptBtn = t.closest<HTMLElement>("[data-dept]");
  if (deptBtn && ui.picked.length === 0) {
    ui.sheet = { kind: "dept", id: Number(deptBtn.dataset.dept) };
    return;
  }
  const stepBtn = t.closest<HTMLElement>("[data-step]");
  if (stepBtn && ui.picked.length === 0) {
    ui.sheet = { kind: "step", step: stepBtn.dataset.step as Step };
    return;
  }
  const drop = t.closest<HTMLElement>("[data-drop]");
  if (drop && ui.picked.length > 0) moveTo(Number(drop.dataset.drop));
}

/** 新しい部署に人を入れて、部署長を決める(手間を減らすため。あとで自由に変えられる) */
function staffNewDept(w: World, parentId: number, id: number, step: Step | null): string {
  const parent = w.depts.find((d) => d.id === parentId)!;
  const pool = members(w, parentId).filter((s) => s.id !== parent.headId);
  const movers = step ? pool.filter((s) => bestStep(s) === step) : pool.slice(Math.ceil(pool.length / 2));
  for (const s of movers) moveStaff(w, s.id, id);
  const d = w.depts.find((x) => x.id === id)!;
  const cand = members(w, id).sort((a, b) => b.manage - a.manage)[0];
  if (cand) setHead(w, id, cand.id);
  persist();
  if (movers.length === 0) return `「${d.name}」を作りました。人を選んで、この部署をタップすると移せます`;
  return `「${d.name}」を作り、${movers.length}人を移しました${cand ? `(部署長: ${cand.name})` : ""}`;
}

let movedTimer: number | undefined;
function moveTo(deptId: number): void {
  if (!world) return;
  const movers = ui.picked.filter((id) => getStaff(world!, id).deptId !== deptId);
  if (movers.length === 0) {
    ui.picked = [];
    return;
  }
  for (const id of movers) moveStaff(world, id, deptId);
  const d = world.depts.find((x) => x.id === deptId)!;
  toast(`✅ ${movers.length === 1 ? getStaff(world, movers[0]!).name : `${movers.length}人`} を ${d.name} に移しました`, "good");
  ui.picked = [];
  ui.moved = { ids: movers, dept: deptId };
  window.clearTimeout(movedTimer);
  movedTimer = window.setTimeout(() => {
    ui.moved = null;
    draw();
  }, 2600);
  persist();
}

app.addEventListener("click", (ev) => {
  handle(ev.target as HTMLElement);
  draw();
});

// 画面が隠れたら止める(スマホで別のアプリに切り替えたとき)
document.addEventListener("visibilitychange", () => {
  if (document.hidden && ui.speed !== "pause") {
    ui.speed = "pause";
    schedule();
    draw();
  }
});

draw();
void esc;
