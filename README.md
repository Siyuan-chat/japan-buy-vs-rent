# Japan Buy vs Rent

日本の自宅購入と賃貸を、根拠資料と計算結果に基づいて比較する AI エージェント用スキルです。

物件の URL、スクリーンショット、PDF、テキストから情報を整理し、同じ入力から同じ結果を返す計算エンジンで、キャッシュフロー、純資産、購入と賃貸の優劣が逆転する時点、感度分析を確認します。

物件資料 → 出典付き PropertyCase → 入力の固定 → 計算エンジン → 結果の説明

## MCP プラグイン

Agent から直接呼び出せる、ローカル実行の MCP プラグインを同梱しています。`bvr_version`、`bvr_analyze_url`、`bvr_prepare`、`bvr_validate`、`bvr_freeze`、`bvr_analyze`、`bvr_scenario` の 7 ツールと、スキーマ・計算定義を参照するリソースを提供します。対応物件は `bvr_analyze_url` にリンクだけを渡すと、物件読取・比較賃料調査・費用補完・建物減価分析まで実行します。CLI/Web と同じ金融エンジンを使い、外部 API キーは不要です。

Codex にローカルインストールする場合：

```sh
node scripts/package-plugin.mjs
codex plugin marketplace add /absolute/path/to/japan-buy-vs-rent/artifacts/plugin-marketplace
codex plugin add japan-buy-vs-rent@japan-buy-vs-rent-local
```

同梱済みファイルの実行には Node.js 20 以降のみが必要です。API・入力例、他の stdio 対応クライアントへの接続方法は [MCP の説明](docs/mcp.md)を参照してください。

## CLI の使い方

Node.js 20 以降が必要です。同梱済みの実行ファイルを使う場合、`npm install` は不要です。

```sh
node scripts/bvr.mjs version
node scripts/bvr.mjs validate fixtures/legacy-colab.json
node scripts/bvr.mjs freeze fixtures/legacy-colab.json --out case.frozen.json
node scripts/bvr.mjs analyze case.frozen.json --horizon 360 --checkpoints 60,120,240 --out result.json
node scripts/bvr.mjs scenario case.frozen.json --preset core-sensitivity-v1 --out scenarios.json
```

既存の出力ファイルは上書きしません。再実行時は別のファイル名を指定してください。

`fixtures/` は検証用の架空データであり、日本市場の標準値ではありません。既存のローン回帰テストでは、借入額 6,400 万円、名目年利 1%、返済期間 420 か月の毎月返済額を確認しています。

## スキルのインストール

リポジトリのルートがスキル本体です。別のコピーを維持せず、`~/.codex/skills/japan-buy-vs-rent` からこのディレクトリへリンクしてください。Windows ではディレクトリジャンクションを利用できます。利用中はリンク先のリポジトリを保持してください。

必要に応じてホストを再起動するか、スキル一覧を更新します。明示的に呼び出す場合は `$japan-buy-vs-rent` を指定します。

Agent Skills に対応した他のホストでも、同じ `SKILL.md` と参照資料を読み込めます。`agents/openai.yaml` は Codex 向けの任意メタデータです。実行環境の要件はメタデータと本文に記載しています。ローカルの簡易検証ツールが、仕様案にあるトップレベルの `compatibility` キーに対応していないためです。

## ローカル Web ツール

