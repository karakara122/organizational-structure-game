// 計算の核。画面から独立。1日ずつ計算する。
import { JOB_KIND_LIST, JOB_KINDS, RUSH_SEASONS, STEPS, TUNING, type JobKind, type Step } from "./params";
import { poisson, rand01, TAG } from "./rng";
import { homeDept, makeName, makeDraft, PERKS } from "./cards";
import {
  bossManage,
  bossOf,
  bossOrAbove,
  getDept,
  getStaff,
  isWithin,
  manageEffect,
  manageNeed,
  type BossKey,
} from "./org";
import type { Card, GameEvent, Job, World } from "./types";

const EPS = 1e-9;

export const weekOf = (day: number): number => Math.floor(Math.max(0, day - 1) / 7) + 1;

/** その日の、その種類の発生(件/日)の平均 */
export function arrivalRate(kind: JobKind, day: number): number {
  const spec = JOB_KINDS[kind];
  const wk = weekOf(day);
  if (wk < spec.fromWeek) return 0;
  let r = spec.base + spec.perWeek * (wk - spec.fromWeek);
  for (const s of RUSH_SEASONS) if (s.kind === kind && wk >= s.fromWeek && wk <= s.toWeek) r *= s.mul;
  return r;
}

/** 来週から始まること(予告) */
export function nextWeekNews(week: number): string[] {
  const out: string[] = [];
  for (const k of JOB_KIND_LIST) {
    if (JOB_KINDS[k].fromWeek === week && week > 1) out.push(`${JOB_KINDS[k].label}注文が来はじめます(期限${JOB_KINDS[k].limitDays}日)`);
  }
  for (const s of RUSH_SEASONS) {
    if (s.fromWeek === week) out.push(`繁忙期: ${JOB_KINDS[s.kind].label}注文が${s.mul}倍(${s.toWeek - s.fromWeek + 1}週間)`);
  }
  return out;
}

export function createWorld(seed: number): World {
  const w: World = {
    seed,
    day: 0,
    staff: [],
    depts: [{ id: 1, name: "本社", parentId: null, headId: null }],
    rootId: 1,
    stepOwner: { sales: 1, make: 1, check: 1 },
    approval: { sales: "none", make: "none", check: "none" },
    jobs: [],
    stats: { arrived: 0, completed: 0, onTime: 0, late: 0, returns: 0, caught: 0, revenue: 0 },
    trust: TUNING.trustStart,
    lateThisWeek: 0,
    mods: { mistakeDown: 0, handoffDays: TUNING.handoffDays, manageMul: 1, findUp: 0, noRamp: false, valueMul: 1 },
    perks: [],
    draft: null,
    over: null,
    events: [],
    nextJobId: 1,
    nextStaffId: 1,
    nextDeptId: 2,
    history: [],
  };
  const start: Step[] = ["sales", "make", "make", "check"];
  for (const st of start) {
    const skills = { sales: 2, make: 2, check: 2 };
    skills[st] = 3;
    w.staff.push({ id: w.nextStaffId, name: makeName(seed, w.nextStaffId), deptId: 1, skills, manage: 2 + (w.nextStaffId % 2), rampUntil: 0 });
    w.nextStaffId++;
  }
  return w;
}

function step(job: Job): Step {
  return JOB_KINDS[job.kind].route[job.stepIdx]!.step;
}

function emit(w: World, type: GameEvent["type"], text: string, value?: number): void {
  w.events.push({ day: w.day + 1, type, text, value });
  if (w.events.length > 200) w.events.splice(0, w.events.length - 200);
}

function passStep(w: World, job: Job, day: number, immediate: boolean): void {
  const route = JOB_KINDS[job.kind].route;
  const from = w.stepOwner[step(job)];
  let next: number | null = job.redo !== null ? (job.redo.shift() ?? null) : job.stepIdx + 1 < route.length ? job.stepIdx + 1 : null;
  if (next === null) {
    if (job.flaws.length === 0) {
      job.phase = "done";
      job.doneDay = day;
      job.assignee = null;
      return;
    }
    // 客からの差し戻し:ミスの出た工程をやり直す
    w.stats.returns++;
    emit(w, "return", `${JOB_KINDS[job.kind].label}注文が客から差し戻し`);
    job.redo = [...new Set(job.flaws)].sort((a, b) => a - b);
    job.flaws = [];
    next = job.redo.shift()!;
  }
  job.stepIdx = next;
  job.remaining = route[next]!.work;
  job.phase = "queued";
  job.assignee = null;
  const to = w.stepOwner[step(job)];
  job.availableOn = day + (immediate ? 0 : 1) + (to !== from ? w.mods.handoffDays : 0);
}

export function mistakeChance(w: World, skill: number): number {
  return Math.max(0, TUNING.mistakeBase - TUNING.mistakePerSkill * skill - w.mods.mistakeDown);
}

