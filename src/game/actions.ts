// プレイヤーの操作。できないときは理由を返し、何も変えない。
import { STEP_DEPT_NAME, TUNING, type Step } from "./params";
import { children, getDept, getStaff, isHead } from "./org";
import type { ApprovalChoice, World } from "./types";

export type ActionResult = { ok: true; id?: number } | { ok: false; reason: string };
const OK: ActionResult = { ok: true };
const fail = (reason: string): ActionResult => ({ ok: false, reason });

function release(w: World, staffId: number): void {
  for (const j of w.jobs) if (j.assignee === staffId) j.assignee = null;
}

/** 職員を別の部署へ移す(慣れるまで数日、能率が下がる)。部署長が移ると、元の部署は空席 */
export function moveStaff(w: World, staffId: number, toDeptId: number): ActionResult {
  const s = getStaff(w, staffId);
  getDept(w, toDeptId);
  if (s.deptId === toDeptId) return OK;
  const old = getDept(w, s.deptId);
  if (old.headId === s.id) old.headId = null;
  release(w, s.id);
  s.deptId = toDeptId;
  s.rampUntil = w.day + TUNING.rampDays;
  return OK;
}

/** 部署長を決める(null で空席)。部署長は作業せず、管理と承認をする */
export function setHead(w: World, deptId: number, staffId: number | null): ActionResult {
  const d = getDept(w, deptId);
  if (d.parentId === null) return fail("本社の長は社長です");
  if (staffId !== null) {
    const s = getStaff(w, staffId);
    if (s.deptId !== deptId) return fail("部署長にできるのは、その部署の人だけです");
    if (isHead(w, s.id) && d.headId !== s.id) return fail("すでに部署長です");
    release(w, s.id);
  }
  d.headId = staffId;
  return OK;
}

/** 部署の置き場所(上の部署)を変える */
export function setParent(w: World, deptId: number, parentId: number): ActionResult {
  const d = getDept(w, deptId);
  if (d.parentId === null) return fail("本社は動かせません");
  let id: number | null = parentId;
  while (id !== null) {
    if (id === deptId) return fail("自分の下には置けません");
    id = getDept(w, id).parentId;
  }
  d.parentId = parentId;
  return OK;
}

/** 工程を受け持つ部署を変える */
export function setStepOwner(w: World, step: Step, deptId: number): ActionResult {
  getDept(w, deptId);
  w.stepOwner[step] = deptId;
  for (const j of w.jobs) if (j.phase === "queued") j.assignee = null;
  return OK;
}

export function setApproval(w: World, step: Step, choice: ApprovalChoice): ActionResult {
  w.approval[step] = choice;
  return OK;
}

function uniqueName(w: World, base: string): string {
  if (!w.depts.some((d) => d.name === base)) return base;
  for (let i = 2; ; i++) if (!w.depts.some((d) => d.name === `${base}${i}`)) return `${base}${i}`;
}

/** 部署を作る。step を渡すと、その工程を受け持つ部署になる。渡さないと、上の部署の仕事を手伝うチーム */
export function createDept(w: World, parentId: number, step: Step | null): ActionResult {
  if (w.depts.length >= TUNING.maxDepts) return fail(`部署は${TUNING.maxDepts}個までです`);
  const parent = getDept(w, parentId);
  const id = w.nextDeptId++;
  let name: string;
  if (step) name = uniqueName(w, STEP_DEPT_NAME[step]);
  else {
    const base = parent.parentId === null ? "チーム" : parent.name.replace(/\d*課$/, "");
    const n = children(w, parentId).length + 1;
    name = uniqueName(w, parent.parentId === null ? `${base}${n}` : `${base}${n}課`);
  }
  w.depts.push({ id, name, parentId, headId: null });
  if (step) setStepOwner(w, step, id);
  return { ok: true, id };
}

/** 部署をなくす。中の人と下の部署と受け持ちの工程は、上の部署へ移る */
export function deleteDept(w: World, deptId: number): ActionResult {
  const d = getDept(w, deptId);
  if (d.parentId === null) return fail("本社はなくせません");
  const up = d.parentId;
  for (const s of w.staff) if (s.deptId === deptId) {
    s.deptId = up;
    release(w, s.id);
  }
  for (const c of w.depts) if (c.parentId === deptId) c.parentId = up;
  for (const st of Object.keys(w.stepOwner) as Step[]) if (w.stepOwner[st] === deptId) w.stepOwner[st] = up;
  w.depts = w.depts.filter((x) => x.id !== deptId);
  return OK;
}
