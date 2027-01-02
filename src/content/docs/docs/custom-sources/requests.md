---
title: リクエストと応答
description: 取得先の URL、変数、GET・POST、許可するホスト、事前取得、HTML の描画、JSON の前処理、Cookie の扱いを説明します。
---

[`request`](/docs/custom-sources/keys#request) にはサイトに送る内容を、[`response`](/docs/custom-sources/keys#response) には返ってきたデータの読み方を書きます。ホームなら `home` の中に、検索なら `search.endpoint` の中に並べます。

次は検索の例です。送りたい検索語を `request.query` に、受け取るデータの形式を `response.type` に指定しています。

<ol class="source-flow not-content" role="list" aria-label="検索語を送って一覧を受け取る流れ">
  <li><small>iMons の検索欄</small><strong>検索語を入力</strong><code><b>sea</b></code></li>
  <li><small>request</small><strong>サイトに送信</strong><code>/api/videos?q=<b>sea</b></code></li>
  <li><small>response</small><strong>JSON を受け取る</strong><code>type: json</code></li>
</ol>

```json
{
  "request": {
    "url": "{{homepage}}/api/videos",
    "query": [
      { "name": "q", "value": "{{query}}" },
      { "name": "cursor", "value": "{{cursor}}" }
    ]
  },
  "response": { "type": "json" }
}
```

検索語が `sea & sky` なら、初回のクエリは `?q=sea%20%26%20sky` です。`query` に指定した値は自動でエンコードされます。上の例を組み込んだ[検索用の定義](/docs/custom-sources/feed)で、次のページの URL も確かめられます。

## 接続先を指定する

`homepage` のホストは自動で許可されます。たとえば `https://clips.example` の画像が `img.clips.example` にあり、動画が `media.clips.example` にある場合は、定義の一番外側に次の項目を加えます。

```json
{
  "allowedHosts": ["img.clips.example", "media.clips.example"]
}
```

[`allowedHosts`](/docs/custom-sources/keys#network.allowedHosts) にはホスト名だけを書きます。`https://`、パス、ポート、変数は含めません。`*.clips.example` はサブドメインに一致しますが、`clips.example` 自体には一致しません。`*` は先頭の `*.` としてだけ使えます。共有フォルダと[プレイヤーの埋め込み先](/docs/custom-sources/playback#埋め込みプレイヤーから探す)には具体的なホスト名が必要です。

追加したホストは画像だけでなく、ほかのリクエストでも使えます。実際に必要なホストだけを指定してください。一覧、詳細ページ、リダイレクト先、抽出した画像や動画の URL も確認の対象です。

カスタムソースの接続先は公開 HTTPS サイトに限ります。通常のリクエストには IP アドレスを直接書かず、公開ホスト名を指定します。端末内やプライベートネットワークのアドレス、ユーザー名やパスワードを埋め込んだ URL は使えません。

### 配信元に参照元を送る

サイトとは別の配信元（CDN）が画像や動画を返すときに参照元を必要とする場合は、定義の一番外側に [`mediaOriginHost`](/docs/custom-sources/keys#network.mediaOriginHost) を指定します。エンジン 14 以上のカスタムソースで使えます。

```json
{
  "minEngineVersion": 14,
  "allowedHosts": ["img.example.net", "*.cdn.example.net"],
  "mediaOriginHost": "*.cdn.example.net"
}
```

たとえば `homepage` が `https://clips.example/archive/` なら、`a.cdn.example.net` に送る `Referer` は `https://clips.example/` です。パスやクエリは送りません。`img.example.net` への接続も許可していますが、こちらにはこの設定で参照元を送りません。

| 指定 | 役割 |
| --- | --- |
| `allowedHosts` | ソース全体で接続を許可するホストを追加します。 |
| [`embeddedPlayer.frameHosts`](/docs/custom-sources/keys#embeddedPlayer.frameHosts) | 許可したホストのうち、プレイヤーの埋め込み先と経由先を指定します。 |
| [`videoResolver[].mediaHost`](/docs/custom-sources/playback#配信元が切り替わる場合) | ブラウザの通信から動画を探すときに、配信元を絞ります。 |
| `mediaOriginHost` | 許可した範囲内で、参照元と一覧の `User-Agent` を送るホスト名かパターンを 1 つ指定します。Cookie の送信範囲は変わりません。 |

対象は iMons と BirdSmith のサムネイル取得・直接再生と、iMons のダウンロードです。Cookie に対応する `User-Agent` があればそちらを優先します。ダウンロードでは URL ごとに送信先を判定しますが、再生中は HLS の子プレイリストや動画の断片、転送先にも同じヘッダーが送られることがあります。

## GET と POST

[`request.url`](/docs/custom-sources/keys#request.url) は必須です。`method` を省くと `GET` になります。本文を送る場合は `POST` を指定します。カスタムソースでは `HEAD` は使えません。

| 送りたいもの | 書く場所 |
| --- | --- |
| URL の末尾に付ける検索語やページ番号 | [`request.query[]`](/docs/custom-sources/keys#requestParameter) に `name` と `value` の組を書きます。 |
| 個別の HTTP ヘッダー | `request.headers[]` に同じ形式で書きます。同名の `defaultHeaders` より優先されます。 |
| フォーム・JSON・テキストの本文 | [`request.body`](/docs/custom-sources/keys#requestBody) に `type` と、形式に応じた値を書きます。 |

`query` と `headers` の各項目には `when` を付けられます。条件を満たさない項目は送りません。1 回の応答の上限は 5 MiB です。

検索語を JSON 本文で受け取るサイトでは、たとえば `request` を次のように書きます。

```json
{
  "method": "POST",
  "url": "{{origin}}/api/search",
  "body": {
    "type": "json",
    "value": { "q": "{{query}}", "limit": 20, "cursor": "{{cursor}}" }
  }
}
```

`json` では、文字列の中の変数だけを展開します。数値の `20` はそのまま数値ですが、`"{{limit}}"` は展開後も文字列です。値がない場合は、該当するキーや配列の要素を省きます。

フォームには `{"type":"formURLEncoded","fields":[{"name":"q","value":"{{query}}"}]}` が使えます。テキストの本文には `{"type":"rawText","text":"{{query}}","contentType":"text/plain"}` を使います。

## 変数の書き方

`{{名前}}` を使うと、その場所で参照できる値を差し込めます。たとえば `homepage` が `https://clips.example/archive/` なら、`{{homepage}}` は `https://clips.example/archive`、`{{origin}}` は `https://clips.example` です。

iMons と BirdSmith の対応する入力欄では、[「変数」から候補を選んで挿入](/docs/custom-sources/form#テンプレートに変数を入れる)できます。

| 使う場面 | 変数 |
| --- | --- |
| 共通 | `homepage`、`origin`、`host`、`source.id`、`source.name`、`locale.language` |
| 機能ごとの入力 | `query`、`username`、`input`、`options.グループ名` |
| [「他の動画」の専用 URL](/docs/custom-sources/related-videos) | `shortId` は必須、`username` は任意です。現在の作品の値を `item.` なしで参照します。 |
| ページ送り | `page`、`pageToken`、`offset`、`cursor`、`limit`、`pageSize`。使える変数は[方式](/docs/custom-sources/pagination)によって異なります。 |
| [URL 検索](/docs/custom-sources/url-lookup)の入力から取り出した値・事前取得の結果 | `vars.名前`。たとえば `urlLookup.input.clip` で取り出した値は `{{vars.clip}}` です。 |
| 応答を受け取った後 | `response.url`（転送後の URL）、`response.status`、`response.body`（前処理前の本文）、`response.header.content-type` など |
| 一覧の解析 | 応答全体の `root.名前` と作品ごとの `item.名前` |
| 詳細の補完 | `item.名前` と補完前の `list.名前`。一覧の `root` は引き継ぎません。 |
| 動画や投稿のリンクを決めるとき | 共通の変数と `item.名前`。一覧の `vars` や `root` は引き継ぎません。 |

元の作品 ID を動画や投稿の URL のパスに入れる例が `{{item.rawId|urlencode}}` です。ほかに `trim`、`lower`、`upper`、`json` があり、`{{username|trim|lower}}` のように複数の変換を順に適用できます。

`relatedVideos.endpoint` の入力は、UTF-8 で `shortId` が 1〜4,096 バイト、`username` が 1〜256 バイトです。空白だけの値や制御文字を含む値は使えません。たとえば `/videos/{{shortId|urlencode}}/related` と指定します。`shortId` を使わない定義には `unusedInput` の警告が出ます。

クエリとフォームの値は自動でエンコードされます。JSON 本文の文字列も自動でエスケープされるため、重ねて変換する必要はありません。

### 変数に値がない場合

たとえば最初のページで `cursor` が未指定の場合、`query` に `"value":"{{cursor}}"` と書くとパラメーター自体を省きます。`"value":"{{cursor?}}"` と書くと空文字になるので、`cursor=` を送ります。[次ページの URL をたどる方式](/docs/custom-sources/pagination#次ページの-url-をたどる)では、`{{cursor}}` は使えません。

`headers` やフォームも、必要な値がなければその組を省きます。一方、`request.url` や `rawText` の必須変数が欠けると `missingVariables` エラーになります。`?` を付けても、別の機能でしか使えない変数が使えるようにはなりません。

## 一覧の前に値を取得する

たとえば、最新号の番号を `/config` から取得し、それを指定して一覧を開くサイトでは、[`prepareSteps`](/docs/custom-sources/keys#prepareStep) を使います。次はエンドポイントの `prepareSteps` と `request` の例です。別途 `parser` を指定します。

```json
{
  "prepareSteps": [{
    "type": "httpExtract",
    "request": { "url": "{{origin}}/config" },
    "response": { "type": "json" },
    "extract": { "edition": { "path": "edition" } },
    "cacheTTLSeconds": 300
  }],
  "request": {
    "url": "{{origin}}/videos",
    "query": [{ "name": "edition", "value": "{{vars.edition}}" }]
  }
}
```

`/config` が `{"edition":"spring"}` を返すと、一覧の取得先は `/videos?edition=spring` です。各ステップでは `when` で実行するかを決め、取得した値を `extract` で読み、`requires` で結果を確認します。`extract` は最低 1 項目が必要で、`required: false` を指定した項目以外は値が必要です。

- `httpExtract`：HTTP 応答を読み取ります。
- `webViewRender`：サイトが描画した後の HTML を読み取ります。
- `scriptAssetExtract`：同じオリジンにある `script[src]` のファイルをテキストとして調べます。最大 24 件のうち、条件を満たす最初の 1 ファイルを使います。`request.render` とは併用しません。

準備は最大 6 ステップです。`cacheTTLSeconds` は結果を再利用する秒数で、0〜86,400 の範囲で指定します。既定の `0` では再利用しません。

## 応答の形式とエラー

一覧の `response` を省くと、応答の形式は HTML、成功とみなすステータスは 200〜299 です。形式を変えるには `type`、範囲を変えるには `acceptStatus` の `min` と `max` を指定します。文字コードを明示するときは `encoding` に `utf-8` などの名前を書きます。

一覧の `parser` に使える形式は `html` と `json` です。`text` は、動画の解決などで本文を文字列として扱う場合に使います。

JSON の外側に別の記述がある場合は [`response.preprocess`](/docs/custom-sources/keys#responsePreprocessor) で前処理を指定します。

| `type` | 動作 |
| --- | --- |
| `none` | そのまま JSON として読みます。 |
| `ndjson` | 空行を除き、各行の JSON を 1 つの配列にまとめます。 |
| `nextServerAction` | 行 ID の付いた応答から対象の行を選びます。`containsKey` があれば指定した文字列を引用符付きで探し、なければ `lineIndex` で選びます。 |
| `regexExtract` | `pattern` の最初の一致から `group` の部分を取り出します。既定は `1`、一致全体は `0` です。 |

`ndjson` と `nextServerAction` の行区切りは LF です。行末の CR は除きます。型の違いも検出したい場合は、[JSON の型を検査する方法](/docs/custom-sources/parsing)を参照してください。

一覧で成功範囲外のステータスが返った場合は、`errorFields` で応答を読み、[`errors`](/docs/custom-sources/keys#responseErrorRule) の先頭から条件が合うものを探します。次は HTTP 503 のとき、JSON の `message` を表示する例です。503 を `acceptStatus` に含めると、この処理には進みません。

```json
{
  "errorFields": { "reason": { "path": "message" } },
  "errors": [{
    "when": { "op": "equals", "field": "response.status", "value": "503" },
    "kind": "maintenance",
    "message": "{{error.reason}}"
  }]
}
```

## ブラウザで描画した後の HTML を使う

最初の HTML には作品がなく、ページを開いた後に一覧が表示されるサイトでは、`request` に次の `render` を加えます。

```json
{
  "render": {
    "waitForSelector": "article.clip",
    "timeoutSeconds": 20,
    "settleMilliseconds": 300
  }
}
```

この例では最初の `article.clip` が現れてから 300 ミリ秒待って HTML を読みます。待ち時間には次の 3 種類があります。

| 書く場所 | 待つ対象 |
| --- | --- |
| [`request.timeoutSeconds`](/docs/custom-sources/keys#request.timeoutSeconds) | 通信の応答。5〜60 秒です。 |
| [`request.render.timeoutSeconds`](/docs/custom-sources/keys#webRenderOptions.timeoutSeconds) | ブラウザによる描画。5〜60 秒、既定は 20 秒です。 |
| [`request.render.settleMilliseconds`](/docs/custom-sources/keys#webRenderOptions.settleMilliseconds) | HTML を読む前に追加で待つ時間。0〜5,000 ミリ秒です。 |

`waitForSelector` にはブラウザの `querySelector` で使える CSS を指定します。

実行するのはサイト自身のスクリプトです。定義に JavaScript を書いて実行する仕組みはありません。描画は BirdSmith や iMons で試してください。描画後の HTML を保存しておけば、CLI でも読み取り方を確かめられます。

## ログインと Cookie

`defaultCookiePolicy` には `disabled`（使わない）、`session`（セッション中）、`persistent`（継続して保存）のいずれかを指定します。`attachCookiesToMedia` は動画への Cookie の送信に関する指定です。いずれもホームページのサイトに対する既定値で、利用者のサイト別設定が優先されます。Cookie の保存期間はアプリ全体で設定した期間が上限です。

[`auth.loginURL`](/docs/custom-sources/keys#auth) はログイン画面、`auth.requiredCookies` は必要な Cookie の名前、`auth.hint` は説明です。iMons のサイト別設定から開くログイン画面は、ホームページと同じ HTTPS ホスト・ポートで、クエリやフラグメントのない URL にします。省略時はそのサイトの `/` を開きます。

`cloudflare` は `interactive`、`detectOnly`、`disabled` から選べます。リクエストごとの指定が定義全体の指定に優先し、どちらも省略すると `interactive` です。確認画面が表示されたら、サイト上で利用者本人が操作します。

定義には Cookie の値、パスワード、API キーを入れないでください。共有時に一部のヘッダーが取り除かれても、URL や本文に書いた情報まで消えるわけではありません。
