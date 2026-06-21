<script lang="ts">
  import { onDestroy, onMount, tick, untrack } from "svelte";
  import { parse, simulate, evaluate, renderGif } from "liminal";
  import type { Frame } from "liminal";
  import Grid from "./Grid.svelte";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChevronsRight from "@lucide/svelte/icons/chevrons-right";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Play from "@lucide/svelte/icons/play";
  import Pause from "@lucide/svelte/icons/pause";
  import Download from "@lucide/svelte/icons/download";
  import Share2 from "@lucide/svelte/icons/share-2";
  import Check from "@lucide/svelte/icons/check";

  type Example = { name: string; blurb?: string; source: string };

  let {
    initialSource = "",
    initialName = "",
    examples = [] as Example[],
  }: {
    initialSource?: string;
    initialName?: string;
    examples?: Example[];
  } = $props();

  const MIN_LINES = 20;
  const LINE_HEIGHT = 19.5;
  const VPAD = 28;
  const MIN_TEXTAREA_HEIGHT = MIN_LINES * LINE_HEIGHT + VPAD;

  let textareaEl: HTMLTextAreaElement | null = $state(null);
  let source = $state(untrack(() => initialSource));
  let currentName = $state(untrack(() => initialName));
  let menuOpen = $state(false);
  let frames: Frame[] = $state([]);
  let frameIndex = $state(0);
  let playing = $state(false);
  let speed = $state(5);
  let raf: number | null = null;
  let copied = $state(false);
  let rendering = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  const program = $derived(parse(source));
  const rows = $derived(Math.max(program.rows, 1));
  const cols = $derived(Math.max(program.cols, 1));

  // ms-per-frame as a function of the speed slider (1 = slow, 9 = fast).
  function frameDelay(s: number): number {
    return Math.max(45, 620 - s * 64);
  }

  function computeFrames(): Frame[] {
    try {
      return [...simulate(program)];
    } catch {
      return [];
    }
  }

  function ensureFrames(): boolean {
    if (frames.length === 0) frames = computeFrames();
    return frames.length > 0;
  }

  function reset() {
    stop();
    frames = [];
    frameIndex = 0;
  }

  function stepForward() {
    stop();
    if (!ensureFrames()) return;
    if (frameIndex < frames.length - 1) frameIndex++;
  }

  function stepBack() {
    stop();
    if (frameIndex > 0) frameIndex--;
  }

  function play() {
    if (playing) return;
    if (!ensureFrames()) return;
    if (frameIndex >= frames.length - 1) frameIndex = 0;
    playing = true;

    let last: number | null = null;
    let acc = 0;
    const step = (now: number) => {
      if (!playing) return;
      if (last === null) last = now;
      // clamp dt so a backgrounded tab doesn't fast-forward on return
      const dt = Math.min(now - last, 250);
      last = now;
      acc += dt;
      const delay = frameDelay(speed);
      while (acc >= delay) {
        acc -= delay;
        if (frameIndex < frames.length - 1) {
          frameIndex++;
        } else {
          stop();
          return;
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function stop() {
    playing = false;
    if (raf !== null) {
      cancelAnimationFrame(raf);
      raf = null;
    }
  }

  function togglePlay() {
    if (playing) stop();
    else play();
  }

  function toFinal() {
    stop();
    if (!ensureFrames()) return;
    frameIndex = frames.length - 1;
  }

  function loadExample(e: Example) {
    stop();
    source = e.source;
    currentName = e.name;
    menuOpen = false;
    frames = [];
    frameIndex = 0;
    void resizeTextarea();
    syncUrl(e.name);
  }

  function syncUrl(name: string) {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("example", name);
      window.history.replaceState({}, "", url);
    } catch {}
  }

  function prevExample() {
    if (examples.length < 2) return;
    const i = examples.findIndex((e) => e.name === currentName);
    const idx = i < 0 ? 0 : (i - 1 + examples.length) % examples.length;
    loadExample(examples[idx]!);
  }

  function nextExample() {
    if (examples.length < 2) return;
    const i = examples.findIndex((e) => e.name === currentName);
    const idx = i < 0 ? 0 : (i + 1) % examples.length;
    loadExample(examples[idx]!);
  }

  // unicode-safe base64 encode/decode (survives § and friends)
  function encodeSource(text: string): string {
    return encodeURIComponent(btoa(unescape(encodeURIComponent(text))));
  }

  function decodeSource(encoded: string): string {
    return decodeURIComponent(escape(atob(decodeURIComponent(encoded))));
  }

  async function downloadGif() {
    if (playing || rendering) return;
    if (typeof window === "undefined" || typeof document === "undefined") return;
    rendering = true;
    try {
      // yield so the disabled state paints before the (synchronous) render blocks
      await tick();
      const allFrames = computeFrames();
      if (allFrames.length === 0) return;
      const bytes = renderGif(allFrames, { scale: 10, msPerFrame: 80 });
      const blob = new Blob([new Uint8Array(bytes)], { type: "image/gif" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (currentName || "liminal") + ".gif";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // surface nothing fatal — never crash the playground on a bad render
    } finally {
      rendering = false;
    }
  }

  async function shareProgram() {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("example");
      url.hash = "p=" + encodeSource(source);
      const full = url.toString();
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(full);
      } else {
        // fallback: at least reflect it in the address bar
        window.history.replaceState({}, "", full);
      }
      copied = true;
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => (copied = false), 1600);
    } catch {
      // clipboard can reject (permissions / insecure context); fail quietly
    }
  }

  function toggleMenu(event: MouseEvent) {
    event.stopPropagation();
    menuOpen = !menuOpen;
  }

  function handleDocClick(event: MouseEvent) {
    if (!menuOpen) return;
    const target = event.target as HTMLElement;
    if (!target.closest(".ex-dropdown")) menuOpen = false;
  }

  function handleEsc(event: KeyboardEvent) {
    if (event.key === "Escape" && menuOpen) menuOpen = false;
  }

  async function resizeTextarea() {
    await tick();
    if (!textareaEl) return;
    textareaEl.style.height = "auto";
    const desired = Math.max(textareaEl.scrollHeight, MIN_TEXTAREA_HEIGHT);
    textareaEl.style.height = desired + "px";
  }

  function readSharedFromHash(): string | null {
    if (typeof window === "undefined") return null;
    try {
      const hash = window.location.hash.replace(/^#/, "");
      if (!hash) return null;
      const params = new URLSearchParams(hash);
      const encoded = params.get("p");
      if (!encoded) return null;
      const decoded = decodeSource(encoded);
      return decoded.length > 0 ? decoded : null;
    } catch {
      return null;
    }
  }

  // Load a shared program from the hash into the editor. Returns true if one
  // was found and applied. Used on mount and on every 'hashchange'.
  function applySharedFromHash(): boolean {
    const shared = readSharedFromHash();
    if (shared == null) return false;
    if (shared === source) return true; // already showing it; don't reset state
    stop();
    source = shared;
    currentName = "shared";
    frames = [];
    frameIndex = 0;
    void resizeTextarea();
    return true;
  }

  function handleHashChange() {
    try {
      applySharedFromHash();
    } catch {}
  }

  onMount(() => {
    try {
      // 1) a shared program in the URL hash wins over everything
      if (!applySharedFromHash()) {
        // 2) otherwise honor ?example=name
        const params = new URLSearchParams(window.location.search);
        const wanted = params.get("example");
        if (wanted) {
          const found = examples.find((e) => e.name === wanted);
          if (found) loadExample(found);
        }
      }
    } catch {}
    void resizeTextarea();
    document.addEventListener("click", handleDocClick);
    document.addEventListener("keydown", handleEsc);
    window.addEventListener("hashchange", handleHashChange);
    return () => {
      document.removeEventListener("click", handleDocClick);
      document.removeEventListener("keydown", handleEsc);
      window.removeEventListener("hashchange", handleHashChange);
    };
  });

  $effect(() => {
    source;
    untrack(() => {
      stop();
      frames = [];
      frameIndex = 0;
    });
  });

  const currentFrame = $derived(frames[frameIndex] ?? null);
  const parseErrors = $derived(program.errors);
  const settled = $derived(frames.length > 0 && frameIndex === frames.length - 1);
  const evalResult = $derived(
    settled && currentFrame
      ? evaluate(currentFrame.grid)
      : { stdout: [] as string[], errors: [] as { row?: number; message: string }[] },
  );

  onDestroy(() => {
    stop();
    if (copyTimer) clearTimeout(copyTimer);
  });
</script>

<div class="playground">
  <div class="cols">
    <div class="col">
      <div class="src-head">
        <span class="label">source.lim</span>
        <div class="ex-nav">
          <button
            class="ex-step"
            type="button"
            onclick={prevExample}
            disabled={examples.length < 2}
            title="previous example"
            aria-label="previous example"
          >
            <ChevronLeft size={13} />
          </button>
        <div class="ex-dropdown">
          <button
            class="ex-trigger"
            type="button"
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            onclick={toggleMenu}
          >
            <span class="ex-trigger-label">examples</span>
            <span class="ex-trigger-name">{currentName || "—"}</span>
            <ChevronDown size={13} />
          </button>
          {#if menuOpen}
            <div class="ex-panel" role="listbox">
              {#each examples as e (e.name)}
                <button
                  class="ex-card"
                  class:active={e.name === currentName}
                  type="button"
                  onclick={() => loadExample(e)}
                >
                  <div class="ex-card-head">
                    <span class="ex-card-name">{e.name}</span>
                    {#if e.name === currentName}<span class="ex-card-now">current</span>{/if}
                  </div>
                  {#if e.blurb}<div class="ex-card-blurb">{e.blurb}</div>{/if}
                  <pre class="ex-card-src">{e.source}</pre>
                </button>
              {/each}
            </div>
          {/if}
        </div>
          <button
            class="ex-step"
            type="button"
            onclick={nextExample}
            disabled={examples.length < 2}
            title="next example"
            aria-label="next example"
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
      <textarea
        bind:value={source}
        bind:this={textareaEl}
        spellcheck="false"
        disabled={playing}
      ></textarea>
      {#if parseErrors.length > 0}
        <div class="errors">
          {#each parseErrors as err (err.row + ":" + err.message)}
            <div>row {err.row + 1}: {err.message}</div>
          {/each}
        </div>
      {/if}
    </div>

    <div class="col">
      <div class="label-row">
        <span class="label">grid</span>
        <span class="meta">
          {#if frames.length > 0}
            tick {currentFrame?.tick ?? 0} / {frames[frames.length - 1]!.tick}{#if currentFrame && currentFrame.phase >= 0} · phase {currentFrame.phase + 1}{/if}
          {:else}
            (not started)
          {/if}
        </span>
      </div>
      <div class="grid-host">
        <Grid frame={currentFrame} {rows} {cols} />
      </div>
    </div>
  </div>

  <div class="controls">
    <button onclick={() => reset()} title="reset">
      <RotateCcw size={14} />
      <span>reset</span>
    </button>
    <button onclick={stepBack} disabled={frameIndex === 0} title="step back">
      <ChevronLeft size={14} />
      <span>back</span>
    </button>
    <button class="btn-accent" onclick={togglePlay} title={playing ? "pause" : "play"}>
      {#if playing}
        <Pause size={14} />
        <span>pause</span>
      {:else}
        <Play size={14} />
        <span>play</span>
      {/if}
    </button>
    <button onclick={stepForward} disabled={frames.length > 0 && frameIndex >= frames.length - 1} title="step forward">
      <span>step</span>
      <ChevronRight size={14} />
    </button>
    <button onclick={toFinal} disabled={playing} title="settle">
      <span>settle</span>
      <ChevronsRight size={14} />
    </button>
    <button onclick={downloadGif} disabled={playing || rendering} title="download as animated GIF">
      <Download size={14} />
      <span>{rendering ? "rendering…" : "gif"}</span>
    </button>
    <button onclick={shareProgram} title="copy a shareable link to this program" class:btn-copied={copied}>
      {#if copied}
        <Check size={14} />
        <span>copied!</span>
      {:else}
        <Share2 size={14} />
        <span>share</span>
      {/if}
    </button>
    <div class="speed">
      <span class="label">speed</span>
      <input type="range" min="1" max="9" bind:value={speed} />
    </div>
  </div>

  <div class="scrubber">
    <span class="label">frame</span>
    <input
      type="range"
      min="0"
      max={Math.max(frames.length - 1, 0)}
      bind:value={frameIndex}
      disabled={frames.length === 0}
      oninput={stop}
      aria-label="scrub frames"
    />
    <span class="scrub-meta">
      {#if frames.length > 0}
        {frameIndex + 1} / {frames.length}
      {:else}
        — / —
      {/if}
    </span>
  </div>

  <div class="output">
    <div class="label" style="margin-bottom: 8px;">output</div>
    {#if evalResult.stdout.length === 0 && evalResult.errors.length === 0}
      <div class="output-empty">— (settle the program to see output)</div>
    {:else}
      <pre class="stdout">{evalResult.stdout.join("\n")}</pre>
      {#if evalResult.errors.length > 0}
        <div class="errors">
          {#each evalResult.errors as err, i (i)}
            <div>{err.row != null ? `row ${err.row + 1}: ` : ""}{err.message}</div>
          {/each}
        </div>
      {/if}
    {/if}
  </div>
</div>

<style>
  .playground {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .label {
    font-family: var(--mono);
    font-size: 11px;
    letter-spacing: 0.08em;
    color: var(--ink-3);
    text-transform: uppercase;
  }
  .src-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    gap: 14px;
  }
  .ex-nav {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .ex-step {
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    color: var(--ink-3);
    width: 26px;
    height: 26px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: color var(--t-fast), border-color var(--t-fast);
  }
  .ex-step:hover:not(:disabled) {
    color: var(--accent);
    border-color: var(--accent);
  }
  .ex-step:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }
  .ex-dropdown {
    position: relative;
  }
  .ex-trigger {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 5px 10px;
    font-family: var(--mono);
    font-size: 11px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    color: var(--ink-2);
    cursor: pointer;
  }
  .ex-trigger:hover {
    border-color: var(--accent);
  }
  .ex-trigger-label {
    color: var(--ink-3);
    letter-spacing: 0.04em;
  }
  .ex-trigger-name {
    color: var(--accent);
    font-weight: 500;
  }
  .ex-panel {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 20;
    width: min(640px, 95vw);
    max-height: 460px;
    overflow-y: auto;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    padding: 8px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    box-shadow: var(--shadow);
    animation: fade-in-up 140ms ease-out;
  }
  .ex-card {
    text-align: left;
    background: var(--bg);
    border: 1px solid var(--rule-soft);
    padding: 10px 12px;
    cursor: pointer;
    font-family: var(--sans);
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: border-color var(--t-fast), transform var(--t-fast), background-color var(--t-fast);
  }
  .ex-card:hover {
    border-color: var(--accent);
    color: var(--ink);
    transform: translateY(-1px);
  }
  .ex-card.active {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .ex-card-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .ex-card-name {
    font-family: var(--mono);
    font-size: 12px;
    font-weight: 500;
    color: var(--ink);
    letter-spacing: 0;
    text-transform: none;
  }
  .ex-card-now {
    font-family: var(--mono);
    font-size: 9px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .ex-card-blurb {
    font-size: 12px;
    line-height: 1.45;
    color: var(--ink-2);
  }
  .ex-card-src {
    font-family: var(--mono);
    font-size: 10.5px;
    line-height: 1.4;
    margin: 0;
    padding: 6px 8px;
    background: var(--bg-alt);
    border: 1px solid var(--rule-soft);
    color: var(--ink-3);
    white-space: pre;
    overflow: hidden;
    max-height: 70px;
  }
  @media (max-width: 640px) {
    .ex-panel { grid-template-columns: 1fr; }
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  @media (max-width: 800px) {
    .cols { grid-template-columns: 1fr; }
  }
  .col {
    display: flex;
    flex-direction: column;
  }
  .label-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 8px;
  }
  .meta {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--ink-3);
  }
  .grid-host {
    min-height: 418px;
    display: flex;
  }
  .grid-host :global(.grid-wrap) {
    flex: 1;
    min-height: 418px;
  }
  textarea {
    font-family: var(--mono);
    font-size: 13px;
    line-height: 19.5px;
    letter-spacing: 0;
    background-color: var(--bg-alt);
    background-image:
      linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
    background-size: 1ch 19.5px;
    background-position: 16px 14px;
    background-attachment: local;
    border: 1px solid var(--rule);
    color: var(--ink);
    padding: 14px 16px;
    width: 100%;
    resize: vertical;
    outline: none;
    min-height: 418px;
    white-space: pre;
    tab-size: 4;
  }
  textarea:focus {
    border-color: var(--ink);
  }
  textarea:disabled {
    opacity: 0.7;
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding: 10px 12px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
  }
  .controls button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
  }
  .controls button :global(svg) {
    display: block;
    flex-shrink: 0;
  }
  .speed {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-left: auto;
  }
  .speed input {
    width: 110px;
    accent-color: var(--accent);
  }
  .btn-copied {
    border-color: var(--accent) !important;
    color: var(--accent) !important;
  }
  .scrubber {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-top: none;
  }
  .scrubber input[type="range"] {
    flex: 1;
    accent-color: var(--accent);
  }
  .scrubber input[type="range"]:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .scrub-meta {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--ink-3);
    min-width: 64px;
    text-align: right;
  }
  .output {
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    padding: 12px 14px;
  }
  .output-empty {
    color: var(--ink-3);
    font-size: 13px;
  }
  .stdout {
    font-family: var(--mono);
    font-size: 13px;
    letter-spacing: 0.04em;
    margin: 0;
    white-space: pre-wrap;
    color: var(--ink);
  }
  .errors {
    margin-top: 8px;
    color: var(--accent);
    font-size: 12px;
    font-family: var(--mono);
  }
</style>
