<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { parse, simulate, evaluate } from "liminal";
  import type { Frame } from "liminal";
  import Grid from "./Grid.svelte";

  export let source: string;

  let frames: Frame[] = [];
  let index = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  $: program = parse(source);
  $: rows = Math.max(program.rows, 1);
  $: cols = Math.max(program.cols, 1);

  function loop() {
    frames = [...simulate(program)];
    index = 0;
    if (timer) clearInterval(timer);
    timer = setInterval(() => {
      if (index < frames.length - 1) {
        index++;
      } else {
        if (timer) clearInterval(timer);
        timer = setTimeout(() => loop(), 1500) as unknown as ReturnType<typeof setInterval>;
      }
    }, 240);
  }

  onMount(() => {
    loop();
  });

  onDestroy(() => {
    if (timer) {
      clearInterval(timer);
      clearTimeout(timer);
    }
  });

  $: frame = frames[index] ?? null;
  $: finalFrame = frames[frames.length - 1] ?? null;
  $: result = finalFrame ? evaluate(finalFrame.grid) : { stdout: [], errors: [] };
</script>

<div class="mini">
  <div class="row">
    <div class="src">
      <div class="label">▌ source</div>
      <pre class="code">{source}</pre>
    </div>
    <div class="anim">
      <div class="label">▌ falling</div>
      <Grid {frame} {rows} {cols} />
    </div>
  </div>
  {#if result.stdout.length > 0}
    <div class="out">
      <span class="label-inline">stdout → </span>
      <code>{result.stdout.join(" / ")}</code>
    </div>
  {/if}
</div>

<style>
  .mini {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  @media (max-width: 700px) {
    .row {
      grid-template-columns: 1fr;
    }
  }
  .label {
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--ink-mute);
    margin-bottom: 6px;
  }
  .label-inline {
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--ink-mute);
  }
  .code {
    font-family: var(--mono);
    font-size: 13px;
    line-height: 1.45;
    margin: 0;
    background: var(--paper-deep);
    border: 1px solid var(--rule);
    padding: 10px 12px;
    white-space: pre;
    overflow-x: auto;
  }
  .src,
  .anim {
    display: flex;
    flex-direction: column;
  }
  .out {
    font-family: var(--mono);
    font-size: 13px;
    padding: 8px 12px;
    background: var(--paper-deep);
    border: 1px solid var(--rule);
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .out code {
    color: var(--accent);
  }
</style>
