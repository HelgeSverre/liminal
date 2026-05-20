import { build } from "esbuild";
import { chmod } from "node:fs/promises";

await build({
  entryPoints: ["src/cli.ts"],
  outfile: "dist/cli.js",
  bundle: true,
  platform: "node",
  target: "node18",
  format: "esm",
  banner: { js: "#!/usr/bin/env node" },
  legalComments: "none",
  minifyWhitespace: true,
});

await chmod("dist/cli.js", 0o755);

console.log("built dist/cli.js");
