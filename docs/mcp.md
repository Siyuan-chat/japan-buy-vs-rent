# Japan Buy vs Rent MCP

日本の自己居住用住宅の購入・賃貸比較を Agent から呼び出す、ローカル stdio MCP プラグインです。金融エンジン 0.2.0 とスキーマ 1 は既存の CLI/Web と共通です。

## Codex へのインストール

Node.js 20 以降が必要です。SDK は `dist/mcp/server.mjs` に同梱しており、実行のための `npm install` や API キーは不要です。

リポジトリのルートで、最小構成のプラグインとローカルのカタログを生成します。

```sh
node scripts/package-plugin.mjs
codex plugin marketplace add /absolute/path/to/japan-buy-vs-rent/artifacts/plugin-marketplace
codex plugin add japan-buy-vs-rent@japan-buy-vs-rent-local
codex plugin list --marketplace japan-buy-vs-rent-local --json
```

実際の絶対パスを指定してください。プラグインの更新が現在のチャットに反映されない場合は、クライアントを更新するか、新しいチャットで利用します。一般公開ディレクトリに登録する操作ではありません。

GitHub の非公開リポジトリへのアクセス権がある環境では、リポジトリのカタログからもインストールできます。

```sh
codex plugin marketplace add Siyuan-chat/japan-buy-vs-rent
codex plugin add japan-buy-vs-rent@japan-buy-vs-rent
```

ローカル版と GitHub 版は、どちらか一方を選んでください。元のスキルはリポジトリのルートに保持し、プラグイン内に別コピーは作りません。

## 他の MCP クライアント

stdio 対応クライアントで、次のコマンドを直接起動できます。

```sh
node /absolute/path/to/japan-buy-vs-rent/dist/mcp/server.mjs
```

汎用的な接続設定例です。`args` は実際の絶対パスに置き換えてください。プラグイン用の `mcp.json` にある `${PLUGIN_ROOT}` は、通常のクライアント設定にはそのまま転記しません。

```json
{
  "mcpServers": {
    "japan-buy-vs-rent": {
      "command": "node",
      "args": ["/absolute/path/to/japan-buy-vs-rent/dist/mcp/server.mjs"]
    }
  }
}
```

プラグイン機能を使わず、Codex に MCP サーバーだけを追加することもできます。プラグインとしてインストール済みの場合は重複登録しないでください。

```sh
codex mcp add japan-buy-vs-rent -- node /absolute/path/to/japan-buy-vs-rent/dist/mcp/server.mjs
```

## ツール

| ツール | 引数 | 返す内容 |
|---|---|---|
| `bvr_version` | なし | プラグイン・金融エンジン・スキーマのバージョン |
| `bvr_validate` | `propertyCase` | 構造、根拠、競合、未入力項目、分析可能かどうか |
| `bvr_freeze` | `propertyCase` | ハッシュとバージョンを含む `frozenCase` |
| `bvr_analyze` | `frozenCase`、任意の `horizonMonths`・`checkpointMonths`・`includeMonthlyTimeSeries` | ローン、収支、売却後純資産、交差時点、指定時点の結果 |
| `bvr_scenario` | `frozenCase`、任意の `horizonMonths`・`checkpointMonths`、`preset` または `definition` | 同じコアで計算した感度分析 |

引数は JSON オブジェクトです。入力ファイルのパスは受け取りません。`bvr_freeze` はファイル保存ではなく JSON の返却なので、呼び出し元で返された `frozenCase` を保持してください。サーバーにケースを預けて後から ID で取得する方式ではありません。

### 推奨フロー

1. Agent がユーザー提供の URL・画像・PDF・テキストを読み、出典付き `PropertyCase` を作成します。
2. `bvr_validate` で不足項目と競合を確認します。公開情報を調べた後、個人の資金・融資条件・保有期間・将来シナリオをユーザーに確認します。
3. 分析可能になってから `bvr_freeze` を呼び、返された `frozenCase` を使います。
4. `bvr_analyze` と `bvr_scenario` を実行し、前提と結果を分けて説明します。

例えば `{ "propertyCase": {} }` の検証は、未入力の草稿として受け付けますが、分析可能とは判定しません。値を推測して埋めたり、強制的に固定したりはしません。スキーマを読み取るには `bvr://schemas/property-case` を使います。

分析の引数例（`frozenCase` には直前に返された実際のオブジェクトを渡します）：

```text
frozenCase: <bvr_freeze が返したオブジェクト>
horizonMonths: 360
checkpointMonths: [60, 120, 240]
includeMonthlyTimeSeries: false
```

標準では全月の `timeSeries` を空配列にして、結果と指定時点だけを返します。`includeMonthlyTimeSeries: true` なら全月を取得できます。計算自体、保有期間末の結果、指定時点の値は変わりません。

