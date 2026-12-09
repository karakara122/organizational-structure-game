// 調整できる数字は、全部ここ1か所に置く。

/** 工程。職員の得意分野と1対1 */
export const STEPS = ["sales", "make", "check"] as const;
export type Step = (typeof STEPS)[number];

export const STEP_LABEL: Record<Step, string> = { sales: "見積", make: "制作", check: "検査" };
export const STEP_COLOR: Record<Step, string> = { sales: "#e8913a", make: "#3b82c4", check: "#3aa66b" };
/** その工程を受け持つ部署の名前 */
export const STEP_DEPT_NAME: Record<Step, string> = { sales: "営業部", make: "制作部", check: "検査部" };

export type JobKind = "small" | "rush" | "large";
export const JOB_KIND_LIST: JobKind[] = ["small", "rush", "large"];

export interface JobKindSpec {
  label: string;
  route: { step: Step; work: number }[];
  /** 期限(発生から何日) */
  limitDays: number;
  /** 期限内に完了したときの売上 */
  value: number;
  /** この週から発生する */
  fromWeek: number;
  /** 発生(件/日) = base + perWeek × (週 − fromWeek) */
  base: number;
  perWeek: number;
}

export const JOB_KINDS: Record<JobKind, JobKindSpec> = {
  small: {
    label: "小口",
    route: [
      { step: "sales", work: 0.5 },
      { step: "make", work: 2 },
      { step: "check", work: 0.5 },
    ],
    limitDays: 10,
    value: 10,
    fromWeek: 1,
    base: 0.8,
    perWeek: 0.12,
  },
  rush: {
    label: "急ぎ",
    route: [
      { step: "make", work: 1.5 },
      { step: "check", work: 0.5 },
    ],
    limitDays: 5,
    value: 15,
    fromWeek: 4,
    base: 0.45,
    perWeek: 0.05,
  },
  large: {
    label: "大口",
    route: [
      { step: "sales", work: 1 },
      { step: "make", work: 6 },
      { step: "check", work: 2 },
    ],
    limitDays: 20,
    value: 50,
    fromWeek: 6,
    base: 0.14,
    perWeek: 0.02,
  },
};

/** 繁忙期:この週のあいだ、その種類の発生を倍にする(1週前に予告する) */
export const RUSH_SEASONS: { fromWeek: number; toWeek: number; kind: JobKind; mul: number }[] = [
  { fromWeek: 10, toWeek: 11, kind: "small", mul: 1.5 },
  { fromWeek: 14, toWeek: 14, kind: "rush", mul: 2 },
];

export const TUNING = {
  /** 1回の長さ(週)。この週の終わりまで信用が残ればクリア */
  weeks: 16,
  /** 信用(ライフ)の最初と上限 */
  trustStart: 10,
  trustMax: 10,
  /** 遅れが無かった週の終わりに戻る信用 */
  trustRegen: 1,

  /** 能力3がふつう(能率1.0) */
  normalSkill: 3,
  /** 部署長が、直属の部下1人につき1日に使う管理の時間(管理能力3の場合) */
  manageTimePerSub: 0.15,
  /** 管理が足りないときの、効きの下限 */
  manageFloor: 0.3,
  /** 上の部署長の管理不足が、下の部署へ伝わる割合 */
  manageCascade: 0.5,

  /** 承認1件に使う時間 */
  approvalTime: 0.03,
  /** 承認でミスを見つける確率 = base + 管理能力 × perManage */
  approvalFindBase: 0.5,
  approvalFindPerManage: 0.08,
  /** 承認で見つけたミスのやり直し量(元の作業量に対する割合) */
  approvalRework: 0.5,

  /** ミスの確率 = base − 専門能力 × perSkill */
  mistakeBase: 0.26,
  mistakePerSkill: 0.05,

  /** 別の部署へ渡すときの日数 */
  handoffDays: 1,
  /** 入社・異動した職員が慣れるまでの日数と能率 */
  rampDays: 5,
  rampFactor: 0.5,

  /** 社長の管理能力 */
  presidentManage: 3,
  /** 部署の数の上限(会社=社長の直下を含む) */
  maxDepts: 12,
  /** 最初の職員 */
  startStaff: 4,
} as const;
