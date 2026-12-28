import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages（https://<user>.github.io/svn-dojo-app/）に置くので、base はリポジトリ名のパス。
// 完全な URL にすると、手元のビルドも公開サイトのファイルを読みに行ってしまう。
export default defineConfig({
  plugins: [react()],
  base: "/svn-dojo-app/",
});
