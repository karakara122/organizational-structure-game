import type { JobKind, Step } from "./params";

export type ApprovalChoice = "none" | "head" | "above";

export interface Staff {
  id: number;
  name: string;
  deptId: number;
  /** 分野ごとの専門能力(1〜5) */
  skills: Record<Step, number>;
  /** 管理能力(1〜5) */
  manage: number;
  /** この日まで慣れていない(能率が下がる) */
  rampUntil: number;
}

export interface Dept {
  id: number;
  name: string;
  /** 上の部署。null は一番上の「本社」(部署長は社長) */
  parentId: number | null;
  /** 部署長(職員のid)。本社は社長なので常に null */
  headId: number | null;
}

export interface Job {
  id: number;
  kind: JobKind;
  arrivedDay: number;
  deadlineDay: number;
  stepIdx: number;
  remaining: number;
  availableOn: number;
  assignee: number | null;
  phase: "queued" | "approval" | "done";
  pendingFlaw: boolean;
  flaws: number[];
  redo: number[] | null;
  attempt: number;
  doneDay: number | null;
  /** 期限を過ぎた(信用を1つ失った) */
  late: boolean;
}

export interface Mods {
  /** ミスの確率から引く値 */
  mistakeDown: number;
  handoffDays: number;
  /** 管理に必要な時間にかける倍率 */
  manageMul: number;
  /** 承認でミスを見つける確率に足す値 */
  findUp: number;
  /** 慣れるまでの能率低下が無い */
  noRamp: boolean;
  /** 売上にかける倍率 */
  valueMul: number;
}

export type CardKind = "hire" | "perk" | "train" | "trust";

export interface Card {
  id: string;
  kind: CardKind;
  icon: string;
  title: string;
  desc: string;
  /** 入社のカード:入社する職員(部署は未定) */
  hires?: Omit<Staff, "id" | "deptId" | "rampUntil">[];
  /** 研修のカード:能力が上がる分野 */
  trainStep?: Step;
}

/** 画面に知らせる出来事(画面が読んだら消す) */
export interface GameEvent {
  day: number;
  type: "late" | "return" | "done" | "week" | "trust" | "info";
  text: string;
  value?: number;
}

export interface Stats {
  arrived: number;
  completed: number;
  onTime: number;
  late: number;
  returns: number;
  caught: number;
  revenue: number;
}

export interface World {
  seed: number;
  day: number;
  staff: Staff[];
  depts: Dept[];
  rootId: number;
  stepOwner: Record<Step, number>;
  approval: Record<Step, ApprovalChoice>;
  jobs: Job[];
  /** 完了した業務の数だけ数える(配列は持たない) */
  stats: Stats;
  trust: number;
  lateThisWeek: number;
  mods: Mods;
  perks: string[];
  /** 選ぶ途中のカード(週の始め)。null なら選ぶものはない */
  draft: Card[] | null;
  over: null | "clear" | "fail";
  events: GameEvent[];
  nextJobId: number;
  nextStaffId: number;
  nextDeptId: number;
  /** 日ごとの記録(グラフ用) */
  history: { day: number; open: number; revenue: number; trust: number; staff: number }[];
}
