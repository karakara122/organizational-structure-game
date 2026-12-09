# CLAUDE.md(このリポジトリで作業するAIへの指示)

ゲーム「組織構造ゲーム(仮題)」を作っています。相手は k さんで、コンピュータやGitHubに詳しくありません。返事は日本語で、手順は具体的に書いてください。

## 方針(2026-12-09 に k さんが決定)

- **完成までAIの判断で進める。** 確認待ちはしない。PRもテストが通ればAIがマージしてよい。
- 残す条件は1つだけ:**テーマは組織構造**(部署・部署長・承認・入社・異動など)。
- 完成の目安:**スマホで遊べて30分楽しめる**。
- 世の中の面白いゲームの仕組みを大いに参考にする(特定の作品の名前・絵・キャラの丸写しはしない)。

## 最初に読むもの

1. `docs/仕様書.md`:今の仕様。
2. `docs/決定ログ.md`:決めたことと理由。
3. `docs/archive/`:前の版の文書。読まなくてよい。

## コマンド

- `npm ci`(最初の1回)/ `npm test`(自動テスト)/ `npm run build`(型の確認とビルド)/ `npm run dev`(開発用の画面)/ `npm run measure`(自動プレイの表)
- 技術:TypeScript + Vite + Vitest。画面の重い道具は使わない。
- 計算の核は `src/game/`(画面から独立)。調整できる数字は `src/game/params.ts` だけに書く。乱数は `src/game/rng.ts`(固定シード、引数から決まる形)。
- 画面は `src/ui/view.ts`(文字を作る)・`src/ui/style.ts`・`src/main.ts`(操作と時間)。
- main にマージすると GitHub Pages に自動で公開される:https://karakara122.github.io/organizational-structure-game/
- 数字を変えたら `npm run measure` で難しさを確かめ、`docs/仕様書.md` 4章の表を直す。
