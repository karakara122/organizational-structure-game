// 自動プレイの表を出す: npm run measure (シード1〜20、16週)
import { idleBot, makeGrowBot, makeSplitOnceBot, runBot } from "../src/game/bots";

const seeds = Array.from({ length: 20 }, (_, i) => i + 1);
const bots = [idleBot, makeSplitOnceBot(), makeGrowBot({ split: false }), makeGrowBot({ approval: false }), makeGrowBot()];
console.log("自動プレイ | クリア | 平均の週 | 売上 | 期限切れ | 差し戻し | 社員");
for (const bot of bots) {
  const rs = seeds.map((s) => runBot(bot, s));
  const avg = (f: (r: (typeof rs)[0]) => number) => (rs.reduce((a, r) => a + f(r), 0) / rs.length).toFixed(1);
  const name = bot === bots[3] ? "育てる(承認なし)" : bot.name;
  console.log(`${name} | ${rs.filter((r) => r.cleared).length}/20 | ${avg((r) => r.weeks)} | ${avg((r) => r.revenue)} | ${avg((r) => r.late)} | ${avg((r) => r.returns)} | ${avg((r) => r.staff)}`);
}