function finishStep(w: World, job: Job, skill: number, day: number): void {
  const st = step(job);
  const flawed = rand01(w.seed, TAG.mistake, job.id, job.stepIdx, job.attempt) < mistakeChance(w, skill);
  job.attempt++;
  job.assignee = null;
  if (w.approval[st] === "none") {
    if (flawed) job.flaws.push(job.stepIdx);
    passStep(w, job, day, true);
  } else {
    job.phase = "approval";
    job.pendingFlaw = flawed;
  }
}

export function approverOf(w: World, st: Step): BossKey {
  const owner = getDept(w, w.stepOwner[st]);
  if (w.approval[st] === "head") return bossOrAbove(w, owner.id);
  // その上の上司:本社なら社長
  if (owner.parentId === null) return "p";
  return bossOrAbove(w, owner.parentId);
}

/** 朝の承認待ちのために、先に取る時間 */
function approvalReserve(w: World, key: BossKey): number {
  const n = w.jobs.filter((j) => j.phase === "approval" && approverOf(w, step(j)) === key).length;
  return Math.min(1, n * TUNING.approvalTime);
}

/** 部署ごとの管理の効き(上の部署の管理不足も一部伝わる)。画面でも使う */
export function manageEffects(w: World): { effect: Map<number, number>; own: Map<number, number>; leftover: Map<BossKey, number> } {
  const own = new Map<number, number>();
  const leftover = new Map<BossKey, number>();
  for (const d of w.depts) {
    const key = bossOf(w, d.id);
    if (key === null) {
      own.set(d.id, TUNING.manageFloor);
      continue;
    }
    const need = manageNeed(w, d.id);
    const reserve = approvalReserve(w, key);
    own.set(d.id, manageEffect(need, 1 - reserve));
    leftover.set(key, Math.max(1 - need, reserve));
  }
  const effect = new Map<number, number>();
  const chain = (id: number): number => {
    const got = effect.get(id);
    if (got !== undefined) return got;
    const d = getDept(w, id);
    let e = own.get(id)!;
    if (d.parentId !== null) e *= 1 - TUNING.manageCascade * (1 - chain(d.parentId));
    effect.set(id, e);
    return e;
  };
  for (const d of w.depts) chain(d.id);
  return { effect, own, leftover };
}

/** 部署長が作業に使える時間:管理の残りから、今日の承認の見込みを引いたもの */
export function headWorkTime(w: World, deptId: number, leftover: Map<BossKey, number>): number {
  const key = bossOf(w, deptId);
  if (key === null || key === "p") return 0;
  const left = leftover.get(key) ?? 0;
  const pending = Math.min(1, approvalReserve(w, key) + TUNING.approvalTime * 2);
  const give = Math.max(0, left - pending);
  leftover.set(key, left - give);
  return give;
}

function pickJob(w: World, day: number, deptId: number, skills: Record<Step, number>): Job | null {
  let best: Job | null = null;
  for (const j of w.jobs) {
    if (j.phase !== "queued" || j.assignee !== null || j.availableOn > day) continue;
    if (!isWithin(w, deptId, w.stepOwner[step(j)])) continue;
    if (skills[step(j)] <= 0) continue;
    if (best === null || j.deadlineDay < best.deadlineDay || (j.deadlineDay === best.deadlineDay && j.id < best.id)) best = j;
  }
  return best;
}

export const isOver = (w: World): boolean => w.over !== null;

