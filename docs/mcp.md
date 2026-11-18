# Japan Buy vs Rent MCP

日本の自己居住用住宅を購入・賃貸で比較する stdio MCP プラグインです。プラグイン 0.4.0-dev.1、金融エンジン 0.2.0、スキーマ 1。Node.js 20 以降で実行でき、SDK・物件パーサーを同梱しています。API キーと実行時 npm install は不要です。

## URL だけで分析

Agent は対応する SUUMO 中古マンション・三菱地所ハウスネットの物件詳細リンクを受け取ったら、最初に bvr_analyze_url を呼び出します。

引数の例：{"url":"https://suumo.jp/ms/chuko/tokyo/sc_koto/nc_21503913/"}

価格・面積・JSON の入力は不要です。対象住戸の抽出、同一建物・近隣の賃貸詳細確認、費用補完、入力固定、建物減価、感度分析まで Web と同じ実装を使います。既知の financing（downPaymentYen・annualInterestRate・termMonths）、holdingPeriodMonths、initialLiquidAssetsYen、annualInvestmentReturnRate は任意です。金額は円、利率は年率の小数、期間は月です。個人条件は公開情報の調査後に合流し、物件サイトに送信しません。

research に出典・確認日・抽出事実・賃貸比較・除外理由、preparation に補完方法・範囲・仮定、frozenCase に固定入力、result に支出・売却後純資産・損益分岐、sensitivity に比較シナリオを返します。重複する request と preparation.propertyCase は省略します。月次全行は includeMonthlyTimeSeries:true で取得できます。

土地価格を一定とし、現在の建物配分額を残存期間で直線減価します。相場の上昇・下落予測は行いません。預金不明時の資金は仮想の共通元本であり、購入可能性の承認ではありません。費用・家賃が推定なら事実と区別します。詳細は bvr://reference/url-workflow を参照してください。

## ツールとリソース

7 ツール：bvr_version、bvr_analyze_url、bvr_prepare、bvr_validate、bvr_freeze、bvr_analyze、bvr_scenario。URL ツールだけが公開サイトへ接続し、openWorldHint:true・idempotentHint:false を明示します。残る 6 ツールはローカル計算です。入力スキーマ 6 件と参照文書 9 件、合計 15 リソースを提供します。

未対応・終了・移動・取得不能な物件は isError:true と具体的な error.code を返し、完了扱いにしません。推奨物件への置換やログイン・ページスクリプト実行は行いません。対応外の原資料をホストが読める場合は bvr_prepare → validate → freeze → analyze → scenario を使います。ケースファイルの保存は行いません。

## インストール

リポジトリで node scripts/package-plugin.mjs を実行し、生成された artifacts/plugin-marketplace の絶対パスを codex plugin marketplace add に指定します。続いて codex plugin add japan-buy-vs-rent@japan-buy-vs-rent-local を実行します。GitHub 版は codex plugin marketplace add Siyuan-chat/japan-buy-vs-rent、codex plugin add japan-buy-vs-rent@japan-buy-vs-rent です。非公開リポジトリの読み取り権限が必要です。

既存チャットに更新が反映されない場合はクライアントを更新するか新しいチャットで利用します。エントリーポイントは dist/mcp/server.mjs で、mcp.json に stdio 設定があります。

## 検証

npm test でプロトコル・入力検証・失敗時復帰・金融結果を検証します。evals/mcp-smoke.mjs はインストール済みプラグインを公式 MCP SDK で呼び出し、既存計算と比較します。evals/mcp-url-smoke.mjs は実際の公開 URL から全工程を実行します。evals/mcp-codex-host.mjs は Codex ホストの登録一覧を確認します。SDK の実呼出しとホストの登録確認は別々に記録し、現在のチャットへのツール注入やモデルの自動選択を検証したとは扱いません。
