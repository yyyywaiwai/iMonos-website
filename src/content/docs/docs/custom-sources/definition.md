---
title: 定義ファイルの構造とバージョン
description: SourceDefinition v2 の必須項目、ホーム・検索・ランキングの違い、選択肢、共通部分の参照、機能ごとに必要なエンジンのバージョンです。
sidebar:
  label: 基本項目とバージョン
---

カスタムソース 1 件の定義を UTF-8 の JSON オブジェクト 1 つにまとめます。ファイルの拡張子は `.imonossource` または `.json` です。まず[ホームだけの定義](/docs/custom-sources/quickstart)を作り、必要な機能を同じオブジェクトに加えます。

## 必須項目

| キー | 指定する値 |
| --- | --- |
| `schemaVersion` | 整数の `2`。文字列の `"2"` とは区別します。 |
| `id` | ソース固有の ID。英小文字で始め、英小文字・数字・`_` だけで 2〜32 文字にします。例：`sample_clips` |
| `name` | 表示名。前後の空白と改行を除いて 1〜60 文字です。 |
| `homepage` | サイトの公開 HTTPS URL。ここに指定したホストへの接続は自動で許可されます。 |
| `home`・`ranking`・`search` | このうち最低 1 つ。`account` や `urlLookup` だけでは登録できません。 |

同じオブジェクト内でキーを重複させるとエラーになります。未知のキーは警告が出て読み飛ばされる場合があります。エラーがなくても、意図した設定が反映されなければ警告を確認してください。

`localizedNames` に `{"ja":"海の記録","en":"Coast"}` のような辞書を指定できます。言語が一致しないときは `name` が表示されるので、`name` も必要です。

### ソースの ID と作品の ID

定義の先頭の `id` はサイトを、`parser.fields.id` はその中の作品を見分けます。ソースが `sample_clips`、作品が `101` なら、iMons が使う作品の ID は `custom.sample_clips-101` です。`custom.` やソース ID を作品ごとに書き足す必要はありません。

一覧の並び順を作品の ID にすると、先頭に新着が入るたびに同じ ID が別の作品を指してしまいます。サイト固有の作品番号など、順番が変わっても変わらない値を使います。

## 機能ごとに取得先を指定する

一覧の取得先と読み取り方をまとめた設定がエンドポイントです。`request` と `parser` は `home` の場合だけ直下に置き、それ以外では `endpoint` の中に置きます。

| 機能 | 設定の場所 | 入力 |
| --- | --- | --- |
| ホーム | `home` | なし |
| ランキング | `ranking.endpoint` | 期間などの選択肢 |
| 検索 | `search.endpoint` | 検索語 `{{query}}` と選択肢 |
| 投稿者の動画 | `account.endpoint` | 投稿者名 `{{username}}` |
| URL や ID からの検索 | `urlLookup.endpoint` | 入力文字列 `{{input}}` |

エンドポイントには次の項目を指定します。

| キー | 役割 |
| --- | --- |
| `prepareSteps` | 一覧より先に別のページなどから値を取得します。最大 6 件です。 |
| `request` | 必須。取得先の `url` に加え、メソッドやクエリなどを指定します。 |
| `response` | 応答の形式と成功とみなす HTTP ステータス。既定は HTML、200〜299 です。 |
| `parser` | 必須。`items` で候補を選び、`fields` で各作品の値を読みます。複数の候補を試すときもキーは単数の `parser` です。 |
| `pagination` | 次のページの求め方。省略すると 1 ページで終了します。 |
| `hydrate` | `false` なら、この一覧だけ詳細の取得を省きます。 |
| `errorFields` と `errors` | 成功範囲外の応答から理由を読み、エラーを分類します。 |

### ランキングに期間を付ける

次は[検索とページ送りの定義](/docs/custom-sources/feed)に加える `ranking` の例です。`/top` が `listing` と同じ形式の JSON を返す場合に使えます。

```json
{
  "ranking": {
    "options": [{
      "id": "period",
      "label": "集計期間",
      "defaultOption": "weekly",
      "options": [
        { "id": "daily", "label": "今日", "value": "1" },
        { "id": "weekly", "label": "今週", "value": "7" }
      ]
    }],
    "endpoint": {
      "$ref": "listing",
      "request": {
        "url": "{{homepage}}/top",
        "query": [
          { "name": "days", "value": "{{options.period}}" },
          { "name": "cursor", "value": "{{cursor}}" }
        ]
      }
    }
  }
}
```

最初に選ばれるのは `weekly` です。画面には「今週」と表示され、サイトには `days=7` を送ります。`options` で選択肢を宣言しただけではリクエストは変わりません。送る値を `request` で参照します。

| 変数 | 「今週」を選んだときの値 |
| --- | --- |
| `{{options.period}}` | `7`。`value` がなければ選択肢の `id` |
| `{{options.period.id}}` | `weekly` |
| `{{options.period.label}}` | 今週 |