`npm run dev` を実行し、[ローカルツール](http://127.0.0.1:4173)を開きます。

物件URLを貼ると、対象住戸の情報を読み取り、同棟・近隣の賃料を検索して分析します。SUUMO中古マンションと三菱地所の住まいリレーに対応し、価格・面積の手入力やJSON読込は不要です。土地を固定・建物を減価させ、補完根拠、支出、純資産と感度分析を表示します。架空のサンプルデータは、サンプルボタンを押したときだけ読み込まれます。

起動方法と動作確認の記録は [Web ツールの説明](docs/web-tool.md)を参照してください。画面表示は日本語です。

## 開発

```sh
npm ci
npm test
npm run typecheck
```

`src/core/index.ts` は、厳密な型チェックを行うブラウザー対応の金融計算ライブラリを公開します。TypeScript 5.9.3 で ESM と型宣言を `dist/core/` に生成します。金融計算コアに実行時の外部依存はありません。MCP 用の SDK は配布ファイルに同梱し、ビルド時だけ開発用依存をインストールします。

`src/node/engine.mjs` は、出典情報の検証、スキーマの読み込み、入力の正規化とハッシュ計算、固定済み入力の整合性確認を担当します。CLI と Web ツールは同じ計算コアを使用します。

連携仕様とモデル上の判断は [Core API](docs/core-engine.md)を参照してください。

スキーマでは、同梱の検証処理が対応する JSON Schema キーワードのみを使用しています。新しいキーワードを追加する場合は、検証処理とテストも更新してください。`scripts/create-contracts.mjs` はスキーマと架空の検証データを再生成するスクリプトで、実際の物件情報を収集するものではありません。

## 計算モデルの対象範囲

固定金利ローンを用いた、日本の自己居住用住宅の購入・賃貸比較を対象とします。計算時点の扱いと除外項目は [金融モデルの定義](references/financial-model.md)に記載しています。

変動金利の見直し、住宅ローン控除、譲渡所得税、投資への課税、返済能力の審査、価格予測、投資用不動産の分析には対応していません。Web もローカルサーバーで MCP/CLI と共通の補完・出典検証・固定・比較処理を実行します。MCP の `bvr_prepare` は Agent が調査した賃料等と、出典・方法・幅を明示した費用予算で不足項目を補完します。ユーザーに税額や全パラメータの入力を求めず、将来の価格動向は判断せず、土地価値を固定し建物の残存期間による減価を計算します。利回り等は比較条件として明示します。流動資金不明時は必要資金を示し、返済能力の承認は行いません。[補完方法](references/completion-policy.md)を参照してください。

元金・利息の扱いは、[CFPB の返済説明](https://www.consumerfinance.gov/ask-cfpb/how-does-paying-down-a-mortgage-work-en-1943/)と[住宅金融支援機構の返済方法に関する資料](https://www.jhf.go.jp/files/a/public/jhf/300201738.pdf)を参照して確認しました（2026-10-05）。これらは、架空データの費用設定や個人の融資適格性を裏付ける資料ではありません。

## 検証状況

現在は **0.4.0-dev.1** の開発版です。金融エンジンは 0.2.0、スキーマは 1 です。最新の確認内容は [検証記録](VALIDATION.md)を参照してください。

[独立した金融モデルレビュー](docs/financial-model-review.md)では、別実装の 80 桁 Decimal 計算と資金収支の恒等式を用いて、キャッシュフロー、機会費用、売却時の純資産、損益分岐点を照合しました。コアの計算式は変更せず、賃貸の必須費用に関する入力説明と、複数回の逆転を表示する処理を修正しています。レビュー用の計算は `npm run audit:financial` で再実行できます。開発時のみ Python 3 の標準ライブラリが必要です。

2026-11-18 の Agent 評価では、スキルを使うかどうかの判断 7 件、ワークフロー 8 種、敵対的な入力への対応 5 種を実行しました。実際の画像・PDF の読み取りと、取得日を記録した公開物件の処理を含みます。[評価記録](evals/results/2026-11-18/summary.json)には、初回の失敗と修正後の結果を残しています。7 件の利用判断は、ホストによる自動選択を新規セッションで 7 回測定したものではありません。

実物件を用いた動作確認では、不明な値を保持した後、明示的な架空のテスト条件を補い、入力固定、基本分析、7 種の感度分析を実行しました。現在の販売状況や個人の融資条件を確認したものではありません。出典の抜粋、取得日、テスト条件は `evals/real-listing/` に保存しています。取得済みの記録を使ったワークフローは、ネットワーク接続なしで再実行できます。

```sh
node evals/run-real-listing.mjs
```

画像・PDF 入力の確認用に公開ページを取得する場合は、既存の Playwright 環境とヘッドレス Chromium 対応ブラウザーで、`scripts/capture-listing.mjs URL OUTPUT_DIR NODE_MODULES BROWSER_PATH` を利用できます。生成されるのはスクリーンショットと Web ページの印刷 PDF であり、仲介会社が作成した原本 PDF ではありません。ページ全体の取得物はローカルに保持し、Git には必要最小限の観察内容と検証記録を保存します。

一時的なチェックアウトは、スキルの探索対象ディレクトリの外に置いてください。探索対象内に保存する場合は、複製した `SKILL.md` の名前を変更し、同じスキルが重複して登録されないようにします。

出典に異なる値が残っている場合、競合フラグがなくても分析を停止します。両方の記録を保持し、採用する値と理由を `resolutions` に明記してください。掲載情報の更新日、定期借家、毎月の必須費用、スクリプト実行を禁止された場合の対応も、スキルの手順に含まれます。

非公開 GitHub リポジトリへの同期と一般公開は別の作業です。一般公開リリースは行っておらず、公開配布用ライセンスも未選定です。