/** 1日ぶん進める */
export function stepDay(w: World): void {
  if (w.over || w.draft) return;
  const day = w.day + 1;

  // 1. 新しい業務
  JOB_KIND_LIST.forEach((kind, ki) => {
    const spec = JOB_KINDS[kind];
    const n = poisson(arrivalRate(kind, day), w.seed, TAG.arrival, day, ki);
    for (let i = 0; i < n; i++) {
      w.jobs.push({
        id: w.nextJobId++, kind, arrivedDay: day, deadlineDay: day + spec.limitDays, stepIdx: 0, remaining: spec.route[0]!.work,
        availableOn: day, assignee: null, phase: "queued", pendingFlaw: false, flaws: [], redo: null, attempt: 0, doneDay: null, late: false,
      });
      w.stats.arrived++;
    }
  });

  // 2. 管理と承認の時間
  const { effect, leftover } = manageEffects(w);

  // 3. 職員の作業
  const heads = new Set(w.depts.map((d) => d.headId).filter((x): x is number => x !== null));
  for (const s of w.staff) {
    let time = 1;
    let eff = effect.get(s.deptId) ?? TUNING.manageFloor;
    if (heads.has(s.id)) {
      // 部署長は、管理と承認の残りの時間で作業する(上の部署の管理の効きを受ける)
      const d = w.depts.find((x) => x.headId === s.id)!;
      time = headWorkTime(w, d.id, leftover);
      eff = d.parentId === null ? 1 : (effect.get(d.parentId) ?? 1);
      if (time <= EPS) continue;
    }
    const ramp = !w.mods.noRamp && day <= s.rampUntil ? TUNING.rampFactor : 1;
    for (let guard = 0; time > EPS && guard < 50; guard++) {
      let job = w.jobs.find((j) => j.assignee === s.id && j.phase === "queued") ?? null;
      if (!job) {
        job = pickJob(w, day, s.deptId, s.skills);
        if (!job) break;
        job.assignee = s.id;
      }
      const skill = s.skills[step(job)];
      const rate = (skill / TUNING.normalSkill) * eff * ramp;
      const use = Math.min(time, job.remaining / rate);
      job.remaining -= use * rate;
      time -= use;
      if (job.remaining <= EPS) {
        job.remaining = 0;
        finishStep(w, job, skill, day);
      } else break;
    }
  }

  // 4. 承認
  const waiting = w.jobs.filter((j) => j.phase === "approval").sort((a, b) => a.deadlineDay - b.deadlineDay || a.id - b.id);
  for (const job of waiting) {
    const key = approverOf(w, step(job));
    const time = leftover.get(key) ?? 0;
    if (time + EPS < TUNING.approvalTime) continue;
    leftover.set(key, time - TUNING.approvalTime);
    if (job.pendingFlaw) {
      job.pendingFlaw = false;
      const find = Math.min(1, TUNING.approvalFindBase + TUNING.approvalFindPerManage * bossManage(w, key) + w.mods.findUp);
      if (rand01(w.seed, TAG.approvalFind, job.id, job.stepIdx, job.attempt) < find) {
        job.phase = "queued";
        job.remaining = JOB_KINDS[job.kind].route[job.stepIdx]!.work * TUNING.approvalRework;
        job.availableOn = day + 1;
        w.stats.caught++;
        continue;
      }
      job.flaws.push(job.stepIdx);
    }
    // 承認を通ったら、その日のうちに次へ(承認待ちで残った日は、そのぶん遅れる)
    passStep(w, job, day, true);
  }

  // 5. 完了と遅れ
  const open: Job[] = [];
  for (const j of w.jobs) {
    if (j.phase === "done") {
      w.stats.completed++;
      if (!j.late) {
        const v = Math.round(JOB_KINDS[j.kind].value * w.mods.valueMul);
        w.stats.onTime++;
        w.stats.revenue += v;
        emit(w, "done", `${JOB_KINDS[j.kind].label}注文 完了`, v);
      }
      continue;
    }
    if (!j.late && day > j.deadlineDay) {
      j.late = true;
      w.stats.late++;
      w.lateThisWeek++;
      w.trust--;
      emit(w, "late", `${JOB_KINDS[j.kind].label}注文が期限切れ`);
    }
    open.push(j);
  }
  w.jobs = open;
  w.day = day;
  w.history.push({ day, open: open.length, revenue: w.stats.revenue, trust: Math.max(0, w.trust), staff: w.staff.length });

  if (w.trust <= 0) {
    w.trust = 0;
    w.over = "fail";
    return;
  }
  // 6. 週の終わり
  if (day % 7 === 0) {
    const wk = weekOf(day);
    if (w.lateThisWeek === 0 && w.trust < TUNING.trustMax) {
      w.trust = Math.min(TUNING.trustMax, w.trust + TUNING.trustRegen);
      emit(w, "trust", "遅れゼロの週! 信用 +1");
    }
    w.lateThisWeek = 0;
    if (wk >= TUNING.weeks) {
      w.over = "clear";
      return;
    }
    w.draft = makeDraft(w, wk + 1);
    emit(w, "week", `${wk}週目が終わりました`);
  }
}

/** 週の始めのカードを選ぶ */
export function chooseCard(w: World, index: number): Card | null {
  const card = w.draft?.[index];
  if (!card) return null;
  if (card.kind === "hire") {
    for (const h of card.hires ?? []) {
      w.staff.push({ ...h, skills: { ...h.skills }, id: w.nextStaffId++, deptId: homeDept(w, h), rampUntil: w.day + TUNING.rampDays });
    }
  } else if (card.kind === "perk") {
    PERKS.find((p) => p.id === card.id)?.apply(w);
    w.perks.push(card.id);
  } else if (card.kind === "train" && card.trainStep) {
    for (const s of w.staff) if (s.skills[card.trainStep] <= 3) s.skills[card.trainStep]++;
  } else if (card.kind === "trust") {
    w.trust = Math.min(TUNING.trustMax, w.trust + 3);
  }
  w.draft = null;
  return card;
}

/** 部署長を除く、作業する職員の数 */
export function workerCount(w: World): number {
  return w.staff.filter((s) => !w.depts.some((d) => d.headId === s.id)).length;
}

/** 工程ごとの待ち(作業できる業務の数)と承認待ち */
export function stepLoad(w: World): Record<Step, { queued: number; work: number; approval: number }> {
  const out = {} as Record<Step, { queued: number; work: number; approval: number }>;
  for (const st of STEPS) out[st] = { queued: 0, work: 0, approval: 0 };
  for (const j of w.jobs) {
    const st = step(j);
    if (j.phase === "approval") out[st].approval++;
    else {
      out[st].queued++;
      out[st].work += j.remaining;
    }
  }
  return out;
}

export { step as jobStep, getStaff };