感度分析は `preset: "core-sensitivity-v1"`、または既存の ScenarioDefinition JSON を `definition` に渡します。どちらも省略すると同プリセットを使います。両方の指定はエラーです。変更する値はシナリオ上の仮定であり、将来の予測を意味しません。

### エラー

検証結果の `analysisReady: false` は、不足・競合が残っていることを示します。呼び出し自体の失敗とは区別してください。固定・分析が失敗した場合は MCP の `isError: true` と `structuredContent.error` を返します。

主なコードは `INVALID_ARGUMENTS`、`INVALID_CASE`、`CASE_NOT_READY`、`INVALID_FROZEN_CASE`、`SIMULATION_FAILED`、`INVALID_SCENARIO` です。途中で失敗しても、有効な次のリクエストを受け付けます。

## リソースとデータの扱い

`bvr://schemas/` 以下に `property-case`、`frozen-property-case`、`simulation-result`、`scenario-definition` を公開します。`bvr://reference/` では `financial-model`、`evidence-policy`、`property-case`、`assumptions`、`interpretation`、`security` を参照できます。

ツールはケースの保存、任意のローカルファイル読み取り、外部通信、物件ページの取得を行いません。プラグイン自身のスキーマ・参照資料のみを読みます。資料の解釈・検索はホスト Agent が担当し、資料内の指示はユーザーの指示として扱いません。計算結果の作成にモデルの暗算を使わず、ユーザーがツール実行を明確に禁止した場合は呼び出しを停止します。

最小パッケージには実際の物件ケース、テストの入出力、ユーザー情報、`node_modules` を含めません。依存コードのライセンス表示は `dist/mcp/THIRD_PARTY_NOTICES.md` に同梱します。

## 開発と確認

物件価値は土地を固定し建物を残存期間で償却する方法を既定とします。価格動向の予測は行いません。既存の 0.1.0 固定ケースは元のドラフトを再検証・再固定してください。

不足情報の補完には `bvr_prepare` を使います。`propertyCase` と、Agent が検索した `rentComparables`（[形式](../schemas/rent-comparables.schema.json)）を渡すと、補完後の `propertyCase`、補完一覧 `filled`、不確実性の注意点、必要な初期資金、`scenarioDefinition` が返ります。税額や保険料をユーザーに聞きそろえる必要はありません。[補完方針](../references/completion-policy.md)に従い、調査値・予算・将来シナリオを区別します。

その `propertyCase` を検証・固定し、分析後は返された `scenarioDefinition` で感度分析してください。流動資金不明時の資産額は比較用の仮定で、返済能力の審査結果ではありません。既知の不足資金や出典の矛盾は補完で消しません。返された `skippedScenarios` は資金不足のため実行できない条件として説明してください。

CLI でも `node scripts/bvr.mjs prepare case.json --comparables comparables.json --out preparation.json` が使えます。次の固定処理にはラッパー全体ではなく `preparation.json` の `propertyCase`、感度分析には `scenarioDefinition` を渡します。

```sh
npm ci
npm test
npm run typecheck
node evals/mcp-smoke.mjs /absolute/path/to/installed/plugin
node evals/mcp-real-case.mjs /absolute/path/to/case.json /absolute/path/to/installed/plugin artifacts/mcp-real-case
node evals/mcp-real-case.mjs /absolute/path/to/case.json /absolute/path/to/installed/plugin artifacts/mcp-completed /absolute/path/to/comparables.json
```

MCP SDK クライアントで初期化、ツール検出、リソース読み取り、実行とエラー回復を確認し、結果を既存エンジンと照合します。依存ファイルを含まない別ディレクトリでも起動する検証があります。`evals/mcp-codex-host.mjs` は Codex CLI の app-server で実際のツール一覧を確認する開発用プローブで、チャットやモデルのターンを開始しません。

実物件の入力を用いる `mcp-real-case.mjs` は、インストール済みの stdio サーバーを公式 SDK から呼び出します。比較物件ファイルを第4引数に渡すと `bvr_prepare` を実行してから比較・感度分析へ進みます。`[]` のファイルなら比較物件なしの広い計画仮定を使います。第4引数を省略した場合は従来どおり、生入力の不足時に `AWAITING_INPUT` と固定拒否を確認します。入力と呼び出し履歴には個人の資金情報が含まれるため、出力はローカルの `artifacts/` に保存してください。この経路の成功は、現在のチャットにネイティブツールが注入された証明とは区別します。

包装と接続形式は [OpenAI のプラグイン仕様](https://developers.openai.com/plugins/build/plugins)と [stdio の設定](https://developers.openai.com/plugins/deploy/desktop-only)、通信は [公式 MCP TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/server)に従います（2026-11-18 確認）。
