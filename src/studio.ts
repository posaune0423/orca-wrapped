import { GifSizeError, encode, supportsVideo, type Format } from "./encode";
import { draw, duration } from "./film";
import { words, type Language } from "./language";
import { recap } from "./recap";
import { caption, intent } from "./share";
import type { Report, Year } from "./stats";

export function studio(
  root: HTMLElement,
  y: Year,
  report: Report,
  demo: boolean,
  lang: Language,
  logo: HTMLImageElement,
) {
  const tr = words(lang);
  const byId = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
    root.querySelector(`#${id}`) as T;
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  const controls = root.querySelector(".controls") as HTMLElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let film = recap(y, report, demo);
  const choices = recap(y, report, demo, { insights: true, git: true });
  const captionText = caption(film.card, lang);
  function option(key: string, name: string) {
    return `<label><input type="checkbox" id="${key}">${name}</label>`;
  }
  controls.innerHTML = `
 <div class="formats" role="group" aria-label="${tr("File format", "形式")}">
 <button id="mp4" disabled>MP4</button><button id="gif">GIF</button><button id="png">PNG</button></div>
 <div class="extras">${option("calendar", tr("Daily counts", "日別の回数"))}
 ${choices.prs !== undefined || choices.commits !== undefined ? option("git", tr("Commits & PRs", "コミットとPR")) : ""}
 ${choices.models || choices.otherModels || choices.mix || choices.span ? option("insights", tr("Models, activity & chat span", "モデル・依頼の内訳・会話時間")) : ""}</div>
 <div class="actions"><button id="create"></button><button id="download" hidden></button><button id="send" hidden>${tr("Share file", "ファイルを共有")}</button><button id="cancel" hidden>${tr("Cancel", "中止")}</button></div>
 <p class="help" role="status"></p>
 <textarea readonly aria-label="${tr("Share text", "共有テキスト")}">${captionText}</textarea>
 <div class="actions"><button id="copy">${tr("Copy caption", "文章をコピー")}</button><button id="compose">${tr("Draft on X", "Xで下書き")} ↗</button></div>
 <p class="help">${tr("Save first, then attach the file to your draft. X receives only the caption when you open it.", "保存したファイルを下書きに添付します。Xを開くと文章だけが渡ります。")}</p>`;
  const status = controls.querySelector('[role="status"]') as HTMLElement;
  const create = byId("create"),
    cancel = byId("cancel"),
    save = byId("download"),
    send = byId("send");
  const play = byId("preview"),
    seek = byId<HTMLInputElement>("seek");
  const time = byId<HTMLElement>("time");
  let file: File | undefined;
  let desktopData: ArrayBuffer | undefined;
  let format: Format = "gif";
  let job: AbortController | undefined;
  let frame = 0,
    seconds = duration;
  let formatChosen = false;
  function paint() {
    draw(canvas, film, lang, logo, seconds);
    seek.value = String(seconds);
    time.textContent = `${String(Math.floor(seconds)).padStart(2, "0")} / 12s`;
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = "▶";
    play.ariaLabel = tr("Play preview", "プレビューを再生");
  }
  function run() {
    pause();
    const start = performance.now() - seconds * 1000;
    let last = -Infinity;
    const tick = (now: number) => {
      if (now - last >= 1000 / 30) {
        last = now;
        seconds = Math.max(0, (now - start) / 1000) % duration;
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    play.textContent = "Ⅱ";
    play.ariaLabel = tr("Pause preview", "プレビューを停止");
    frame = requestAnimationFrame(tick);
  }
  play.onclick = () => (frame ? pause() : run());
  seek.oninput = () => {
    pause();
    seconds = Number(seek.value);
    paint();
  };
  function stop() {
    job?.abort();
    job = undefined;
    cancel.hidden = true;
    create.hidden = false;
    create.disabled = false;
  }
  function reset() {
    stop();
    pause();
    file = undefined;
    desktopData = undefined;
    save.hidden = send.hidden = true;
    const png = format === "png";
    for (const key of ["mp4", "gif", "png"])
      byId(key).setAttribute("aria-pressed", String(format === key));
    (controls.querySelector(".extras") as HTMLElement).hidden = png;
    (root.querySelector(".transport") as HTMLElement).hidden = png;
    const checked = (key: string) => !png && byId<HTMLInputElement>(key)?.checked;
    film = recap(y, report, demo, {
      calendar: checked("calendar"),
      insights: checked("insights"),
      git: checked("git"),
    });
    seconds = duration;
    paint();
    const name = format.toUpperCase();
    create.textContent = tr(`Create ${name}`, `${name}を作成`);
    save.textContent = tr(`Save ${name} ↓`, `${name}を保存 ↓`);
    status.textContent = png
      ? "1080 × 1350"
      : `${format === "mp4" ? "864 × 1080" : "480 × 600"} · ${tr("12s · Silent", "12秒 · 無音")}`;
    if (png) void renderFile();
    else if (!motion.matches) run();
  }
  async function renderFile() {
    stop();
    const controller = new AbortController();
    job = controller;
    const update = (n: number) => {
      status.textContent = tr(`Rendering locally… ${n}%`, `端末内で作成中… ${n}%`);
    };
    create.textContent = tr("Creating…", "作成中…");
    create.disabled = true;
    cancel.hidden = false;
    update(0);
    try {
      const blob = await encode(film, lang, logo, format, controller.signal, update);
      const bytes = window.orca ? await blob.arrayBuffer() : undefined;
      if (controller.signal.aborted) return;
      desktopData = bytes;
      file = new File([blob], `orca-wrapped-${film.card.year}.${format}`, { type: blob.type });
      create.hidden = true;
      save.hidden = false;
      cancel.hidden = true;
      status.textContent = `${tr("Ready", "作成完了")} · ${(blob.size / 1e6).toFixed(2)} MB`;
      if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] }))
        send.hidden = false;
    } catch (error) {
      if (controller.signal.aborted) return;
      stop();
      if (error instanceof GifSizeError) {
        create.disabled = true;
        create.textContent = tr("GIF over 5 MB", "GIFが5MBを超えました");
        status.textContent = tr(
          "Choose MP4 or PNG, or remove optional details.",
          "MP4かPNGを選ぶか、追加項目を減らしてください。",
        );
        return;
      }
      create.textContent = tr("Retry", "再試行");
      status.textContent = tr(
        "Export failed. Retry or choose another format.",
        "作成できません。再試行するか、形式を変更してください。",
      );
    }
  }
  create.onclick = renderFile;
  cancel.onclick = () => {
    stop();
    create.textContent = tr("Retry", "再試行");
    status.textContent = tr("Canceled.", "中止しました。");
  };
  save.onclick = async () => {
    if (!file) return;
    const current = file;
    try {
      if (window.orca) {
        if (!desktopData) throw Error();
        const result = await window.orca.files?.saveAs({
          suggestedName: current.name,
          mimeType: current.type,
          data: desktopData.slice(0),
        });
        if (!result) throw Error();
        if (current === file)
          status.textContent =
            result.status === "saved"
              ? tr("Saved.", "保存しました。")
              : tr("Save canceled.", "保存をキャンセルしました。");
      } else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(current);
        link.download = current.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
    } catch {
      if (current === file)
        status.textContent = tr(
          "Save failed. Retry on Orca Desktop.",
          "保存できません。Orcaデスクトップ版で再試行してください。",
        );
    }
  };
  send.onclick = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: captionText });
    } catch {
      status.textContent = tr(
        "Share closed. You can save and attach manually.",
        "共有を閉じました。保存して手動で添付できます。",
      );
    }
  };
  byId("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      status.textContent = tr("Copied.", "コピーしました。");
    } catch {
      controls.querySelector("textarea")?.select();
      status.textContent = tr(
        "Copy the selected text manually.",
        "選択した文章を手動でコピーしてください。",
      );
    }
  };
  byId("compose").onclick = async () => {
    const url = intent(film.card, lang);
    try {
      if (window.orca) {
        if (!(await window.orca.shell?.openExternal(url))?.opened) throw Error();
        status.textContent = tr(
          "Draft opened. Attach the saved file.",
          "下書きを開きました。保存したファイルを添付してください。",
        );
      } else window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      status.textContent = tr(
        "Could not open X. Copy the caption instead.",
        "Xを開けません。文章をコピーしてください。",
      );
    }
  };
  for (const key of ["gif", "mp4", "png"] as const)
    byId(key).onclick = () => {
      formatChosen = true;
      format = key;
      reset();
    };
  controls.onchange = () => {
    formatChosen = true;
    reset();
  };
  reset();
  void supportsVideo().then((supported) => {
    if (!canvas.isConnected) return;
    byId("mp4").disabled = !supported;
    if (!supported) byId("mp4").title = tr("H.264 unavailable here", "H.264非対応");
    if (supported && !formatChosen && !job) {
      format = "mp4";
      reset();
    }
  });
  const reduce = () => {
    if (motion.matches) pause();
  };
  motion.addEventListener("change", reduce);
  return () => {
    stop();
    pause();
    motion.removeEventListener("change", reduce);
  };
}
