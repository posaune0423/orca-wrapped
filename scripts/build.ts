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
const icon = Buffer.from(await Bun.file("assets/orca.png").arrayBuffer()).toString("base64");
const js = await bundle("src/player.ts", "browser");
// Orca frames allow embedded fonts only. Nothing is fetched at run time.
const face = Buffer.from(
  await Bun.file(
    "node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  ).arrayBuffer(),
).toString("base64");
const css = `@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${face}) format("woff2");font-weight:100 900;font-stretch:62% 125%}${await Bun.file("src/style.css").text()}`;
await Bun.write(
  `${dir}/index.html`,
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orca Wrapped</title><style>${css}</style></head><body><img alt="Orca" width="36" height="36" src="data:image/png;base64,${icon}"><main></main><script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`,
);
// Orca selects the editor API by entry path, even if a panel uses the same page.
await copyFile(`${dir}/index.html`, `${dir}/editor.html`);
await Bun.write(`${dir}/worker.mjs`, await bundle("src/worker.ts", "node"));
for (const name of ["LICENSE", "orca-plugin.json"]) await copyFile(name, `${dir}/${name}`);
await Bun.write("dist/import.js", await bundle("scripts/import.ts", "bun"));
await copyFile("node_modules/zod/LICENSE", `${dir}/ZOD-LICENSE`);
await copyFile("node_modules/gifenc/LICENSE.md", `${dir}/GIFENC-LICENSE`);
await copyFile("node_modules/mp4-muxer/LICENSE", `${dir}/MP4-MUXER-LICENSE`);
await copyFile("node_modules/@fontsource-variable/archivo/LICENSE", `${dir}/ARCHIVO-LICENSE`);
await copyFile("assets/ORCA-LICENSE", `${dir}/ORCA-LICENSE`);
await copyFile("README.md", "dist/README.md");
await mkdir("dist/docs", { recursive: true });
for (const name of ["README.ja.md", "OPERATIONS.md", "DESIGN.md"])
  await copyFile(`docs/${name}`, `dist/docs/${name}`);
for (const name of ["LICENSE", "CHANGELOG.md"]) await copyFile(name, `dist/${name}`);
const screenshots = ["total", "handoff", "week", "project", "numbers", "share", "poster"].map(
  (name) => `docs/demo/${name}.png`,
);
screenshots.push("docs/demo/recap.gif");
await mkdir("dist/docs/demo", { recursive: true });
for (const image of screenshots) await copyFile(image, `dist/${image}`);
await rm("dist/orca-wrapped.zip", { force: true });
execFileSync(
  "zip",
  [
    "-q",
    "-X",
    "-r",
    "orca-wrapped.zip",
    "wrapped",
    "import.js",
    "README.md",
    "docs/README.ja.md",
    "docs/OPERATIONS.md",
    "docs/DESIGN.md",
    "LICENSE",
    "CHANGELOG.md",
    ...screenshots,
  ],
  { cwd: "dist" },
);
const digest = new Bun.CryptoHasher("sha256")
  .update(await Bun.file("dist/orca-wrapped.zip").arrayBuffer())
  .digest("hex");
await Bun.write("dist/orca-wrapped.zip.sha256", `${digest}  orca-wrapped.zip\n`);
