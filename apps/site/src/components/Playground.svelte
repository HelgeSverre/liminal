<script lang="ts">
  import { onDestroy } from "svelte";
  import { parse, simulate, evaluate } from "liminal";
  import type { Frame } from "liminal";
  import Grid from "./Grid.svelte";

  export let initialSource = "";
  export let examples: { name: string; source: string }[] = [];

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
  }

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
  <div class="toolbar">
    <div class="examples">
      <span class="label-inline">Examples:</span>
      {#each examples as e}
        <button class="ex-btn" on:click={() => loadExample(e.source)}>{e.name}</button>
      {/each}
    </div>
  </div>

  <div class="cols">
    <div class="col">
      <div class="label">▌ source.lim</div>
      <textarea
        bind:value={source}
        spellcheck="false"
        rows="14"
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
        <span class="label" style="margin: 0;">▌ grid</span>
        <span class="meta">
          {#if frames.length > 0}
            tick {currentFrame?.tick ?? 0} / {frames[frames.length - 1].tick}
            {#if currentFrame && currentFrame.phase >= 0}· phase {currentFrame.phase + 1}{/if}
          {:else}
            (not started)
          {/if}
        </span>
      </div>
      <Grid frame={currentFrame} {rows} {cols} />
    </div>
  </div>

  <div class="controls">
    <button on:click={() => reset(false)}>↺ reset</button>
    <button on:click={stepBack} disabled={frameIndex === 0}>‹ step</button>
    {#if playing}
      <button on:click={stop} style="border-color: var(--accent); color: var(--accent);">⏸ pause</button>
    {:else}
      <button on:click={play} style="border-color: var(--accent); color: var(--accent);">▸ play</button>
    {/if}
    <button on:click={stepForward} disabled={frames.length > 0 && frameIndex >= frames.length - 1}>step ›</button>
    <button on:click={toFinal}>▸▸ settle</button>
    <div class="speed">
      <span class="label-inline">speed</span>
      <input type="range" min="1" max="9" bind:value={speed} />
    </div>
  </div>

  <div class="output">
    <div class="label">▌ output</div>
    {#if evalResult.stdout.length === 0 && evalResult.errors.length === 0}
      <div class="output-empty">(no output yet — settle the program)</div>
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
    gap: 14px;
  }
  .toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .examples {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .ex-btn {
    padding: 4px 8px;
    font-size: 10px;
  }
  .label-inline {
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--ink-mute);
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  @media (max-width: 800px) {
    .cols {
      grid-template-columns: 1fr;
    }
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .label {
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--ink-mute);
  }
  .label-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .meta {
    font-size: 10px;
    color: var(--ink-mute);
    letter-spacing: 0.1em;
  }
  textarea {
    font-family: var(--mono);
    font-size: 13px;
    line-height: 1.45;
    background: var(--paper-deep);
    border: 1px solid var(--rule);
    color: var(--ink);
    padding: 10px 12px;
    width: 100%;
    resize: vertical;
    outline: none;
    min-height: 220px;
    white-space: pre;
  }
  textarea:disabled {
    opacity: 0.7;
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding: 8px 12px;
    border: 1px solid var(--rule);
    background: var(--paper-deep);
  }
  .speed {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
  }
  .speed input {
    width: 110px;
    accent-color: var(--accent);
  }
  .output {
    background: var(--paper-deep);
    border: 1px solid var(--rule);
    padding: 12px 14px;
  }
  .output-empty {
    color: var(--ink-mute);
    font-style: italic;
  }
  .stdout {
    font-family: var(--mono);
    font-size: 13px;
    margin: 0;
    white-space: pre-wrap;
  }
  .errors {
    margin-top: 8px;
    color: var(--accent);
    font-size: 12px;
  }
</style>
