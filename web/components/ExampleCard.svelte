<script lang="ts">
  import { run } from "liminal";

  let {
    title,
    blurb,
    source,
  }: {
    title: string;
    blurb: string;
    source: string;
  } = $props();

  const result = $derived(run(source));
  const settledText = $derived(
    result.finalGrid.map((r) => r.join("").replace(/\s+$/, "")).join("\n"),
  );
</script>

<article class="example">
  <header>
    <div class="title">{title}</div>
    <a class="open-link" href={`/play?example=${encodeURIComponent(title)}`}>▸ open in playground</a>
  </header>
  <p class="blurb">{blurb}</p>
  <div class="cols">
    <div>
      <div class="label">source</div>
      <pre class="code">{source}</pre>
    </div>
    <div>
      <div class="label">settled</div>
      <pre class="code settled">{settledText}</pre>
    </div>
  </div>
  {#if result.output.stdout.length > 0}
    <div class="out">
      <span class="label">stdout</span>
      <code>{result.output.stdout.join("\n")}</code>
    </div>
  {/if}
  {#if result.output.errors.length > 0}
    <div class="errs">
      <span class="label">notes</span>
      {#each result.output.errors as err, i (i)}
        <div>{err.message}</div>
      {/each}
    </div>
  {/if}
</article>

<style>
  .example {
    border-top: 1px solid var(--rule);
    padding-top: 24px;
    transition: border-color var(--t-fast);
  }
  .example:hover {
    border-top-color: var(--accent-strong);
  }
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 6px;
  }
  .title {
    font-family: var(--sans);
    font-weight: 600;
    font-size: 18px;
    letter-spacing: -0.01em;
  }
  .open-link {
    font-family: var(--mono);
    font-size: 11px;
    color: var(--ink-3);
    border-bottom: none;
  }
  .open-link:hover {
    color: var(--accent);
    background: transparent;
  }
  .blurb {
    margin: 0 0 14px;
    color: var(--ink-2);
    font-size: 14px;
    max-width: 620px;
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  @media (max-width: 700px) {
    .cols { grid-template-columns: 1fr; }
  }
  .label {
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    color: var(--ink-3);
    text-transform: uppercase;
    margin-bottom: 6px;
    display: block;
  }
  .code {
    font-family: var(--mono);
    font-size: 12px;
    line-height: 18px;
    letter-spacing: 0;
    margin: 0;
    background-color: var(--bg-alt);
    background-image:
      linear-gradient(to right, var(--grid-line) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px);
    background-size: 1ch 18px;
    background-position: 12px 10px;
    border: 1px solid var(--rule);
    padding: 10px 12px;
    white-space: pre;
    overflow-x: auto;
    color: var(--ink);
  }
  .settled {
    color: var(--accent);
  }
  .out {
    margin-top: 12px;
    padding: 8px 12px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    font-family: var(--mono);
    font-size: 12px;
    display: flex;
    gap: 10px;
    align-items: baseline;
  }
  .out code {
    color: var(--accent);
  }
  .errs {
    margin-top: 10px;
    color: var(--ink-3);
    font-size: 12px;
    font-family: var(--mono);
  }
</style>
