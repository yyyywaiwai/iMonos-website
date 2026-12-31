---
title: 一覧から作品を読み取る
description: HTML の CSS セレクターと JSON のパスを使って作品ごとの情報を取り出し、値が欠けた場合の扱いや重複の判定を指定します。
sidebar:
  label: HTML と JSON の読み取り
---

[`parser`](/docs/custom-sources/keys#itemParser) は `request` と同じ階層に書きます。ホームなら `home.parser`、検索なら `search.endpoint.parser` です。値をどこから読み取るかで、書く場所を決めます。

| 読み取りたいもの | 書く場所 | JSON の例 |
| --- | --- | --- |
| 作品が並ぶ配列 | [`parser.items`](/docs/custom-sources/keys#itemParser.items) | `"videos"` |
| 作品 1 件ごとの値 | [`parser.fields`](/docs/custom-sources/keys#fields) | `{"id":{"path":"id"}}` |
| 一覧全体に共通する値 | [`parser.rootFields`](/docs/custom-sources/keys#itemParser.rootFields) | `{"next":{"path":"nextCursor"}}` |

`items` に `videos` を指定したら、`fields` には作品 1 件の中でのパスを書きます。作品の ID を読むパスは `videos.id` ではなく `id` です。

<div class="source-tree not-content">
  <strong>JSON のどこから読むか</strong>
  <ul>
    <li><code>videos</code> を <code>items</code> に指定
      <ul>
        <li>1 件目の <code>id</code> は 101、<code>title</code> は「朝の海」</li>
        <li>2 件目の <code>id</code> は 102、<code>title</code> は「夕暮れの山」</li>
      </ul>
    </li>
    <li><code>nextCursor</code> は一覧に 1 つ。作品の外にあるので、<code>rootFields</code> から読めます。</li>
  </ul>
</div>

たとえば、作品のリンクの中に画像とタイトルがある場合は、リンクを 1 件として扱います。画像を起点にすると、画像のない作品が一覧から抜けてしまいます。

## 作品のフィールド

作品には `id` と、下の表にあるリンク 4 種類のうち最低 1 つが必要です。画像だけでは作品として表示されません。HTML の属性や JSON のどこから値を取り出すかは、項目ごとに[抽出ルール](/docs/custom-sources/keys#fieldRule)で指定します。

| キー | 内容 |
| --- | --- |
| `id` | サイトが各作品に付けた ID。 |
| `detailURL` | 作品の詳細ページへのリンク。 |
| `redirectURL` | 転送用のリンクや共有ページの URL。 |
| `tweetURL` | X の元の投稿へのリンク。 |
| `directVideoURL` | MP4 や HLS など、動画への直接リンク。 |
| `thumbnailURL` | 一覧に表示するサムネイル画像の URL。 |
| `altText` | タイトルや説明文。 |
| `shortId` | [「他の動画」の専用 URL](/docs/custom-sources/related-videos) などで使う短縮 ID。省略すると、ソースの接頭辞を付ける前の `id` を使います。 |
| `username` | 投稿者名。投稿者別の一覧や「他の動画」の取得に使います。 |
| `tweetId` | X の投稿 ID。 |

キーには半角英数字と `_` を使います。独自のキーも追加でき、[再生先を決めるとき](/docs/custom-sources/playback)に `item.キー名` で参照できます。

最終的な詳細リンクには `detailURL` → `redirectURL` → `tweetURL` → `directVideoURL` の順に、最初の有効な URL を使います。`redirectURL` がなければ、この詳細リンクで補います。

相対 URL の基準は一覧を取得した後の最終 URL です。接続を許可していないホストなど、使えない URL はここで除きます。`required: true` では値の有無だけを調べるので、後から URL が無効と分かっても別の候補は試しません。

## HTML の属性と本文を読む

```html
<a class="clip" data-id="101" href="/watch/101">
  <img data-src="/cover/101.jpg" alt="朝の海">
  <h2>朝の海</h2>
</a>
```

次の例は `parser` の中身です。起点が `a` 自身なので、`href` を読むときに `selector` は要りません。画像と見出しは `a` の内側を探します。

```json
{
  "items": "a.clip[data-id]",
  "fields": {
    "id": { "attr": "data-id", "required": true },
    "detailURL": { "attr": "href", "required": true },
    "thumbnailURL": { "selector": "img", "attrs": ["data-src", "src"] },
    "altText": {
      "selector": "h2",
      "transforms": ["trim"],
      "fallback": [{ "selector": "img", "attr": "alt" }],
      "default": "タイトルなし"
    }
  },
  "deduplicateBy": "id",
  "failWhenAllDropped": true
}
```

`attrs` は左から順に属性を調べ、空でない最初の値を採用します。`altText` では見出しの前後の空白を除き、何も残らなければ画像の `alt`、それもなければ「タイトルなし」を使います。

### 探す範囲

`scope` で起点を決め、`selector` で要素を絞ります。

| `scope` | 探す場所 |
| --- | --- |
| `self`（既定） | 指定した要素の内側。セレクターを省くと要素自身。 |
| `ancestor` | 親から順に外側へ。 |
| `previousSibling`、`nextSibling` | 同じ親を持つ前後の要素を近い順に。 |
| `previousDocumentMatch`、`nextDocumentMatch` | 文書内で起点より前、または後にある要素を近い順に。祖先と子孫は除きます。 |
| `document` | 文書全体を先頭から。 |

最後の 3 種類では `selector` が必須です。前後を文書内で探す場合、`maxSourceDistance` で元の HTML 上の距離に上限を設けられます。単位は UTF-16 コード単位です。

セレクターにはタグ名、`*`、`#id`、`.class`、属性の有無や値、空白・`>`・`+`・`~` による要素の関係、カンマ区切りを使えます。`:nth-child()`、`:not()`、`:is()`、`:has()`、`:contains()` などにも対応しています。`::before` などの疑似要素は対象外です。

### 値と位置を選ぶ

`attr` も `attrs` も書かなければ、既定の `extract` は `text` です。

- `text` は子孫も含む本文を読み、連続する空白をまとめます。空白を保つには `rawText`、直下のテキストだけを読むには `ownText` を使います。
- `innerHTML` は内側の HTML、`outerHTML` は要素自身を含む HTML です。
- `documentIndex` は、文書内でその要素より前にあり、`among` に一致する要素の数です。最初の位置は `0` です。

候補が複数あれば、`index` で先頭からの位置を指定します。既定は `0`、末尾は `-1` です。別のフィールドの値を位置として使うときは、`index` の代わりに `indexFrom` にその名前を書きます。値は 0 以上の整数にします。

`"index": "all"` は候補全体を対象にします。通常のフィールドが返すのは最初の有効な値 1 つです。[次のページ番号を選ぶ場合](/docs/custom-sources/pagination)は候補をまとめて比較できます。

<details>
<summary>元の HTML にある閉じたリンクの順番を使う場合（エンジン 11）</summary>

通常の番号は文書内の要素の並び順で決まります。元の HTML で `</a>` までそろったリンクだけに番号を振る場合は、`parser` に `"closedAnchorIndex": "position"` を指定します。`fields.position` に書くのは次の 2 項目だけです。

```json
{ "extract": "documentIndex", "among": "a" }
```

`among` は `a` または `a.クラス名` です。クラス名は半角英数字・`_`・`-` を使い、対象の HTML では `class` 属性を引用符で囲みます。コメントやスクリプト内のリンクも番号に数えますが、文書の要素として存在しない作品は作りません。閉じていないリンクや、外側のリンクと重なる内側のリンクは対象外です。

</details>

## JSON の配列とキーを読む

次は `home` の例です。`ok` が真なら `data.entries` の作品を読み、`type` が `clip` のものだけを表示します。`ok` に必要なのは JSON の真偽値 `true` です。文字列の `"true"` は受け付けません。

```json
{
  "request": { "url": "{{homepage}}/api/list" },
  "response": { "type": "json" },
  "parser": {
    "items": "data.entries",
    "rootFields": { "ok": { "path": "ok", "jsonScalarType": "boolean" } },
    "requires": { "op": "equals", "field": "root.ok", "value": true },
    "missingItems": "error",
    "fields": {
      "id": { "path": "id", "required": true },
      "detailURL": "{{origin}}/watch/{{id|urlencode}}",
      "thumbnailURL": { "paths": ["cover.url", "poster"] },
      "altText": { "path": "title", "transforms": ["trim"] },
      "kind": { "path": "type" }
    },
    "filter": { "op": "equals", "field": "kind", "value": "clip" },
    "deduplicateBy": "id"
  }
}
```

`items` は応答全体から、`fields` の `path` は各作品からたどります。`items` に変数は使えません。フィールドの `path` と `paths` には[テンプレート](/docs/custom-sources/requests)を使えます。

### パスの書き方

| 例 | 読み取る値 |
| --- | --- |
| `$` | 現在の起点そのもの。応答が配列で始まるなら `items` に指定します。 |
| `images[0].url`、`images[-1].url` | 最初、最後の画像の URL。 |
| `['odd.key']` | 名前にドットを含むキー。`first` や `last` というキーを単独で読む場合も引用します。 |
| `variants[*].url` | 配列内の各要素の `url`。欠落と `null` は除きます。 |
| `videos[?(@.active == true)]` | `active` が真の要素。`@` は判定中の要素を表します。 |

配列を絞ってから値を 1 つ選ぶには `|` でつなぎます。次は MP4 の候補の中でビットレートが最も高いものを選び、その URL を取り出す例です。

```text
variants[?type=='video/mp4'] | maxBy(bitrate) | url
```

ほかに `first`、`last`、`minBy(path)`、`firstMatching('正規表現')`、`firstMatching(path, '正規表現')` が使えます。`author | objectPresent()` は、`author` が空のオブジェクトでも `true` を返します。オブジェクト以外なら値を返しません（エンジン 4 以降）。

## JSON の型を検査する

**特定の値だけを調べる**なら、エンジン 2 以降で `jsonScalarType` に `string` または `boolean` を指定します。`path`、`paths` の順に調べ、キーの欠落と `null` を飛ばして最初の値を採用します。後ろの候補に型の違う値があれば、最初の値が正しくても `invalidResponse` です。`fallback` や `default` とは併用しません。

**配列内の全作品を調べる**なら、[`response.jsonRecordList`](/docs/custom-sources/keys#jsonRecordList) にキーと型を指定します。次は[検索の例](/docs/custom-sources/feed)の `response` を置き換える場合です。

```json
{
  "type": "json",
  "jsonRecordList": {
    "arrayKey": "videos",
    "rootFields": { "nextCursor": "optionalString" },
    "itemFields": {
      "id": "string",
      "title": "string",
      "image": "optionalString",
      "video": "string"
    }
  }
}
```

先頭 500 件に絞る前に、すべての要素を検査します。後のパスで読めるのは指定した配列とフィールドだけです。`response.body` は元の本文のままです。

同じ `rootFields` でも、書く場所で役割が変わります。

| 書く場所 | `nextCursor` を扱う例 |
| --- | --- |
| [`response.jsonRecordList.rootFields`](/docs/custom-sources/keys#jsonRecordList.rootFields) | `{"nextCursor":"optionalString"}` と書いて、値の型を検査します。 |
| [`parser.rootFields`](/docs/custom-sources/keys#itemParser.rootFields) | `{"next":{"path":"nextCursor"}}` と書いて、値を `root.next` として使います。 |

同じように、`itemFields` は各作品の型を検査するための設定です。作品の一覧を読み取るには `parser.items` と `parser.fields` も書きます。

| 必要なエンジン | 使える型や設定 |
| --- | --- |
| 3 | `string`、`integer`、`optionalString`、`optionalInteger` |
| 5 | `boolean`、`optionalURL`、`optionalDouble` |
| 6 | `nestedPaths: true`、`nextServerAction` との併用 |
| 7 | `optionalBoolean` |
| 8 | `url`、`stringArray`、`nullOrMissing` |
| 9 | `optionalStringArray` |

`optional` で始まる型はキーの欠落と `null` も許します。`nullOrMissing` で許されるのは欠落と `null` だけです。`stringArray` は空配列も受け付けますが、要素があればすべて文字列である必要があります。`nestedPaths: true` のときだけ、`data.entries` のようにドット 1 つで階層を指定できます。

`itemFields` は 1 項目以上、`rootFields` と合わせて 32 項目までです。キーと `arrayKey` は UTF-8 で各 1〜128 バイト。`arrayKey` と同じキーは `rootFields` に書けません。描画後の応答には使えません。通常の JSON では前処理と文字コードの指定を省きます。

## 値が複数あるとき、見つからないとき

1. `when` が真なら値を取り出します。固定値は `value`、変数を含む文字列は `template`、別のフィールドの参照は `from` に書きます。`"{{id}}"` は `{"template":"{{id}}"}` の省略形です。`from` には `"id"` と書きます。
2. 空文字を除き、`regex` があれば最初の一致を使います。`captureGroup` の既定値は、丸括弧で囲んだグループがあれば `1`、なければ一致全体を表す `0` です。HTML ではその後に `index` を選びます。
3. `transforms` を左から順に適用します。途中で値がなくなったら、そこで変換を打ち切ります。
4. `when` が偽だった場合も含め、値が取れなければ `fallback` の各ルールを順に試します。最後の手段が固定値の `default` です。元の変換や正規表現は適用し直しません。

通常の `paths` では値を取り出せた時点でパスが決まります。その値が変換で空になっても、次のパスには戻りません。**変換まで含めて別の候補を試すには `fallback`** を使います。

同じ階層のフィールドは記述順にかかわらず名前で参照できます。応答全体の値を参照するときは `root.名前` を使います。互いに参照し合うルールは循環参照のエラーです。

### 値を変換する

```json
{
  "attr": "data-meta",
  "transforms": [
    { "type": "jsonQuery", "path": "cover.url" },
    "resolveURL"
  ]
}
```

この例では HTML 属性の中にある JSON を読み、画像の相対 URL を絶対 URL に変えます。引数が要らない変換は名前だけで指定できます。引数が必要な場合は[変換ごとのキー](/docs/custom-sources/keys#transform)を確認してください。

| 用途 | 変換名と引数 |
| --- | --- |
| 文字の整形 | `trim`、`lowercase`、`uppercase`、`decodeHTMLEntities`、`stripHTMLTags`、`unescapeSlashes`、`base64Decode` |
| 文字列の置換 | `stripPrefix` と `stripSuffix` は `value`、`replace` は `from` と `to`、`regexReplace` は `pattern` と `replacement`。 |
| 部分一致の抽出 | `regexExtract` は `pattern` と `group`。`group` の既定は常に `1` で、一致全体なら `0` を指定します。 |
| URL の整形 | `urlEncode`、`urlDecode`、`resolveURL`（`base`）、`upgradeHTTPS`（`hosts`）、`removeQueryParams`（`names`）。 |
| URL の一部 | `urlComponent` の `component` に `scheme`、`host`、`path`、`query`、`fragment`、`lastPathComponent` のいずれかを指定します。 |
| 投稿や表示用の値 | `extractTweetID`、`extractTwimgMP4`、`canonicalTweetURL`、`formatNumber`。`template` の中では `{{value}}` が現在の値です。 |

`resolveURL` の基準は処理中の応答の最終 URL です。`base` を `homepage` や固定の絶対 URL に変えることもできます。

エンジン 11 の `urlQueryItem` は `name` と大小文字まで一致する最初の値を 1 回だけデコードします。`+` はそのままです。`jsonQuery` には固定の `path` を UTF-8 で 4,096 バイトまで指定できます。結果が配列やオブジェクトのときは値を返しません。どちらの変換も入力の上限は 256 KiB です。

## 条件と重複の判定

[条件式](/docs/custom-sources/keys#predicate)は、判定する対象によって書く場所が変わります。`field` には `{{}}` を付けずに変数名を書いてください。

| 書く場所 | 条件を満たさなかったとき |
| --- | --- |
| [`parser.requires`](/docs/custom-sources/keys#itemParser.requires) | 応答全体を受け入れず、`invalidResponse` エラーにします。 |
| [`parser.filter`](/docs/custom-sources/keys#itemParser.filter) | 該当する作品だけを一覧から外します。 |
| [`parser.fields.altText.when`](/docs/custom-sources/keys#fieldRule.when) | 説明文の読み取りを省きます。`fallback`、`default` があれば順に試します。 |

| `op` | 判定 |
| --- | --- |
| `exists` | 空でない値があるか。`"0"` や `"false"` も真です。 |
| `equals`／`eq`、`notEquals`／`ne`、`contains`、`in` | 比較する値は `value` に指定します。`in` だけは `values` に配列を指定します。この 4 種類はどれも `caseInsensitive: true` に対応しています。 |
| `matches` | `pattern` の正規表現と一致するか。大小文字を区別しない場合は `(?i)` を付けます。 |
| `gt`、`gte`、`lt`、`lte` | `value` と数値で比較します。順に「より大きい」「以上」「より小さい」「以下」です。 |
| `and`、`or`、`not` | `and` と `or` は `conditions` の配列、`not` は `condition` 1 つを使います。 |
| `isTextContentType`（11） | テキスト、HTML、XML、JSON などのメディア型か。`allowJSON: false` で JSON を除き、`allowMissing: true` で未指定も許します。 |
| `isXPostURL`（11） | X または Twitter の投稿 URL か。パス中の `/status/数字` または `/statuses/数字` を調べます。 |

処理する候補は `items` で見つけた先頭 500 件までです。`required: true` の値がない作品を除き、`filter` を適用します。

重複を除くには `deduplicateBy` で比較するフィールドを選びます。たとえば `"id"` なら、同じ ID の作品のうち残るのは最初の 1 件だけです。指定がなければ同じ ID の作品も残ります。

## 一覧が空になる条件

- JSON の `missingItems: "error"` は、一覧のキーがない、`null`、配列でない場合をエラーにします。空配列は正常です。既定の `"empty"` では欠落と `null` は 0 件、単独のオブジェクトや数値などは 1 件として扱います。
- `parser` を配列で書くと、絞り込みと重複の除外を経て 1 件以上残った最初の結果を使います。複数の結果は結合しません。型の違いや `requires` の失敗は次の候補に進む条件ではありません。
- [詳細の補完](/docs/custom-sources/pagination)や最終的な ID・URL の検査はその後です。この段階で全件が消えても、別の `parser` は試しません。
- 最終結果が 0 件なら常にエラーにするには `emptyResult: "error"` を指定します。候補はあったのに 1 件も残らなかったときだけエラーにするなら `failWhenAllDropped: true` です。意図的に全件を除外した場合も含みます。
