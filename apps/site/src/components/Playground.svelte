<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import { parse, simulate, evaluate } from "liminal";
  import type { Frame } from "liminal";
  import Grid from "./Grid.svelte";
  import RotateCcw from "lucide-svelte/icons/rotate-ccw";
  import ChevronLeft from "lucide-svelte/icons/chevron-left";
  import ChevronRight from "lucide-svelte/icons/chevron-right";
  import ChevronsRight from "lucide-svelte/icons/chevrons-right";
  import ChevronDown from "lucide-svelte/icons/chevron-down";
  import Play from "lucide-svelte/icons/play";
  import Pause from "lucide-svelte/icons/pause";

  export let initialSource = "";
  export let initialName = "";
  export let examples: { name: string; blurb?: string; source: string }[] = [];

  const MIN_LINES = 20;
  const LINE_HEIGHT = 19.5;
  const VPAD = 28;
  const MIN_TEXTAREA_HEIGHT = MIN_LINES * LINE_HEIGHT + VPAD;

  let textareaEl: HTMLTextAreaElement | null = null;
  let source = initialSource;
  let currentName = initialName;
  let menuOpen = false;
  let frames: Frame[] = [];
  let frameIndex = 0;
  let playing = false;
  let speed = 6;
  let timer: ReturnType<typeof setInterval> | null = null;

  $: program = parse(source);
  $: rows = Math.max(program.rows, 1);
  $: cols = Math.max(program.cols, 1);

  function computeFrames(): Frame[] {
    return [...simulate(program)];
  }

  function reset() {
    stop();
    frames = [];
    frameIndex = 0;
  }

  function stepForward() {
    if (frames.length === 0) frames = computeFrames();
    if (frameIndex < frames.length - 1) frameIndex++;
    else stop();
  }

  function stepBack() {
    if (frameIndex > 0) frameIndex--;
  }

  function play() {
    if (frames.length === 0) frames = computeFrames();
    if (frameIndex >= frames.length - 1) frameIndex = 0;
    playing = true;
    const interval = Math.max(40, 700 - speed * 70);
    timer = setInterval(() => {
      if (frameIndex < frames.length - 1) frameIndex++;
      else stop();
    }, interval);
  }

  function stop() {
    playing = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function toFinal() {
    if (frames.length === 0) frames = computeFrames();
    stop();
    frameIndex = frames.length - 1;
  }

  function loadExample(e: { name: string; source: string }) {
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

  function toggleMenu() {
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

  onMount(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const wanted = params.get("example");
      if (wanted) {
        const found = examples.find((e) => e.name === wanted);
        if (found) loadExample(found);
      }
    } catch {}
    void resizeTextarea();
    document.addEventListener("click", handleDocClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("click", handleDocClick);
      document.removeEventListener("keydown", handleEsc);
    };
  });

  $: if (source) {
    stop();
    frames = [];
    frameIndex = 0;
  }

  $: currentFrame = frames[frameIndex] ?? null;
  $: parseErrors = program.errors;
  $: settled = frames.length > 0 && frameIndex === frames.length - 1;
  $: evalResult = settled && currentFrame
    ? evaluate(currentFrame.grid)
    : { stdout: [], errors: [] };

  onDestroy(stop);

  function reactiveSpeed(_s: number) {
    if (playing) {
      stop();
      play();
    }
  }
  $: reactiveSpeed(speed);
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
            on:click={prevExample}
            disabled={examples.length < 2}
            title="previous example"
            aria-label="previous example"
            style="anchor-name: --ex-prev"
          >
            <ChevronLeft size={13} />
            <span class="tip" data-for="--ex-prev">previous example</span>
          </button>
        <div class="ex-dropdown">
          <button
            class="ex-trigger"
            type="button"
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            on:click|stopPropagation={toggleMenu}
          >
            <span class="ex-trigger-label">examples</span>
            <span class="ex-trigger-name">{currentName || "—"}</span>
            <ChevronDown size={13} />
          </button>
          {#if menuOpen}
            <div class="ex-panel" role="listbox">
              {#each examples as e}
                <button
                  class="ex-card"
                  class:active={e.name === currentName}
                  type="button"
                  on:click={() => loadExample(e)}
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
            on:click={nextExample}
            disabled={examples.length < 2}
            title="next example"
            aria-label="next example"
            style="anchor-name: --ex-next"
          >
            <ChevronRight size={13} />
            <span class="tip" data-for="--ex-next">next example</span>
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
          {#each parseErrors as err}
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
            tick {currentFrame?.tick ?? 0} / {frames[frames.length - 1].tick}{#if currentFrame && currentFrame.phase >= 0} · phase {currentFrame.phase + 1}{/if}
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
    <button on:click={() => reset()} title="reset">
      <RotateCcw size={14} />
      <span>reset</span>
    </button>
    <button on:click={stepBack} disabled={frameIndex === 0} title="step back">
      <ChevronLeft size={14} />
      <span>back</span>
    </button>
    {#if playing}
      <button class="btn-accent" on:click={stop} title="pause">
        <Pause size={14} />
        <span>pause</span>
      </button>
    {:else}
      <button class="btn-accent" on:click={play} title="play">
        <Play size={14} />
        <span>play</span>
      </button>
    {/if}
    <button on:click={stepForward} disabled={frames.length > 0 && frameIndex >= frames.length - 1} title="step forward">
      <span>step</span>
      <ChevronRight size={14} />
    </button>
    <button on:click={toFinal} title="settle">
      <span>settle</span>
      <ChevronsRight size={14} />
    </button>
    <div class="speed">
      <span class="label">speed</span>
      <input type="range" min="1" max="9" bind:value={speed} />
    </div>
  </div>

  <div class="output">
    <div class="label" style="margin-bottom: 8px;">output</div>
    {#if evalResult.stdout.length === 0 && evalResult.errors.length === 0}
      <div class="output-empty">— (settle the program to see output)</div>
    {:else}
      <pre class="stdout">{evalResult.stdout.join("\n")}</pre>
      {#if evalResult.errors.length > 0}
        <div class="errors">
          {#each evalResult.errors as err}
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
    position: relative;
  }
  .ex-step:hover:not(:disabled) {
    color: var(--accent);
    border-color: var(--accent);
  }
  .ex-step:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }

  /* Tooltip — descendant span shown on hover/focus. The native `title`
     attribute stays as a fallback for browsers that ignore the custom
     tooltip (or for assistive tech / long-press on touch). */
  .tip {
    position: absolute;
    bottom: calc(100% + 8px);
    left: 50%;
    background: var(--ink);
    color: var(--bg);
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.04em;
    padding: 4px 8px;
    white-space: nowrap;
    pointer-events: none;
    opacity: 0;
    transform: translateX(-50%) translateY(3px);
    transition: opacity var(--t-fast), transform var(--t-fast);
    z-index: 30;
    border-radius: 2px;
  }
  .tip::after {
    content: "";
    position: absolute;
    top: 100%;
    left: 50%;
    margin-left: -4px;
    border: 4px solid transparent;
    border-top-color: var(--ink);
  }
  .ex-step:hover:not(:disabled) .tip,
  .ex-step:focus-visible:not(:disabled) .tip {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
  .ex-step:disabled .tip {
    display: none;
  }

  /* Modern progressive enhancement: when the browser supports CSS
     Anchor Positioning, pin each tooltip to its button via anchor().
     The anchor-name is set inline on each button (--ex-prev / --ex-next)
     and matched here by data-for so the tooltip could be lifted out of
     the button later without changing visual placement. The classic
     position:absolute fallback above remains correct everywhere else. */
  @supports (anchor-name: --x) {
    .tip[data-for="--ex-prev"] {
      position-anchor: --ex-prev;
    }
    .tip[data-for="--ex-next"] {
      position-anchor: --ex-next;
    }
    .tip {
      bottom: calc(anchor(top) + 8px);
      left: anchor(center);
    }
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
    border-color: var(--ink);
    color: var(--ink);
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
    letter-spacing: 0.04em;
    background-color: var(--bg-alt);
    background-image:
      linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
    background-size: calc(1ch + 0.04em) 19.5px;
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
