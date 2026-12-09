// 自動プレイ(難しさの調整とテスト用)。
import { JOB_KIND_LIST, JOB_KINDS, STEPS, TUNING, type Step } from "./params";
import { bestStep, children, getDept, isWithin, members, subordinateCount } from "./org";
import { arrivalRate, chooseCard, createWorld, stepDay, stepLoad } from "./sim";
import { createDept, moveStaff, setApproval, setHead, setStepOwner } from "./actions";
import type { World } from "./types";

export interface Bot {
  name: string;
  /** 週の始めに選ぶカードの番号 */
  pick: (w: World) => number;
  /** 毎日、計算の前に呼ぶ */
  act: (w: World) => void;
}

/** 何もしない:入社カードだけ取り、組織は変えない */
export const idleBot: Bot = { name: "放置", pick: () => 0, act: () => {} };

function bottleneck(w: World): Step {
  const load = stepLoad(w);
  const per = (st: Step) => load[st].work / Math.max(0.5, w.staff.filter((s) => bestStep(s) === st).length);
  return [...STEPS].sort((a, b) => per(b) - per(a))[0]!;
}

function pickSmart(w: World): number {
  const cards = w.draft!;
  const bn = bottleneck(w);
  let best = 0;
  let bestScore = -1;
  cards.forEach((c, i) => {
    let sc = 0;
    if (c.kind === "hire") sc = 5 + (c.hires ?? []).length * 2 + ((c.hires ?? []).some((h) => bestStep(h) === bn) ? 2 : 0);
    if (c.kind === "perk") sc = ["oneonone", "checklist", "chat"].includes(c.id) ? 6 : 4;
    if (c.kind === "train") sc = 4;
    if (c.kind === "trust") sc = w.trust <= 4 ? 10 : 2;
    if (sc > bestScore) {
      bestScore = sc;
      best = i;
    }
  });
  return best;
}

/** 部署長の候補:管理能力が高い人 */
function bestManager(w: World, deptId: number): number | null {
  const m = members(w, deptId).sort((a, b) => b.manage - a.manage || a.skills[bestStep(a)] - b.skills[bestStep(b)]);
  return m[0]?.id ?? null;
}

/** 部署長1人が管理できる部下の数 */
function cap(w: World, manage: number): number {
  return Math.floor((0.92 * manage) / (TUNING.manageTimePerSub * TUNING.normalSkill * w.mods.manageMul));
}

/** ふつうに組織を育てる:機能別に分け、部署が大きくなったら下に課を作る */
export function makeGrowBot(opts: { split?: boolean; approval?: boolean } = {}): Bot {
  const split = opts.split ?? true;
  return {
    name: split ? "育てる" : "機能別だけ",
    pick: pickSmart,
    act: (w) => {
      if (w.day % 7 !== 0) return;
      const root = w.rootId;
      // 1. 社長の部下が多すぎたら、本社の人が一番多い工程から部署にする
      for (let g = 0; g < 3 && subordinateCount(w, root) > cap(w, TUNING.presidentManage); g++) {
        const free = STEPS.filter((st) => w.stepOwner[st] === root);
        if (free.length === 0) break;
        const cnt = (st: Step) => members(w, root).filter((s) => bestStep(s) === st).length;
        const st = free.sort((a, b) => cnt(b) - cnt(a))[0]!;
        const r = createDept(w, root, st);
        if (!r.ok || !r.id) break;
        const movers = members(w, root).filter((s) => bestStep(s) === st);
        for (const s of movers) moveStaff(w, s.id, r.id);
        const h = bestManager(w, r.id);
        if (h !== null) setHead(w, r.id, h);
      }
      // 2. 工程ごとの仕事の量に合わせて、人を割り振る(本社にいる人と、余っている部署の人)
      balance(w);
      // 3. 部署長が空席なら任命。部下が多すぎたら、下に課を作って半分移す
      for (const d of [...w.depts]) {
        if (d.parentId === null) continue;
        if (d.headId === null && members(w, d.id).length >= 1) {
          const h = bestManager(w, d.id);
          if (h !== null) setHead(w, d.id, h);
        }
        const head = d.headId !== null ? w.staff.find((s) => s.id === d.headId)! : null;
        if (split && head && subordinateCount(w, d.id) > cap(w, head.manage) && w.depts.length < TUNING.maxDepts) {
          const r = createDept(w, d.id, null);
          if (r.ok && r.id) {
            const pool = members(w, d.id).filter((s) => s.id !== d.headId);
            for (const s of pool.slice(0, Math.floor(pool.length / 2))) moveStaff(w, s.id, r.id);
            const h = bestManager(w, r.id);
            if (h !== null) setHead(w, r.id, h);
          }
        }
      }
      // 4. 新しい課の人が部署長の下に入りきらないとき、課へ移す
      for (const d of w.depts) {
        const kids = children(w, d.id).filter((c) => !Object.values(w.stepOwner).includes(c.id));
        if (kids.length === 0 || d.headId === null) continue;
        const head = getDept(w, d.id).headId!;
        const mgr = w.staff.find((s) => s.id === head)!;
        const extra = subordinateCount(w, d.id) - cap(w, mgr.manage);
        const pool = members(w, d.id).filter((s) => s.id !== head);
        for (let i = 0; i < extra && i < pool.length; i++) {
          const k = kids.sort((a, b) => members(w, a.id).length - members(w, b.id).length)[0]!;
          moveStaff(w, pool[i]!.id, k.id);
        }
      }
      if (opts.approval ?? true) {
        if (w.stepOwner.make !== root) setApproval(w, "make", "head");
      }
      void setStepOwner;
    },
  };
}

