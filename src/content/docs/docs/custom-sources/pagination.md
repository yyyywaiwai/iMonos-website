---
title: ページ送りと詳細情報の補完
description: ページ番号、開始位置、カーソル、「次へ」のリンク、端末側での分割を使い分け、一覧で足りない情報だけを詳細ページから取得します。
sidebar:
  label: ページ送りと詳細の補完
---

次のページを取得する設定と、各作品の詳細を取得する設定は、書く場所が違います。

| 目的 | 書く場所 |
| --- | --- |
| 次のページを取得する | 一覧ごとに [`pagination`](/docs/custom-sources/keys#pagination) を書きます。ホームでは `home.pagination`、検索では `search.endpoint.pagination` です。 |
| 各作品の詳細を補う | 定義の一番外側に [`itemHydration`](/docs/custom-sources/keys#itemHydration) を書きます。 |
| ある一覧だけ詳細を取得しない | その一覧の [`hydrate`](/docs/custom-sources/keys#pipelineEndpoint.hydrate) を `false` にします。ホームなら `home.hydrate` です。 |

## ページ送りの方式を選ぶ

サイトで「次へ」を押したとき、URL や応答のどこが変わるかを調べます。ページ番号などの値を渡す場合は `request` に変数を書きます。次のページの URL が返ってくる場合は、そのリンクを直接たどれます。

| サイトの動き | `pagination.type` | リクエストに使う値 |
| --- | --- | --- |
| `?page=2` のようにページ番号が変わる | `page` | `{{page}}` または `{{pageToken}}` |
| 先頭から何件飛ばすかを指定する | `offset` | `{{offset}}`、`{{limit}}` |
| 応答に次の位置を表す文字列がある | `cursor` | `{{cursor}}` |
| [応答に次のページの URL がある](#次ページの-url-をたどる) | `cursor` と `followNextLink: true` | 初回の URL だけを指定します。 |
| 毎回すべての作品を返す | `clientSlice` | 通常は何も送りません。 |
| 最初の一覧だけを表示する | `none` | `pagination` を省略しても同じです。 |

以下の JSON の例を[検索付きの一覧](/docs/custom-sources/feed)で試す場合は、`fragments.listing` の `request` と `pagination` を差し替えます。検索は `search.endpoint.request` で取得先を上書きしているため、そちらのページ送りの指定も同じ方式に合わせます。

## ページ番号を送る

```json
{
  "request": {
    "url": "{{homepage}}/api/videos",
    "query": [{ "name": "page", "value": "{{page}}" }]
  },
  "pagination": { "type": "page", "start": 1, "pageSize": 20 }
}
```

最初は `?page=1`、次は `?page=2` です。`start` の既定値は `1` で、0 から始まるサイトには `0` を指定します。初回だけパラメーター自体を省くなら `{{pageToken}}` を使います。ページ番号の上限は 1,000,000 です。

次のページがあるかどうかは、次の順で決めます。

1. `nextExtractor` があれば、現在より大きく上限以下の整数のうち、最小の番号に進みます。候補がなければそこで終わります。
2. `nextExtractor` がなく、`hasMoreExtractor` があれば、値が真のときだけ 1 ページ進みます。
3. どちらもなければ、作品が 1 件以上残り、指定した `pageSize` 以上の件数があるときに進みます。`pageSize` を省いた場合は、作品が 1 件以上残れば進みます。

たとえば 3 ページ目に `1`、`2`、`4`、`9` へのリンクがあれば、次は `4` です。HTML のリンクからページ番号を取り出すには、`pagination` に次のように書きます。

```json
{
  "type": "page",
  "nextExtractor": {
    "selector": "nav.pages a",
    "attr": "href",
    "regex": "[?&]page=([0-9]+)",
    "index": "all"
  }
}
```

## 先頭からの件数を送る

```json
{
  "request": {
    "url": "{{homepage}}/api/videos",
    "query": [
      { "name": "offset", "value": "{{offset}}" },
      { "name": "limit", "value": "{{limit}}" }
    ]
  },
  "pagination": {
    "type": "offset",
    "pageSize": 20,
    "totalExtractor": { "path": "total" }
  }
}
```

最初の位置は `start` で指定し、既定は `0` です。次の位置は今の `offset` に今回の件数を足した値です。たとえば応答の `total` が `25` なら、最初の 20 件の後は `offset=20` で残りの 5 件を取得し、そこで終わります。

- 件数が 0 なら終了です。
- `totalExtractor` を使う場合は、次の位置が総件数より小さいことが条件です。`hasMoreExtractor` もあれば、両方の条件を満たす必要があります。
- どちらもなければ `pageSize` が必要です。その件数に届かなければ終了します。`nextExtractor` は使いません。

## 応答のカーソルをそのまま渡す

```json
{
  "request": {
    "url": "{{homepage}}/api/videos",
    "query": [{ "name": "cursor", "value": "{{cursor}}" }]
  },
  "pagination": {
    "type": "cursor",
    "nextExtractor": { "path": "nextCursor" }
  }
}
```

初回は `cursor` を送りません。応答に `"nextCursor": "after-102"` があれば、次は `?cursor=after-102` を付けます。`{{cursor?}}` と書くと初回にも `cursor=` が付くため、空文字を受け付けないサイトでは `?` を付けません。

`nextExtractor` は必須です。次の値が空か直前と同じ場合、または表示できる作品が 0 件の場合は終了します。`hasMoreExtractor` を併用する場合はその値も真でなければ進みません。

## 次ページの URL をたどる

たとえば HTML に `<a rel="next" href="/videos?after=102">次へ</a>` がある場合、`102` だけを抜き出す必要はありません。定義の `minEngineVersion` を `16` 以上にして、一覧の `pagination` に次のように書きます。

```json
{
  "type": "cursor",
  "followNextLink": true,
  "nextExtractor": { "selector": "a[rel=next]", "attr": "href" }
}
```

`request` は初回の GET だけを指定し、`{{page}}` や `{{cursor}}` は入れません。初回が `https://clips.example/videos` なら、次は `https://clips.example/videos?after=102` です。検索でも、2 ページ目以降はリンク先のクエリをそのまま使います。初回の検索語や並び順は自動で付け直しません。

JSON で `{"links":{"next":"?after=102"}}` が返る場合は、`nextExtractor` を `{"path":"links.next"}` にします。相対パスやクエリだけのリンクは、直前の応答の URL を基準に解釈します。

**初回のリクエスト、直前の応答、次のリンクの 3 つでオリジン（スキーム・ホスト・ポート）が一致する場合だけ**、次へ進みます。別のホストを `allowedHosts` に加えても、この制限は変わりません。先頭や現在のページを指すリンク、ユーザー名やパスワードを含むリンクでも終了します。

## 端末側で一覧を分ける

```json
{
  "request": { "url": "{{homepage}}/api/videos" },
  "pagination": { "type": "clientSlice", "pageSize": 20 }
}
```

同じ一覧を毎回取得し、必須項目の確認、絞り込み、重複の除外を済ませてから 20 件ずつ切り出します。詳細の補完は切り出した作品だけが対象です。`pageSize` は必須で、開始位置 `start` の既定値は `0` です。

エンジン 16 以降は、まだ作品が残っているときだけ次の位置を返します。たとえば全 40 件なら、20 件ずつ 2 ページで終わり、空の 3 ページ目は取得しません。`countBasis` や次の位置を読み取る設定は使いません。

## 件数の数え方と終了の条件

`pageSize` に指定できる範囲は 1〜1,000 です。`{{limit}}` と `{{pageSize}}` には同じ数が入ります。`clientSlice` 以外では指定した件数を超えた分も一覧に残ります。

ただし、カスタムソースが 1 回に処理する候補は先頭 500 件までです。サイトに要求する件数も 500 件以内にします。

`page` と `offset` では何を 1 件と数えるかを `countBasis` で選べます。

| 値 | 数える時点 |
| --- | --- |
| `raw`（既定） | `items` で見つけた時点。500 件の制限や必須項目の確認、重複の除外より前です。 |
| `parsed` | 詳細の補完、ID と URL の確認、投稿者名での絞り込みを終えた時点。 |

たとえば `offset=6` から 3 件を受け取り、そのうち 1 件にリンクがなかったとします。`pageSize: 3` だけで判定すると、`raw` なら次は `9` です。`parsed` なら 2 件なので終了します。

エンジン 11 では `pageSize` を指定した `page` と `offset` に `requireExactPageSize: true` を加えられます。件数がぴったり一致するときだけ、通常の継続条件を調べます。多すぎても終了しますが、現在のページの件数は減りません。

`nextExtractor`、`hasMoreExtractor`、`totalExtractor` が値を読む範囲は一覧の応答全体です。`parser.rootFields` で読み取った値は `{"from":"root.next"}` のように参照できます。

`hasMoreExtractor` は前後の空白と英字の大小を無視し、値なし、空文字、`false`、`0`、`no`、`null`、`nil`、`undefined` を偽とみなします。

コマンドで次のページを試すには、結果の `page.next.type` に合わせて `--page`、`--offset`、`--cursor` のいずれかに `page.next.value` を渡します。`clientSlice` の続きは `--offset` です。検索語や並べ替えの指定は変えません。

## 足りない情報だけ詳細ページから補う

一覧で一部の作品にタイトルがないときは、その作品だけ詳細を取得できます。次は定義の一番外側に追加する例です。`when` にはエンジン 11 が必要です。

<div class="source-tree not-content">
  <strong>一覧にタイトル（<code>list.altText</code>）があるか</strong>
  <ul>
    <li><b>ある</b>　詳細を取得せず、一覧のタイトルを使う。</li>
    <li><b>ない</b>　この作品だけ詳細ページを取得する。
      <ul>
        <li><code>title</code> が読めたら、作品にタイトルを補う。</li>
        <li>通信に失敗したり、必須の <code>title</code> が読めなかったりしたら、一覧から外す。</li>
      </ul>
    </li>
  </ul>
</div>

```json
{
  "itemHydration": {
    "when": { "op": "not", "condition": { "op": "exists", "field": "list.altText" } },
    "request": { "url": "{{homepage}}/api/detail/{{item.id|urlencode}}" },
    "response": { "type": "json" },
    "fields": { "altText": { "path": "title", "required": true } }
  }
}
```

`when` を判定するのは通信の前です。タイトルがすでにあれば、詳細を取得せずに作品をそのまま残します。詳細を取得する場合、通信に失敗するか、応答後の `requires` が偽になるか、必須の値が取れなければ、作品そのものが一覧から外れます。

- `list.名前` は補完前の値です。詳細の `fields` や `requires` では `item.名前` は詳細側の同名のルールを優先します。任意の項目で新しい値が取れなければ、一覧の値が残ります。
- 詳細の取得先に `{{item.detailURL}}` を使うときは、一覧の `detailURL` に `"transforms": ["resolveURL"]` を指定して、先に絶対 URL に変えます。詳細の画像を詳細ページ基準で読みたい場合も、詳細側で同じ変換を使います。
- `itemHydration` はすべての一覧に共通です。詳細を取得しない一覧では `request` と同じ階層に `"hydrate": false` を書きます。`when` がある場合や補完を省く場合は、一覧だけで ID とリンクを用意します。
- `concurrency` で同時に取得する件数を 1〜6 件に指定できます。既定は 4 件で、取得が終わった順に並べ替わることはありません。

たとえば 20 件の一覧で全作品の詳細を補うと、一覧の取得とは別に最大 20 件のリクエストが発生します。動画の URL だけが必要なら、[再生先の指定](/docs/custom-sources/playback)を使うと選んだ作品だけを調べられます。
