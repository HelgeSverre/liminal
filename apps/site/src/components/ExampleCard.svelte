<script lang="ts">
  import { run } from "liminal";

  export let title: string;
  export let blurb: string;
  export let source: string;

  $: result = run(source);
  $: settledText = result.finalGrid.map((r) => r.join("").replace(/\s+$/, "")).join("\n");
</script>

<div class="example">
  <div class="head">
    <div class="title">{title}</div>
    <a class="open-link" href={`/play?example=${encodeURIComponent(title)}`}>open in playground →</a>
  </div>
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
      <span class="label-inline">stdout</span>
      <code>{result.output.stdout.join("\n")}</code>
    </div>
  {/if}
  {#if result.output.errors.length > 0}
    <div class="errs">
      {#each result.output.errors as err}
        <div>{err.message}</div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .example {
    background: var(--paper-deep);
    border: 1px solid var(--rule);
    padding: 16px 18px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 6px;
  }
  .title {
    font-family: var(--display);
    font-size: 22px;
  }
  .open-link {
    font-size: 10px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--ink-mute);
    border-bottom: none;
  }
  .open-link:hover {
    color: var(--accent);
    background: transparent;
  }
  .blurb {
    margin: 0 0 12px;
    color: var(--ink-soft);
    font-size: 13px;
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  @media (max-width: 700px) {
    .cols {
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
    margin-right: 8px;
  }
  .code {
    font-family: var(--mono);
    font-size: 12px;
    line-height: 1.45;
    margin: 0;
    background: var(--paper);
    border: 1px solid var(--rule-soft);
    padding: 10px 12px;
    white-space: pre;
    overflow-x: auto;
  }
  .settled {
    color: var(--accent);
  }
  .out {
    margin-top: 10px;
    padding: 6px 10px;
    background: var(--paper);
    border: 1px solid var(--rule-soft);
    font-family: var(--mono);
    font-size: 12px;
  }
  .out code {
    color: var(--accent);
  }
  .errs {
    margin-top: 8px;
    color: var(--accent);
    font-size: 12px;
  }
</style>
