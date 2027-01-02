---
title: 動画の再生先を指定する
description: 動画の直接リンク、詳細ページ、転送先、埋め込みプレイヤーから再生先を探す方法と、MP4 や HLS を保存できる条件を紹介します。
sidebar:
  label: 再生先と元の投稿
---

一覧から URL を取り出す方法は [`parser.fields`](/docs/custom-sources/keys#fields) に書きます。そこからさらに動画の URL を探す場合は、定義の一番外側に [`videoResolver`](/docs/custom-sources/keys#videoResolverStep) を追加します。

一覧のリンク先を開いて、どの方法を使うか決めます。詳細ページの URL をそのまま動画プレーヤーに渡しても、動画は再生されません。

| リンク先 | 設定 |
| --- | --- |
| MP4 ファイル、HLS の再生リスト | `directVideoURL` に入れます。通常はこれだけで十分です。 |
| 動画の URL を含む HTML や JSON | `videoResolver` の `httpExtract` で読み取ります。 |
| 動画の URL に転送するリンク | `httpRedirectCapture` で転送先を調べます。 |
| 描画後に動画の URL が現れるページ | `webViewRenderExtract` または `webViewMedia` を使います。 |
| 別のページのプレイヤーを埋め込んだ作品詳細 | `webViewMedia` に [`embeddedPlayer`](#埋め込みプレイヤーから探す) を追加します。 |
| サイトのプレーヤーで操作するページ | `playback` を `webPage` にします。 |
| Linkex や Gofile の共有ページ | [共有リンクと共有フォルダの違い](/docs/custom-sources/shared-folders)を確認します。 |

## 直接リンクを優先し、なければ詳細を読む

通常の動画ソースで `videoResolver` を省くと、iMons は一覧の `directVideoURL` を使います。詳細ページから探す方法も使う場合は、定義の一番外側に次の設定を追加します。

<div class="source-tree not-content">
  <strong>この例で再生先を決める順番</strong>
  <ul>
    <li><code>directField</code> で直接リンクが見つかったら、その URL で再生する。</li>
    <li>見つからなければ、<code>httpExtract</code> で詳細を取得する。
      <ul>
        <li>詳細の JSON から <code>media.url</code> を読み取る。</li>
        <li>相対 URL なら、詳細ページを基準に絶対 URL に変える。</li>
      </ul>
    </li>
  </ul>
</div>

```json
{
  "videoResolver": [
    { "type": "directField" },
    {
      "type": "httpExtract",
      "request": { "url": "{{item.detailURL}}" },
      "response": { "type": "json" },
      "extract": { "path": "media.url" }
    }
  ]
}
```

1. `directField` で `directVideoURL` を調べます。別の項目を使う場合は `field` に `"movie"` のように項目名だけを書きます。
2. 直接リンクがなければ `detailURL` を取得します。たとえば応答が `{"media":{"url":"/media/101.mp4"}}` なら、応答の URL を基準に `/media/101.mp4` を絶対 URL に変えます。

`videoResolver` は 1〜8 ステップです。書いた内容が既定の手順を置き換えるので、直接リンクも試すなら `directField` を残します。**最初に使える URL が見つかった時点で探索は終了します。** その URL で再生に失敗しても、次のステップを自動で試すことはありません。

詳細ページが HTML なら、2 番目のステップを次のようにします。`<video><source src="…"></video>` に対応する例です。

```json
{
  "type": "httpExtract",
  "request": { "url": "{{item.detailURL}}" },
  "extract": { "selector": "video source", "attr": "src" }
}
```

`src` が `video` 自身にある場合は `selector` を `"video"` にします。候補が複数ある場合は、[属性や条件で選ぶ方法](/docs/custom-sources/parsing)で本編を絞ります。

一覧に投稿者名がない場合は、[同じ詳細ページから投稿者名も読み取る](/docs/custom-sources/related-videos#詳細ページから投稿者名を読み取る)と、作品を開いたときにその投稿者の動画を表示できます。

### 再生時に参照できる値

再生時には `item.名前` で作品の値を参照します。一覧で使った `root.*` や `vars.*` は引き継がれません。必要な値は一覧の `fields` に独自の項目として残します。

| 変数 | ソース ID が `sample_clips`、作品番号が `101` の場合 |
| --- | --- |
| `{{item.id}}` | `custom.sample_clips-101` |
| `{{item.rawId}}` | `101`。サイトに元の作品番号を渡す場合はこちらを使います。 |
| `{{item.shortId}}` | `shortId` があればその値、なければ `101`。 |

一覧の[詳細補完](/docs/custom-sources/pagination)は、iMons が作品にソース ID を付ける前に行います。補完中の `{{item.id}}` は元の `101` です。

## 転送先を使う

```json
{
  "type": "httpRedirectCapture",
  "request": { "url": "{{item.redirectURL}}" },
  "redirect": { "extensions": ["mp4", "m3u8"] }
}
```

[`redirect.extensions`](/docs/custom-sources/keys#redirectCapture) にはドットを除いた拡張子を、`redirect.hosts` にはホスト名を指定します。両方を指定したときは、**どちらか一方**が一致すれば候補になります。`redirect.hosts` を書いても接続先は増えません。別のホストに移る場合は[接続先の設定](/docs/custom-sources/requests)も確認します。

転送先が条件に合わず、本文に動画へのリンクが残っていれば、同じステップに `extract` を加えて本文も調べられます。

## 通信前と応答後で条件を分ける

| 書く場所 | 条件を調べるタイミング | 下の例で調べること |
| --- | --- | --- |
| [`videoResolver[].when`](/docs/custom-sources/keys#videoResolverStep.when) | 通信の前 | 一覧の `fields` で独自の `watchURL` を読み取れたか。 |
| [`videoResolver[].requires`](/docs/custom-sources/keys#videoResolverStep.requires) | 応答のステータスを確認した後、本文を読む前 | 応答の種類がテキストか。 |

次の例では `watchURL` がある作品だけ再生ページを開きます。応答が条件に合えば、`video` 要素の `src` 属性から動画の URL を取り出します。

```json
{
  "type": "httpExtract",
  "when": { "op": "exists", "field": "item.watchURL" },
  "request": { "url": "{{item.watchURL}}" },
  "requires": { "op": "isTextContentType", "field": "response.header.content-type" },
  "extract": { "selector": "video", "attr": "src" }
}
```

この例では `watchURL` に絶対 URL を入れ、定義の `minEngineVersion` を `11` にします。

`requires` を使えるのは `extract` のある `httpExtract`、`webViewRenderExtract`、`httpRedirectCapture` です。条件に合わなければ `unexpectedResponse` となり、後続のステップがあれば次を試します。転送先がすでに見つかった場合は本文を読まないので、`requires` も調べません。

## ブラウザで描画してから探す

通常の HTML に動画の URL がなく、サイトの読み込みが終わると `video` 要素が現れる場合は、`webViewRenderExtract` で描画後の HTML を読みます。`request` と `extract` の指定は HTML の例と同じです。[描画の待ち方](/docs/custom-sources/requests)は `request.render` で指定します。

ページが読み込む動画のホストが分かっている場合は、エンジン 10 以降の `webViewMedia` も使えます。次は `media.clips.example` から動画が読み込まれる場合です。

```json
{
  "minEngineVersion": 10,
  "allowedHosts": ["media.clips.example"],
  "videoResolver": [
    {
      "type": "webViewMedia",
      "request": { "url": "{{item.detailURL}}" },
      "mediaHost": "media.clips.example"
    }
  ]
}
```

- `request` は GET です。`mediaHost` には許可した配信元を 1 つ指定します。動画ごとの URL は書きません。
- 対象は公開 HTTPS URL で、拡張子は `mp4`、`m3u8`、`m4v`、`mov` です。パスに `preview`、`trailer`、`sample` が含まれるものは除きます。
- `playback` は指定しません。このステップに `field`、`response`、`redirect`、`extract`、`requires` は使えません。

### 配信元が切り替わる場合

動画によって配信元が `a.cdn.example.net`、`b.cdn.example.net` などに切り替わる場合は、エンジン 13 以上で次のように書けます。

```json
{
  "minEngineVersion": 13,
  "allowedHosts": ["*.cdn.example.net"],
  "videoResolver": [{
    "type": "webViewMedia",
    "request": { "url": "{{item.detailURL}}" },
    "mediaHost": "*.cdn.example.net"
  }]
}
```

`allowedHosts` は接続の許可、`mediaHost` は動画を探す条件です。`mediaHost` の範囲は許可した範囲と同じか、それより狭くします。上の例で `mediaHost` だけを `a.cdn.example.net` に絞っても、そのホストの許可に `*.` を使っているため、エンジン 13 以上が必要です。

転送先から探す `httpRedirectCapture` でも、エンジン 13 以上なら `"redirect": { "hosts": ["*.cdn.example.net"] }` と書けます。画像や API の接続を許可するために `allowedHosts` だけで `*.` を使う場合は、13 に上げる必要はありません。配信元に参照元を送るには、別途 [`mediaOriginHost`](/docs/custom-sources/requests#配信元に参照元を送る) を指定します。

### 埋め込みプレイヤーから探す

詳細ページの `iframe` 内で動画を読み込む場合は、`webViewMedia` に [`embeddedPlayer`](/docs/custom-sources/keys#embeddedPlayer) を追加します。省略すると、埋め込み先までは調べません。

たとえば `player.clips.example` のプレイヤーが `media.clips.example` から動画を読み込む場合は、次のように指定します。

```json
{
  "minEngineVersion": 16,
  "allowedHosts": ["player.clips.example", "media.clips.example"],
  "videoResolver": [{
    "type": "webViewMedia",
    "request": { "url": "{{item.detailURL}}" },
    "mediaHost": "media.clips.example",
    "embeddedPlayer": {
      "frameHosts": ["player.clips.example"]
    }
  }]
}
```

- `frameHosts` は埋め込み先です。途中で別のホストを経由する場合は、経由先から順に、重複しないホスト名を 1〜6 件並べます。**最後のホストのプレイヤー**から動画を探します。各ホストは個別に許可してください。`*.clips.example` のような一括指定は使えません。
- `mediaHost` は動画ファイルの配信元です。プレイヤーのホストを許可しても、別の配信元への接続は許可されません。

詳細ページで配信元を切り替える必要がある場合だけ、`embeddedPlayer` の中に次の 2 項目を追加します。たとえば `<button class="server" data-source="2">HD</button>` を選ぶ設定です。

```json
{
  "sourceSelector": "button.server[data-source]",
  "sourceLabel": "HD"
}
```

対象は `data-*` 属性のある切り替えボタンやタブです。CSS セレクターと表示名の両方に一致するものが画面上に 1 つだけあるときに選択します。フォームの送信、外部リンクへの移動、再生ボタンの操作は行いません。

埋め込み先の自動読み込みにログイン用の Cookie は渡しません。保存した HTML から外部のプレイヤーは開かないため、[BirdSmith のライブプレビュー](/docs/custom-sources/builder#予告ではなく本編が再生されるか確かめる)で本編を確認してください。

## サイトのプレーヤーや共有先で再生する

サイト側で再生ボタンを押す必要がある場合は、`minEngineVersion` を 10 以上にして、`"playback": "webPage"` を指定します。`videoResolver` は書きません。iMons は「リンクを確認」に行き先を表示し、利用者が「再生ページを開く」を押すと `detailURL` を開きます。

共有先で動画を選んで再生する場合は、`playback` を `sharedLink` にして、`videoResolver` で共有ページの URL を返します。たとえば一覧の `redirectURL` が Gofile の共有リンクなら、次のように書けます。

```json
{
  "minEngineVersion": 10,
  "allowedHosts": ["gofile.io"],
  "playback": "sharedLink",
  "videoResolver": [{ "type": "directField", "field": "redirectURL" }]
}
```

## ダウンロードもできるようにするには

iMons で直接再生できる MP4 や、暗号化されていないオンデマンドの HLS（`.m3u8`）なら、ソースに保存用の設定を追加する必要はありません。個別ダウンロードと一括ダウンロードの両方に対応しています。HLS の場合は映像と音声を 1 本の MP4 にまとめます。

- HLS のマスタープレイリストに複数の画質がある場合は、帯域幅が最大の映像を選びます。音声が別なら既定の音声を使います。
- 対応するのは MPEG-TS（H.264/AAC）と分割 MP4 です。映像と音声のプレイリストには配信の終わりを示す `#EXT-X-ENDLIST` が必要です。ライブ配信中のもの、暗号化や DRM のあるもの、途中に欠落や不連続な区間があるものは保存できません。
- 子プレイリスト、初期化データ、映像・音声の断片、転送先も[接続を許可したホスト](/docs/custom-sources/requests#接続先を指定する)に限ります。リモートに保存する場合も、端末内で MP4 にまとめるための空き容量が必要です。

[URL 検索のサンプル](/docs/custom-sources/url-lookup#サンプルで試す)で MP4 と HLS の保存を試せます。

「設定」→「パフォーマンス」では、同時に保存する動画の本数と、1 本の取得に使う接続数を別々に調整できます。

| 設定 | 範囲（初期値） | 使い方 |
| --- | --- | --- |
| 同時にダウンロードする本数 | 1〜5 本（3 本） | 複数の動画をまとめて保存するときに、同時に進める本数を決めます。 |
| 動画1本あたりの最大接続数 | 1〜16（4） | 対応する配信元から 1 本の動画を分割して取得します。HLS では映像・音声の各トラックにこの上限を使います。1 にすると分割した部分を順に取得します。 |

接続数の変更は次のダウンロードから反映されます。端末や配信元の負荷を抑えたいときは、接続数を減らしてください。

`webPage` と `sharedLink` は再生専用です。Linkex や Gofile のフォルダから動画を選んで保存する場合は、`playback` の代わりに `"presentation": "sharedFolder"` と `folderDriver` を指定します。詳しくは[ダウンロードに対応した定義例](/docs/custom-sources/shared-folders)を参照してください。

## 元の投稿を X で開く

一覧から元の投稿の URL を取得できるなら、`tweetURL` に入れます。動画の URL とは別の項目です。

一覧だけでは分からない場合は、`minEngineVersion` を 11 以上にして [`postURLResolver`](/docs/custom-sources/keys#postURLResolver) を使います。次は詳細の JSON に `post.url` がある例です。返す投稿のホストも許可しておきます。

```json
{
  "minEngineVersion": 11,
  "allowedHosts": ["x.com"],
  "postURLResolver": {
    "request": { "url": "{{item.detailURL}}" },
    "response": { "type": "json" },
    "result": { "path": "post.url" }
  }
}
```

`tweetURL` がない作品で「Xで開く」を押したときに投稿を探します。再生のたびに投稿を先読みする設定ではありません。CLI では `--post-url-first` で先頭の作品を調べられます。`when` が偽なら通信せずに `postURLResolverNotApplicable` と表示します。
