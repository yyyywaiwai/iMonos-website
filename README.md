# iMons website

Astro + [Starlight](https://starlight.astro.build/) + React + Tailwind CSS v4 + [shadcn/ui](https://ui.shadcn.com), deployed to
Cloudflare Pages.

## 開発

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # dist/ へ静的出力
npm run preview  # ビルド結果を確認
npm run check    # 型チェックとキー一覧の検査
```

## Cloudflare Pages の設定

素の HTML を配信していた構成から移行したため、Pages 側の設定を変更する必要があります。

| 項目 | 値 |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |

## 構成

```
src/
  pages/            ルーティング（ファイル名がそのまま URL になる）
  content/docs/docs/custom-sources/   カスタムコンテンツソースのガイド（Markdown・MDX）
  content/i18n/     ガイドの検索などに使う日本語の文言
  layouts/          BaseLayout（<head>・meta）と InstallLayout
  components/ui/    shadcn/ui コンポーネント
  components/       サイト固有のコンポーネント
  data/             定義ファイルのキー一覧
  scripts/          メニュー、現在位置の表示、キーの絞り込み、Story の読書進捗
  styles/           共通の配色とフォント（brand.css）、サイト用とガイド用のスタイル
public/             そのまま配信される静的ファイル（画像・_headers・_redirects）
```

### カスタムコンテンツソースのガイド

`/docs/custom-sources` が入口です。ページの順番は `astro.config.mjs` の `sidebar` で指定します。ガイド内の検索は `npm run build` の後に `npm run preview` で確認してください。

[キー一覧](https://imonos-website.pages.dev/docs/custom-sources/keys)は `src/data/source-keys.mjs` で管理します。各行はキー名、型、必須になる条件、説明、子のグループ ID（任意）の順です。`path` は書く場所の例です。ホームと検索のように同じ構造を使う場合は、同じ子グループを指定してください。`npm run check` でキー名と必須項目を配布用の JSON Schema と照合します。

定義と応答の例は `public/examples/custom-sources/` にあります。MDX のコード欄に `?raw` で読み込むのは、ダウンロード用と同じファイルです。HTML の例はページとして配信しないように `clips.txt` で置き、ダウンロード時に `clips.html` という名前を付けます。

操作画面はサンプルデータで撮影し、個人情報が写っていないことを確認してから `src/assets/sources/` に WebP 形式で保存します。MDX では `SourceScreens.astro` の `steps` に `['overview', '「一覧を試す」を押す', 37.5]` のような配列を画面ごとに渡します。順に、拡張子を除いたファイル名、操作の説明、目印の位置（画像の上端からの割合を % で指定）です。

ガイドは定義形式 v2、エンジン 16 に対応しています。JSON Schema は iMonos の `.devin/skills/imonos-custom-source/references/source-definition.schema.json` と照合し、配布用ではエンジン 13 未満の `mediaHost` と `redirect.hosts` のワイルドカードも検査します。

配布用のサンプルはエンジン 15 以降の `monos-source-cli` で検査できます。一覧・ページ送り・再生先の確認には保存した応答を使うため、外部サイトには接続しません。「他の動画」のテストではホームで読み取った動画 ID を専用 URL に渡します。

```bash
npm run check:examples
# CLI にパスが通っていない場合
MONOS_SOURCE_CLI=/path/to/monos-source-cli npm run check:examples
```

URL 検索専用の `WPT-Media` と `XXF-HLS` は、定義が有効で、警告が `missingThumbnail` だけであることを検査します。動画の候補も確認する場合は、[URL 検索のガイド](src/content/docs/docs/custom-sources/url-lookup.mdx)にある URL で各サイトに接続します。

### URL について

`astro.config.mjs` で `build.format: "file"` を指定し、移行前の `.html`
付き URL を維持しています。Cloudflare Pages では `/story/index.html` と `/story/` を `/story` に、`/docs` を `/docs/custom-sources` に転送します。

### コンポーネントの追加

```bash
npx shadcn@latest add <component>
```

`.astro` から shadcn コンポーネントを使う際の注意点:

- `Button` / `Card` / `Badge` / `Separator` のような表示専用のものは
  `client:*` なしで使えます。静的 HTML になり JS は配信されません。
- `asChild` は使えません。Astro は子要素を `<astro-slot>` の文字列として渡すため、
  Radix の `Slot` がマージ先の要素を見つけられません。リンクをボタン風にしたい場合は
  `cn(buttonVariants(), ...)` を `<a>` の `class` に渡してください。
- Accordion のように内部で context を使うものは、ツリー全体を 1 つの `.tsx`
  にまとめて `client:visible` などを付けた 1 つの island にする必要があります
  （`src/components/FaqAccordion.tsx` が例）。
