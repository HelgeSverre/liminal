<script lang="ts">
  import { onDestroy } from "svelte";
  import { parse, simulate, evaluate } from "liminal";
  import type { Frame } from "liminal";
  import Grid from "./Grid.svelte";

  let { source }: { source: string } = $props();

  let frames: Frame[] = $state([]);
  let index = $state(0);
  let raf: number | null = null;

  const program = $derived(parse(source));
  const rows = $derived(Math.max(program.rows, 1));
  const cols = $derived(Math.max(program.cols, 1));

  const STEP_MS = 240; // per-frame cadence while falling
  const HOLD_MS = 1600; // pause on the settled grid before looping

  function stop() {
    if (raf !== null) {
      cancelAnimationFrame(raf);
      raf = null;
    }
  }

  // Re-seed the loop whenever the source prop changes (and once on mount).
  // Effects only run in the browser, so requestAnimationFrame is safe here.
  //
  // IMPORTANT: this effect must never READ the `frames`/`index` state it writes
  // — doing so makes the effect depend on its own writes and re-run forever
  // (Svelte `effect_update_depth_exceeded`, which froze the page). It computes
  // the frames into a local `seq`, assigns state once, and the rAF loop closes
  // over `seq` (a plain array) for its length checks.
  $effect(() => {
    void source; // dependency: re-seed when the source prop changes
    stop();

    let seq: Frame[];
    try {
      seq = [...simulate(program)];
    } catch {
      seq = [];
    }
    frames = seq;
    index = 0;
    if (seq.length <= 1) return stop; // nothing to animate; show the single frame

    let last: number | null = null;
    let acc = 0;
    let holding = false;
    let i = 0;
    const step = (now: number) => {
      if (last === null) last = now;
      const dt = Math.min(now - last, 250);
      last = now;
      acc += dt;
      const delay = holding ? HOLD_MS : STEP_MS;
      if (acc >= delay) {
        acc = 0;
        if (holding) {
          holding = false;
          i = 0;
        } else if (i < seq.length - 1) {
          i++;
          if (i === seq.length - 1) holding = true;
        }
        index = i;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return stop;
  });

  onDestroy(() => {
    stop();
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