グループの `id` には半角英数字と `_` を使います。各グループには 1 件以上の選択肢を入れ、選択肢の `id` はグループ内で重複させません。`defaultOption` を省くと先頭が選ばれます。

選択肢に `"values": {"unit":"day"}` を加えると、`{{options.period.unit}}` で取り出せます。追加のキーに `id` と `label` は使えません。

`options` と補足の `subtitle` はランキングと検索の両方で使えます。検索欄に出す案内は `search.placeholder` です。`label`、`subtitle`、`placeholder` には文字列か、言語ごとの辞書を指定できます。

### 投稿者や投稿 URL から探す

`account` を使うときは、一覧から投稿者名を `username` として取り出しておきます。`usernameTransforms` を省くと、入力値の前後の空白だけを取り除きます。

`filterByUsername: true` は投稿者名を比べるときに前後の空白、先頭の `@`、英字の大小を無視します。一致する作品が 1 件もないときは全件を残すため、厳密な絞り込みには使えません。

`urlLookup.input` では、入力から取り出した値を `{{vars.名前}}` として使えます。次は `https://clips.example/watch/101` から `101` を取り出す例です。指定に合わなければ通信の前に入力エラーになります。

```json
{
  "urlLookup": {
    "input": {
      "clip": {
        "from": "input",
        "regex": "^https://clips[.]example/watch/([0-9]+)$",
        "required": true
      }
    },
    "endpoint": {
      "$ref": "listing",
      "request": { "url": "{{homepage}}/by-id/{{vars.clip}}" },
      "pagination": { "type": "none" }
    }
  }
}
```

これも `fragments.listing` がある定義への追加例です。`urlLookup` は接続テストや CLI で試せます。定義に書いても、通常の「保存」タブに貼り付けた URL の処理先には自動で加わりません。

## 共通部分を fragments にまとめる

`fragments` に JSON の値を置き、同じ定義から `{"$ref":"listing"}` のように参照します。エンジン 11 以上の機能です。

- 名前は半角英字か `_` で始め、以降は半角英数字、`_`、`-` を使います。長さは 1〜64 文字、最大 128 件です。大文字と小文字は区別します。
- 参照先がオブジェクトなら、`$ref` と同じ階層にキーを追加できます。すでにあるキーは値を丸ごと置き換えます。入れ子を部分的に合成したり、配列を連結したりはしません。
- 定義全体と、先頭の `id`、`schemaVersion`、`minEngineVersion` は参照にできません。別ファイルや URL も参照できません。
- `fragments` があるときは POST の JSON 本文でも `$ref` を参照と解釈します。使っていない部分でも、未定義の参照や循環参照はエラーです。

参照を含めた深さは 48、展開時の上限は 65,536 ノード、1 MiB です。未使用の値や置き換える前の値も数えます。展開した後に、各項目の型や通信先を検査します。参照を残して再編集したい場合は、iMons に渡す前に Builder の下書きも保存してください。

## 必要なエンジンを決める

`schemaVersion` は `2` のままにし、使う機能の中で最も大きい番号を `minEngineVersion` に指定します。たとえば `webPage` だけなら `10`、さらに `fragments` を使うなら `11` です。基本的な一覧だけなら省略できます。

| 最低バージョン | そのバージョンから使える指定 |
| --- | --- |
| 2 | `jsonScalarType` |
| 3 | `jsonRecordList` の `string`、`integer`、`optionalString`、`optionalInteger` |
| 4 | JSON クエリの `objectPresent()` |
| 5 | `jsonRecordList` の `boolean`、`optionalURL`、`optionalDouble` |
| 6 | `jsonRecordList` の `nestedPaths: true`、`jsonRecordList` と `nextServerAction` の併用 |
| 7 | `jsonRecordList` の `optionalBoolean` |
| 8 | `jsonRecordList` の `url`、`stringArray`、`nullOrMissing` |
| 9 | `jsonRecordList` の `optionalStringArray` |
| 10 | `playback` の `webPage`・`sharedLink`、動画解決の `webViewMedia` |
| 11 | `fragments`、`closedAnchorIndex`、`requireExactPageSize`、`itemHydration.when`、`videoResolver[].requires`、`isTextContentType`、`isXPostURL`、`urlQueryItem`、`jsonQuery`、カスタムソースの共有フォルダ |

## エディタで構造を検査する

[定義形式 v2 の JSON Schema](/examples/custom-sources/source-definition.schema.json) を保存し、エディタの設定で定義ファイルに関連付けます。[ライセンス](/examples/custom-sources/LICENSE.txt)は MIT です。

スキーマは項目の型や参照の書き方を調べるものです。カスタムソースだけに適用される制限、参照先の存在、展開後の内容、接続先の可否は Builder や iMons の「検証結果」でも確認してください。
