import { STEPS, TUNING, type Step } from "./params";
import type { Dept, Staff, World } from "./types";

export function getDept(w: World, id: number): Dept {
  const d = w.depts.find((x) => x.id === id);
  if (!d) throw new Error(`部署がありません: ${id}`);
  return d;
}

export function getStaff(w: World, id: number): Staff {
  const s = w.staff.find((x) => x.id === id);
  if (!s) throw new Error(`職員がいません: ${id}`);
  return s;
}

export function isHead(w: World, staffId: number): boolean {
  return w.depts.some((d) => d.headId === staffId);
}

export function members(w: World, deptId: number): Staff[] {
  return w.staff.filter((s) => s.deptId === deptId);
}

export function children(w: World, deptId: number): Dept[] {
  return w.depts.filter((d) => d.parentId === deptId);
}

/** 承認・管理をする人。社長は "p" */
export type BossKey = string;

/** 部署の部署長(本社なら社長) */
export function bossOf(w: World, deptId: number): BossKey | null {
  const d = getDept(w, deptId);
  if (d.parentId === null) return "p";
  return d.headId === null ? null : String(d.headId);
}

/** 部署から上へたどって、最初に見つかる部署長(いなければ社長) */
export function bossOrAbove(w: World, deptId: number | null): BossKey {
  let id = deptId;
  while (id !== null) {
    const b = bossOf(w, id);
    if (b !== null) return b;
    id = getDept(w, id).parentId;
  }
  return "p";
}

export function bossManage(w: World, key: BossKey): number {
  return key === "p" ? TUNING.presidentManage : getStaff(w, Number(key)).manage;
}

/** 部署長(本社なら社長)が直接管理する部下の数:部署の職員(部署長を除く)と、下の部署の部署長 */
export function subordinateCount(w: World, deptId: number): number {
  const d = getDept(w, deptId);
  const staff = w.staff.filter((s) => s.deptId === deptId && s.id !== d.headId).length;
  const heads = children(w, deptId).filter((c) => c.headId !== null).length;
  return staff + heads;
}

/** 管理に必要な時間(人日/日) */
export function manageNeed(w: World, deptId: number): number {
  const key = bossOf(w, deptId);
  if (key === null) return 0;
  return (
    (subordinateCount(w, deptId) * TUNING.manageTimePerSub * TUNING.normalSkill * w.mods.manageMul) /
    bossManage(w, key)
  );
}

/** 管理の効き。使える時間 avail に対して必要な時間 need */
export function manageEffect(need: number, avail: number): number {
  if (need <= avail + 1e-9) return 1;
  if (avail <= 1e-9) return TUNING.manageFloor;
  const shortage = (need - avail) / need;
  return 1 - (1 - TUNING.manageFloor) * shortage;
}

/** deptId は ownerId の中(自分か、その下)にあるか */
export function isWithin(w: World, deptId: number, ownerId: number): boolean {
  let id: number | null = deptId;
  while (id !== null) {
    if (id === ownerId) return true;
    id = getDept(w, id).parentId;
  }
  return false;
}

/** この部署の職員が作業できる工程 */
export function workableSteps(w: World, deptId: number): Step[] {
  return STEPS.filter((s) => isWithin(w, deptId, w.stepOwner[s]));
}

/** 部署の深さ(本社=0) */
export function depth(w: World, deptId: number): number {
  let n = 0;
  let d = getDept(w, deptId);
  while (d.parentId !== null) {
    n++;
    d = getDept(w, d.parentId);
  }
  return n;
}

/** 職員の一番得意な工程 */
export function bestStep(s: Pick<Staff, "skills">): Step {
  let best: Step = "make";
  for (const st of STEPS) if (s.skills[st] > s.skills[best]) best = st;
  return best;
}
