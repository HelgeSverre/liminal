<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import { parse, simulate, evaluate } from "liminal";
  import type { Frame } from "liminal";
  import Grid from "./Grid.svelte";

  export let initialSource = "";
  export let examples: { name: string; source: string }[] = [];

  const MIN_LINES = 20;
  const LINE_HEIGHT = 19.5;
  const VPAD = 28;
  const MIN_TEXTAREA_HEIGHT = MIN_LINES * LINE_HEIGHT + VPAD;

  let textareaEl: HTMLTextAreaElement | null = null;
  let source = initialSource;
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

  function reset(autoRun = false) {
    stop();
    frames = computeFrames();
    frameIndex = 0;
    if (autoRun) play();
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

  function loadExample(src: string) {
    stop();
    source = src;
    frames = [];
    frameIndex = 0;
    void resizeTextarea();
  }

  async function resizeTextarea() {
    await tick();
    if (!textareaEl) return;
    textareaEl.style.height = "auto";
    const desired = Math.max(textareaEl.scrollHeight, MIN_TEXTAREA_HEIGHT);
    textareaEl.style.height = desired + "px";
  }

  onMount(() => {
    void resizeTextarea();
  });

  $: if (source) {
    stop();
    frames = [];
    frameIndex = 0;
  }

  $: currentFrame = frames[frameIndex] ?? null;
  $: finalFrame = frames[frames.length - 1] ?? null;
  $: parseErrors = program.errors;
  $: evalResult = finalFrame ? evaluate(finalFrame.grid) : { stdout: [], errors: [] };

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
  <div class="examples">
    <span class="label">examples</span>
    {#each examples as e}
      <button class="ex-btn" on:click={() => loadExample(e.source)}>{e.name}</button>
    {/each}
  </div>

  <div class="cols">
    <div class="col">
      <div class="label" style="margin-bottom: 8px;">source.lim</div>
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
    <button on:click={() => reset(false)}>↺ reset</button>
    <button on:click={stepBack} disabled={frameIndex === 0}>‹ step</button>
    {#if playing}
      <button class="btn-accent" on:click={stop}>⏸ pause</button>
    {:else}
      <button class="btn-accent" on:click={play}>▸ play</button>
    {/if}
    <button on:click={stepForward} disabled={frames.length > 0 && frameIndex >= frames.length - 1}>step ›</button>
    <button on:click={toFinal}>▸▸ settle</button>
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
  .examples {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .label {
    font-family: var(--mono);
    font-size: 11px;
    letter-spacing: 0.08em;
    color: var(--ink-3);
    text-transform: uppercase;
  }
  .ex-btn {
    padding: 4px 10px;
    font-size: 11px;
    font-family: var(--mono);
    text-transform: none;
    letter-spacing: 0;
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
