// 週の始めに選ぶカード(入社・仕組み・研修・信用)。
import { STEP_LABEL, STEPS, TUNING, type Step } from "./params";
import { rand01, TAG } from "./rng";
import { bestStep } from "./org";
import type { Card, Staff, World } from "./types";

const FAMILY = ["青木", "石川", "上野", "江口", "小野", "梶原", "北村", "久保", "河野", "斎藤", "園田", "高梨", "辻本", "永井", "野村", "浜田", "平野", "福島", "松岡", "三浦", "村上", "森下", "八木", "山口", "和田", "安藤", "今井", "内田", "遠藤", "大野", "片山", "菊地", "工藤", "小松", "桜井", "島田", "杉本", "竹内", "千葉", "土屋"];
const GIVEN = ["あおい", "いつき", "うみ", "えま", "かい", "さく", "しおん", "すず", "そら", "ちひろ", "なぎ", "のぞみ", "はると", "ひなた", "まこと", "みお", "ゆう", "りく", "れん", "わかな"];

export function makeName(seed: number, n: number): string {
  const f = FAMILY[Math.floor(rand01(seed, TAG.name, n, 1) * FAMILY.length)]!;
  const g = GIVEN[Math.floor(rand01(seed, TAG.name, n, 2) * GIVEN.length)]!;
  return `${f} ${g}`;
}

type Profile = Omit<Staff, "id" | "deptId" | "rampUntil">;

function skillsWith(main: Step, mainVal: number, other: number): Record<Step, number> {
  const s = { sales: other, make: other, check: other };
  s[main] = mainVal;
  return s;
}

/** 仕組みのカード(1回だけ取れる) */
export const PERKS: { id: string; icon: string; title: string; desc: string; apply: (w: World) => void }[] = [
  { id: "checklist", icon: "📋", title: "チェックリスト", desc: "全員のミスが減る(ミスの確率 −6%)", apply: (w) => (w.mods.mistakeDown += 0.06) },
  { id: "chat", icon: "💬", title: "社内チャット", desc: "部署から部署への受け渡しが0日になる", apply: (w) => (w.mods.handoffDays = 0) },
  { id: "oneonone", icon: "🤝", title: "1on1ミーティング", desc: "部署長の管理の時間が25%少なくて済む", apply: (w) => (w.mods.manageMul *= 0.75) },
  { id: "doublecheck", icon: "🔍", title: "承認の手引き", desc: "承認でミスを見つける確率 +20%", apply: (w) => (w.mods.findUp += 0.2) },
  { id: "manual", icon: "📘", title: "業務マニュアル", desc: "入社・異動した人が、すぐに慣れる", apply: (w) => (w.mods.noRamp = true) },
  { id: "brand", icon: "✨", title: "評判アップ", desc: "これからの売上が +20%", apply: (w) => (w.mods.valueMul *= 1.2) },
];

function hireCard(seed: number, week: number, slot: number, w: World): Card {
  const r = (k: number) => rand01(seed, TAG.draft, week, slot, k);
  // 制作の仕事が一番多いので、制作が得意な人が少し多く来る
  const step: Step = r(1) < 0.25 ? "sales" : r(1) < 0.5 ? "check" : "make";
  const name = (k: number) => makeName(seed, 1000 + week * 10 + slot * 3 + k);
  const roll = r(2);
  let title: string;
  let icon: string;
  let hires: Profile[];
  if (roll < 0.36) {
    icon = "🧑‍🔧";
    title = `${STEP_LABEL[step]}の職人`;
    hires = [{ name: name(0), skills: skillsWith(step, 4, 2), manage: 2 }];
  } else if (roll < 0.52) {
    icon = "🌟";
    title = `${STEP_LABEL[step]}のエース`;
    hires = [{ name: name(0), skills: skillsWith(step, 5, 1), manage: 1 }];
  } else if (roll < 0.7) {
    icon = "🐣";
    title = "新卒2人";
    const s2 = STEPS[Math.floor(r(3) * 3)]!;
    hires = [
      { name: name(0), skills: skillsWith(step, 3, 2), manage: 2 },
      { name: name(1), skills: skillsWith(s2, 3, 1), manage: 2 },
    ];
  } else if (roll < 0.82) {
    icon = "🦸";
    title = "なんでも屋";
    hires = [{ name: name(0), skills: { sales: 3, make: 3, check: 3 }, manage: 3 }];
  } else {
    icon = "👔";
    title = "管理職の候補";
    hires = [{ name: name(0), skills: skillsWith(step, 3, 2), manage: 5 }];
  }
  void w;
  const who = hires.map((h) => `${h.name}(${skillText(h)})`).join("、");
  return { id: `hire-${week}-${slot}`, kind: "hire", icon, title, desc: `入社: ${who}`, hires };
}

export function skillText(h: Pick<Staff, "skills" | "manage">): string {
  return `見積${h.skills.sales}・制作${h.skills.make}・検査${h.skills.check}・管理${h.manage}`;
}

/** 週の始めのカード3枚。1枚目は必ず入社 */
export function makeDraft(w: World, week: number): Card[] {
  const seed = w.seed;
  const cards: Card[] = [hireCard(seed, week, 0, w)];
  const used = new Set<string>();
  for (let slot = 1; cards.length < 3 && slot < 20; slot++) {
    const roll = rand01(seed, TAG.draft, week, slot, 9);
    let c: Card | null = null;
    const perks = PERKS.filter((p) => !w.perks.includes(p.id) && !used.has(p.id));
    if (roll < 0.42) c = hireCard(seed, week, slot, w);
    else if (roll < 0.72 && perks.length > 0) {
      const p = perks[Math.floor(rand01(seed, TAG.draft, week, slot, 8) * perks.length)]!;
      c = { id: p.id, kind: "perk", icon: p.icon, title: p.title, desc: p.desc };
    } else if (roll < 0.9) {
      const st = STEPS[Math.floor(rand01(seed, TAG.draft, week, slot, 7) * 3)]!;
      c = { id: `train-${st}`, kind: "train", icon: "🎓", title: `${STEP_LABEL[st]}の研修`, desc: `${STEP_LABEL[st]}の能力が3以下の人は、全員 +1`, trainStep: st };
    } else if (w.trust <= TUNING.trustMax - 3) {
      c = { id: "trust", kind: "trust", icon: "🎁", title: "お詫びの品", desc: "信用が 3 戻る", };
    }
    if (c && !used.has(c.id)) {
      used.add(c.id);
      cards.push(c);
    }
  }
  return cards;
}

/** 入社した人が最初に入る部署:一番得意な工程を受け持つ部署 */
export function homeDept(w: World, p: Pick<Staff, "skills">): number {
  return w.stepOwner[bestStep(p)];
}
