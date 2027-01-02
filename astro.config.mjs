// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site: "https://imonos-website.pages.dev",
  // The legacy site shipped `.html` URLs; keeping them avoids breaking
  // links already shared in Discord and indexed by search engines.
  build: { format: "file" },
  // Starlight otherwise enables prefetching site-wide, including sample downloads.
  prefetch: false,
  redirects: { "/docs": "/docs/custom-sources" },
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [
    react(),
    starlight({
      title: "iMons ガイド",
      favicon: "/app-icon.png",
      locales: { root: { label: "日本語", lang: "ja" } },
      disable404Route: true,
      social: [
        { icon: "discord", label: "サポート Discord", href: "https://discord.com/invite/DfRhN8uFjX" },
      ],
      customCss: ["./src/styles/docs.css"],
      expressiveCode: { defaultProps: { wrap: true } },
      components: {
        Search: "./src/components/DocsSearch.astro",
        SiteTitle: "./src/components/SiteBrand.astro",
        ThemeProvider: "./src/components/DocsTheme.astro",
        ThemeSelect: "./src/components/DocsTheme.astro",
      },
      sidebar: [
        {
          label: "カスタムソースの作り方",
          items: [
            "docs/custom-sources",
            "docs/custom-sources/ai",
            "docs/custom-sources/builder",
            "docs/custom-sources/form",
            "docs/custom-sources/quickstart",
            "docs/custom-sources/feed",
          ],
        },
        {
          label: "iMons で使う",
          items: [
            "docs/custom-sources/import",
            "docs/custom-sources/url-lookup",
            "docs/custom-sources/related-videos",
            "docs/custom-sources/shared-folders",
            "docs/custom-sources/troubleshooting",
          ],
        },
        {
          label: "定義ファイルの仕様",
          items: [
            "docs/custom-sources/keys",
            "docs/custom-sources/definition",
            "docs/custom-sources/requests",
            "docs/custom-sources/parsing",
            "docs/custom-sources/pagination",
            "docs/custom-sources/playback",
          ],
        },
      ],
    }),
  ],
});
