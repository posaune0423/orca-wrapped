import { encode, type Format, GifSizeError, supportsVideo } from "./encode";
import { duration, screen } from "./film";
import { recap } from "./recap";
import { caption, intent } from "./share";
import type { Report, Year } from "./stats";

export function studio(
  root: HTMLElement,
  y: Year,
  report: Report,
  demo: boolean,
  logo: HTMLImageElement,
) {
  const byId = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
    root.querySelector(`#${id}`) as T;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let film = recap(y, report, demo);
  const choices = recap(y, report, demo, { insights: true, git: true });
  const captionText = caption(film.card);
  const option = (key: string, name: string, detail: string) =>
    `<label><input type="checkbox" id="${key}"><span><b>${name}</b> ${detail}</span></label>`;
  root.innerHTML = `<div class="preview"><canvas width="1080" height="1350" role="img" aria-label="Recap preview"></canvas>
 <div class="transport"><button id="preview"></button><input id="seek" aria-label="Preview time" type="range" min="0" max="${duration}" step="0.01"><span id="time"></span></div></div>
 <div class="controls"><h1>Your year in ${duration} seconds</h1><p class="about">Shares your total, active days and longest streak. Add findings only if you want to.</p>
 <div class="formats" role="group" aria-label="File format">
 <button id="mp4" disabled>MP4</button><button id="gif">GIF</button><button id="png">PNG</button></div>
 <div class="extras">${option("calendar", "Dated activity", "Every day, busiest week and weekdays")}
 ${choices.findings.length || choices.models || choices.otherModels || choices.mix ? option("insights", film.card.history ? "Agents" : "Models and requests", film.card.history ? "When you changed agent" : "Changes over the year, public names only") : ""}
 ${choices.prs !== undefined || choices.commits !== undefined ? option("git", "Commits and pull requests", "Totals only") : ""}</div>
 <div class="actions"><button id="create"></button><button id="download" hidden></button><button id="send" hidden>Share file</button><button id="cancel" hidden>Cancel</button></div>
 <p class="help" role="status"></p>
 <textarea readonly rows="3" aria-label="Caption">${captionText}</textarea>
 <div class="actions"><button id="copy">Copy caption</button><button id="compose">Draft on X</button></div>
 <p class="help">Save the file, then attach it to your draft. X receives only the caption when you open it.</p></div>`;
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  const controls = root.querySelector(".controls") as HTMLElement;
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
  let draw = screen(canvas, film, logo);
  function paint() {
    draw(seconds);
    seek.value = String(seconds);
    time.textContent = `${Math.floor(seconds)} of ${duration} s`;
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = "Play";
    play.ariaLabel = "Play preview";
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
    play.textContent = "Pause";
    play.ariaLabel = "Pause preview";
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
    draw = screen(canvas, film, logo);
    seconds = duration;
    paint();
    const name = format.toUpperCase();
    create.textContent = `Create ${name}`;
    save.textContent = `Save ${name}`;
    status.textContent = png
      ? "1080 × 1350"
      : `${format === "mp4" ? "864 × 1080" : "480 × 600"} · ${duration} s · Silent`;
    if (png) void renderFile();
    else if (!motion.matches) run();
  }
  async function renderFile() {
    stop();
    const controller = new AbortController();
    job = controller;
    const update = (n: number) => {
      status.textContent = `Rendering locally… ${n}%`;
    };
    create.textContent = "Creating…";
    create.disabled = true;
    cancel.hidden = false;
    update(0);
    try {
      const blob = await encode(film, logo, format, controller.signal, update);
      const bytes = window.orca ? await blob.arrayBuffer() : undefined;
      if (controller.signal.aborted) return;
      desktopData = bytes;
      file = new File([blob], `orca-wrapped-${film.card.year}.${format}`, { type: blob.type });
      create.hidden = true;
      save.hidden = false;
      cancel.hidden = true;
      status.textContent = `Ready · ${(blob.size / 1e6).toFixed(2)} MB`;
      if (typeof navigator.share === "function" && navigator.canShare?.({ files: [file] }))
        send.hidden = false;
    } catch (error) {
      if (controller.signal.aborted) return;
      stop();
      if (error instanceof GifSizeError) {
        create.disabled = true;
        create.textContent = "GIF over 5 MB";
        status.textContent = "Choose MP4 or PNG, or remove optional details.";
        return;
      }
      create.textContent = "Retry";
      status.textContent = "Export failed. Retry or choose another format.";
    }
  }
  create.onclick = renderFile;
  cancel.onclick = () => {
    stop();
    create.textContent = "Retry";
    status.textContent = "Canceled.";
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
          status.textContent = result.status === "saved" ? "Saved." : "Save canceled.";
      } else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(current);
        link.download = current.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
    } catch {
      if (current === file) status.textContent = "Save failed. Retry on Orca Desktop.";
    }
  };
  send.onclick = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text: captionText });
    } catch {
      status.textContent = "Share closed. You can save and attach manually.";
    }
  };
  byId("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      status.textContent = "Copied.";
    } catch {
      controls.querySelector("textarea")?.select();
      status.textContent = "Copy the selected text manually.";
    }
  };
  byId("compose").onclick = async () => {
    const url = intent(film.card);
    try {
      if (window.orca) {
        if (!(await window.orca.shell?.openExternal(url))?.opened) throw Error();
        status.textContent = "Draft opened. Attach the saved file.";
      } else window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      status.textContent = "Could not open X. Copy the caption instead.";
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
    if (!supported) byId("mp4").title = "H.264 unavailable here";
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
