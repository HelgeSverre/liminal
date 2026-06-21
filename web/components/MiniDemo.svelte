<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { parse, simulate, evaluate } from "liminal";
  import type { Frame } from "liminal";
  import Grid from "./Grid.svelte";

  let { source }: { source: string } = $props();

  let frames: Frame[] = $state([]);
  let index = $state(0);
  let timer: ReturnType<typeof setInterval> | ReturnType<typeof setTimeout> | null = null;

  const program = $derived(parse(source));
  const rows = $derived(Math.max(program.rows, 1));
  const cols = $derived(Math.max(program.cols, 1));

  function loop() {
    frames = [...simulate(program)];
    index = 0;
    if (timer) {
      clearInterval(timer as ReturnType<typeof setInterval>);
      clearTimeout(timer as ReturnType<typeof setTimeout>);
    }
    timer = setInterval(() => {
      if (index < frames.length - 1) {
        index++;
      } else {
        if (timer) clearInterval(timer as ReturnType<typeof setInterval>);
        timer = setTimeout(() => loop(), 1600);
      }
    }, 260);
  }

  onMount(() => {
    loop();
  });

  onDestroy(() => {
    if (timer) {
      clearInterval(timer as ReturnType<typeof setInterval>);
      clearTimeout(timer as ReturnType<typeof setTimeout>);
    }
  });

  const frame = $derived(frames[index] ?? null);
  const finalFrame = $derived(frames[frames.length - 1] ?? null);
  const result = $derived(
    finalFrame
      ? evaluate(finalFrame.grid)
      : { stdout: [] as string[], errors: [] as { row?: number; message: string }[] },
  );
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
    line-height: 19.5px;
    letter-spacing: 0;
    margin: 0;
    background-color: var(--bg-alt);
    background-image:
      linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
    background-size: 1ch 19.5px;
    background-position: 14px 12px;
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
