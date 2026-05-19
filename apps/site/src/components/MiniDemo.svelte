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
        timer = setTimeout(() => loop(), 1600) as unknown as ReturnType<typeof setInterval>;
      }
    }, 260);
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
    <div class="col">
      <div class="label">source</div>
      <pre class="code">{source}</pre>
    </div>
    <div class="col">
      <div class="label">falling</div>
      <Grid {frame} {rows} {cols} />
    </div>
  </div>
  {#if result.stdout.length > 0}
    <div class="out">
      <span class="label">stdout</span>
      <code>{result.stdout.join(" / ")}</code>
    </div>
  {/if}
</div>

<style>
  .mini {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  @media (max-width: 700px) {
    .row { grid-template-columns: 1fr; }
  }
  .col { display: flex; flex-direction: column; }
  .label {
    font-family: var(--mono);
    font-size: 11px;
    letter-spacing: 0.08em;
    color: var(--ink-3);
    text-transform: uppercase;
    margin-bottom: 8px;
  }
  .code {
    font-family: var(--mono);
    font-size: 13px;
    line-height: 1.5;
    margin: 0;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    padding: 12px 14px;
    white-space: pre;
    overflow-x: auto;
    color: var(--ink);
  }
  .out {
    font-family: var(--mono);
    font-size: 13px;
    padding: 8px 12px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    display: flex;
    align-items: baseline;
    gap: 10px;
  }
  .out code {
    color: var(--accent);
  }
</style>
