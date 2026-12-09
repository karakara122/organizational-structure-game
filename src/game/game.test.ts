import { describe, expect, it } from "vitest";
import {
  chooseCard,
  createDept,
  createWorld,
  deleteDept,
  manageEffects,
  members,
  moveStaff,
  setHead,
  stepDay,
  TUNING,
  workableSteps,
} from "./index";
import { idleBot, makeGrowBot, runBot } from "./bots";

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

describe("はじまり", () => {
  it("社長と4人、本社が全部の工程を受け持つ", () => {
    const w = createWorld(1);
    expect(w.staff).toHaveLength(TUNING.startStaff);
    expect(Object.values(w.stepOwner).every((id) => id === w.rootId)).toBe(true);
    expect(w.trust).toBe(TUNING.trustStart);
  });

  it("同じシードなら同じ結果", () => {
    expect(runBot(makeGrowBot(), 3)).toEqual(runBot(makeGrowBot(), 3));
  });
});

describe("週とカード", () => {
  it("7日目の終わりにカードが3枚出て、選ぶまで日が進まない", () => {
    const w = createWorld(1);
    for (let i = 0; i < 7; i++) stepDay(w);
    expect(w.draft).toHaveLength(3);
    expect(w.draft![0]!.kind).toBe("hire");
    stepDay(w);
    expect(w.day).toBe(7);
    const n = w.staff.length;
    chooseCard(w, 0);
    expect(w.draft).toBeNull();
    expect(w.staff.length).toBeGreaterThan(n);
  });
});

describe("信用", () => {
  it("人がいないと期限切れで信用が減り、0で終わる", () => {
    const w = createWorld(1);
    w.staff = [];
    for (let i = 0; i < 200 && !w.over; i++) {
      if (w.draft) w.draft = null;
      stepDay(w);
    }
    expect(w.over).toBe("fail");
    expect(w.trust).toBe(0);
    expect(w.stats.late).toBeGreaterThanOrEqual(TUNING.trustStart);
  });
});

describe("組織", () => {
  it("工程の部署を作ると受け持ちが移り、なくすと上へ戻る", () => {
    const w = createWorld(1);
    const r = createDept(w, w.rootId, "make");
    expect(r.ok).toBe(true);
    const id = (r as { id: number }).id;
    expect(w.stepOwner.make).toBe(id);
    expect(workableSteps(w, w.rootId)).not.toContain("make");
    moveStaff(w, w.staff[1]!.id, id);
    deleteDept(w, id);
    expect(w.stepOwner.make).toBe(w.rootId);
    expect(members(w, w.rootId)).toHaveLength(4);
  });

  it("部署長がいない部署は能率が下限、任命すると戻る", () => {
    const w = createWorld(1);
    const id = (createDept(w, w.rootId, "make") as { id: number }).id;
    moveStaff(w, w.staff[1]!.id, id);
    moveStaff(w, w.staff[2]!.id, id);
    expect(manageEffects(w).effect.get(id)).toBe(TUNING.manageFloor);
    setHead(w, id, w.staff[1]!.id);
    expect(manageEffects(w).effect.get(id)).toBe(1);
  });

  it("社長の部下が多すぎると、下の部署の能率も下がる", () => {
    const w = createWorld(1);
    const id = (createDept(w, w.rootId, "make") as { id: number }).id;
    moveStaff(w, w.staff[1]!.id, id);
    setHead(w, id, w.staff[1]!.id);
    for (let i = 0; i < 12; i++) w.staff.push({ ...w.staff[0]!, id: 100 + i, deptId: w.rootId });
    const { effect, own } = manageEffects(w);
    expect(own.get(w.rootId)!).toBeLessThan(1);
    expect(own.get(id)).toBe(1);
    expect(effect.get(id)!).toBeLessThan(1);
  });
});

describe("難しさ(自動プレイ、シード1〜20)", () => {
  it("放置はクリアできない", () => {
    const rs = SEEDS.map((s) => runBot(idleBot, s));
    expect(rs.filter((r) => r.cleared)).toHaveLength(0);
    // 早すぎる終わりにならない(平均6週以上はもつ)
    expect(rs.reduce((a, r) => a + r.weeks, 0) / rs.length).toBeGreaterThanOrEqual(6);
  });

  it("組織を育てると、放置より長くもち、クリアもできる", () => {
    const idle = SEEDS.map((s) => runBot(idleBot, s));
    const grow = SEEDS.map((s) => runBot(makeGrowBot(), s));
    const avg = (rs: typeof idle) => rs.reduce((a, r) => a + r.weeks, 0) / rs.length;
    expect(avg(grow)).toBeGreaterThan(avg(idle) + 3);
    expect(grow.filter((r) => r.cleared).length).toBeGreaterThanOrEqual(6);
  });
});