/** 工程ごとの仕事の量(これからの見込み+今の待ち) */
function demand(w: World): Record<Step, number> {
  const load = stepLoad(w);
  const d = { sales: 0, make: 0, check: 0 } as Record<Step, number>;
  for (const k of JOB_KIND_LIST) for (const r of JOB_KINDS[k].route) d[r.step] += arrivalRate(k, w.day + 7) * r.work * 7;
  for (const st of STEPS) d[st] += load[st].work;
  return d;
}

/** 工程の受け持ち部署(とその下)にいる、作業する人の能力の合計 */
function power(w: World, st: Step): number {
  let p = 0;
  for (const s of w.staff) if (isWithin(w, s.deptId, w.stepOwner[st]) && !w.depts.some((d) => d.headId === s.id)) p += s.skills[st] / 3;
  return p;
}

function balance(w: World): void {
  const root = w.rootId;
  if (STEPS.every((st) => w.stepOwner[st] === root)) return;
  // 本社にいる人は、まず得意な工程へ(その工程がもう部署になっていれば)
  for (const s of [...members(w, root)]) {
    const to = w.stepOwner[bestStep(s)];
    if (to !== root) moveStaff(w, s.id, to);
  }
  if (STEPS.filter((st) => w.stepOwner[st] !== root).length < 2) return;
  for (let i = 0; i < 3; i++) {
    const d = demand(w);
    const ratio = (st: Step) => d[st] / Math.max(0.3, power(w, st));
    const sorted = [...STEPS].sort((a, b) => ratio(b) - ratio(a));
    const hi = sorted[0]!;
    const lo = sorted[2]!;
    if (ratio(hi) < ratio(lo) * 1.6) return;
    const donors = w.staff.filter((s) => isWithin(w, s.deptId, w.stepOwner[lo]) && !w.depts.some((x) => x.headId === s.id));
    if (donors.length <= 1) return;
    donors.sort((a, b) => b.skills[hi] - b.skills[lo] - (a.skills[hi] - a.skills[lo]));
    moveStaff(w, donors[0]!.id, w.stepOwner[hi]);
  }
}

/** 3週目の終わりに工程ごとの部署を3つ作り(画面の「部署を作る」と同じ人の入れ方)、あとは何もしない */
export function makeSplitOnceBot(day = 21): Bot {
  return {
    name: "1回だけ分ける",
    pick: () => 0,
    act: (w) => {
      if (w.day !== day) return;
      for (const st of STEPS) {
        const r = createDept(w, w.rootId, st);
        if (!r.ok || !r.id) continue;
        for (const s of members(w, w.rootId).filter((x) => bestStep(x) === st)) moveStaff(w, s.id, r.id);
        const cand = members(w, r.id).sort((a, b) => b.manage - a.manage)[0];
        if (cand) setHead(w, r.id, cand.id);
      }
    },
  };
}

export interface RunResult {
  seed: number;
  weeks: number;
  cleared: boolean;
  revenue: number;
  late: number;
  returns: number;
  staff: number;
  trust: number;
}

export function runBot(bot: Bot, seed: number): RunResult {
  const w = createWorld(seed);
  for (let guard = 0; guard < 1000 && !w.over; guard++) {
    if (w.draft) chooseCard(w, bot.pick(w));
    bot.act(w);
    stepDay(w);
  }
  return {
    seed,
    weeks: Math.floor(w.day / 7),
    cleared: w.over === "clear",
    revenue: w.stats.revenue,
    late: w.stats.late,
    returns: w.stats.returns,
    staff: w.staff.length,
    trust: w.trust,
  };
}
