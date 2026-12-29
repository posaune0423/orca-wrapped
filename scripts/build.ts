import { execFileSync } from "node:child_process";
import { copyFile, mkdir, rm } from "node:fs/promises";

const dir = "dist/wrapped";
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });
async function bundle(entry: string, target: "browser" | "node" | "bun") {
  const result = await Bun.build({
    entrypoints: [entry],
    target,
    format: target === "browser" ? "iife" : "esm",
    minify: true,
  });
  if (!result.success) throw new Error(result.logs.join("\n"));
  return result.outputs[0].text();
}
const js = await bundle("src/player.ts", "browser");
const css = await Bun.file("src/style.css").text();
await Bun.write(
  `${dir}/index.html`,
  `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orca Wrapped</title><style>${css}</style></head><body><main></main><script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
);
await Bun.write(`${dir}/worker.mjs`, await bundle("src/worker.ts", "node"));
for (const name of ["LICENSE", "orca-plugin.json"]) await copyFile(name, `${dir}/${name}`);
await Bun.write("dist/import.js", await bundle("scripts/import.ts", "bun"));
await copyFile("node_modules/zod/LICENSE", `${dir}/ZOD-LICENSE`);
await copyFile("docs/README.ja.md", "dist/README.ja.md");
const screenshots = ["start", "streak", "months", "share", "poster"].map((name) => `demo/${name}.png`);
await mkdir("dist/demo", { recursive: true });
for (const image of screenshots) await copyFile(`docs/${image}`, `dist/${image}`);
await rm("dist/orca-wrapped.zip", { force: true });
execFileSync(
  "zip",
  ["-q", "-X", "-r", "orca-wrapped.zip", "wrapped", "import.js", "README.ja.md", ...screenshots],
  { cwd: "dist" },
);
