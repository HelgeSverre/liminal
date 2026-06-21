<script lang="ts">
  import { run } from "liminal";

  type Puzzle = {
    title: string;
    prompt: string;
    hint: string;
    source: string;
    expected: string[];
  };

  // Every starting source below is intentionally UNSOLVED. The matching
  // solution (verified via the CLI) is documented in the puzzle hint and in
  // /puzzle's prose. Press Drop to test your arrangement.
  const puzzles: Puzzle[] = [
    {
      title: "stack the tower",
      prompt: "These three letters fall into column 0 and pile up. Reorder them so reading the stack bottom-up spells YES. Then it prints 'stack: YES'.",
      hint: "Pieces that start on earlier rows fall lowest. @[0,0] is the top of the pile, @[2,0] is the bottom. Put Y on the row that lands at the bottom.",
      source: "S\nE\nY\n####\nprint \"stack: \" + @[2,0] + @[1,0] + @[0,0]\n",
      expected: ["stack: YES"],
    },
    {
      title: "find the gap",
      prompt: "Three letters drop onto a wall. Carve a one-cell gap in the wall directly under B so only B slips through to the floor. Then it prints 'through: B'.",
      hint: "A # blocks a falling piece; a space lets it pass. B sits in column 2. Open column 2 in the wall row and close the others so A and C stay caught on top.",
      source: "A B C\n#####\n\n#####\nprint \"through: \" + @[2, 2]\n",
      expected: ["through: B"],
    },
    {
      title: "blow them together",
      prompt: "'go' and 'od' sit apart on the top row. Lengthen the two wind fields so the matched runs push the halves until they land adjacent and stack into 'good'. Then it prints 'joined: good'.",
      hint: "Wind runs work in equal-length matched pairs, like brackets. The right-blowing >>> field carries 'go' right; the left-blowing <<< field carries 'od' left. Make each field long enough that the two fragments meet at columns 19-22.",
      source: "     go      od\n>>>          <<<\n\n###################################################\nprint \"joined: \" + @[3, 19] + @[3, 20] + @[3, 21] + @[3, 22]\n",
      expected: ["joined: good"],
    },
    {
      title: "out of the scatter",
      prompt: "These characters look like noise. Each one falls straight down in its own column and the bottom row becomes the program. Line the columns up so the floor reads a valid statement that prints 'fall'.",
      hint: "Every column drops independently and keeps its order. The bottom row must spell: print \"fall\" — put each character in the correct column on any row above the floor.",
      source: "p   n   \"   l\n  r   t   f   \"\n    i       a l\n",
      expected: ["fall"],
    },
  ];

  let index = $state(0);
  let source = $state(puzzles[0]!.source);
  let dropped = $state(false);
  let showHint = $state(false);

  type RunResult = ReturnType<typeof run>;

  const puzzle = $derived(puzzles[index]!);
  const result = $derived.by((): RunResult | null => {
    if (!dropped) return null;
    try {
      return run(source);
    } catch {
      // run() reports through result objects, but never let a bad arrangement
      // crash the board — fall back to an empty, failing result.
      return {
        finalGrid: [],
        output: {
          stdout: [],
          errors: [{ message: "could not run this arrangement" }],
        },
      } as unknown as RunResult;
    }
  });
  const settledText = $derived(
    result
      ? result.finalGrid.map((r) => r.join("").replace(/\s+$/, "")).join("\n")
      : "",
  );
  const actual = $derived(result ? result.output.stdout : []);
  const passed = $derived(
    result !== null &&
      result.output.errors.length === 0 &&
      actual.length === puzzle.expected.length &&
      actual.every((line, i) => line === puzzle.expected[i]),
  );

  function select(i: number) {
    index = i;
    source = puzzles[i]!.source;
    dropped = false;
    showHint = false;
  }

  function drop() {
    dropped = true;
  }

  function reset() {
    source = puzzle.source;
    dropped = false;
  }
</script>

<div class="puzzle">
  <div class="tabs">
    {#each puzzles as p, i (p.title)}
      <button
        type="button"
        class="tab"
        class:active={i === index}
        onclick={() => select(i)}
      >
        {i + 1}. {p.title}
      </button>
    {/each}
  </div>

  <p class="prompt">{puzzle.prompt}</p>

  <div class="editor">
    <div class="label">source · edit the grid</div>
    <textarea
      class="code"
      spellcheck="false"
      bind:value={source}
      rows={Math.max(6, source.split("\n").length + 1)}
    ></textarea>
  </div>

  <div class="actions">
    <button type="button" class="drop" onclick={drop}>▼ Drop</button>
    <button type="button" class="ghost" onclick={reset}>reset</button>
    <button type="button" class="ghost" onclick={() => (showHint = !showHint)}>
      {showHint ? "hide hint" : "hint"}
    </button>
    <span class="goal">goal · prints <code>{puzzle.expected.join("\\n")}</code></span>
  </div>

  {#if showHint}
    <p class="hint">{puzzle.hint}</p>
  {/if}

  {#if dropped && result}
    <div class="verdict" class:pass={passed} class:fail={!passed}>
      {#if passed}
        ✓ PASS — the floor reads what was asked.
      {:else}
        ✗ FAIL — keep arranging.
      {/if}
    </div>

    <div class="cols">
      <div>
        <div class="label">settled grid</div>
        <pre class="code settled">{settledText}</pre>
      </div>
      <div>
        <div class="label">output</div>
        <pre class="code out">{actual.length ? actual.join("\n") : "(nothing printed)"}</pre>
        {#if !passed}
          <div class="label" style="margin-top:10px;">expected</div>
          <pre class="code exp">{puzzle.expected.join("\n")}</pre>
        {/if}
      </div>
    </div>

    {#if result.output.errors.length > 0}
      <div class="errs">
        <span class="label">errors</span>
        {#each result.output.errors as err, i (i)}
          <div>{err.message}</div>
        {/each}
      </div>
    {/if}
  {/if}
</div>

<style>
  .puzzle {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .tab {
    font-family: var(--mono);
    font-size: 12px;
    padding: 6px 10px;
    border: 1px solid var(--rule);
    background: var(--bg-alt);
    color: var(--ink-2);
    cursor: pointer;
    transition: all var(--t-fast);
  }
  .tab:hover {
    border-color: var(--accent-strong);
    color: var(--ink);
  }
  .tab.active {
    border-color: var(--accent);
    color: var(--accent);
    background: var(--bg);
  }
  .prompt {
    margin: 0;
    color: var(--ink);
    font-size: 15px;
    max-width: 680px;
    line-height: 1.5;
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
    font-size: 13px;
    line-height: 18px;
    margin: 0;
    background-color: var(--bg-alt);
    border: 1px solid var(--rule);
    padding: 10px 12px;
    white-space: pre;
    overflow-x: auto;
    color: var(--ink);
  }
  textarea.code {
    width: 100%;
    resize: vertical;
    tab-size: 1;
    box-sizing: border-box;
  }
  textarea.code:focus {
    outline: none;
    border-color: var(--accent);
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .drop {
    font-family: var(--mono);
    font-size: 13px;
    font-weight: 600;
    padding: 8px 18px;
    border: 1px solid var(--accent);
    background: var(--accent);
    color: var(--bg);
    cursor: pointer;
    transition: opacity var(--t-fast);
  }
  .drop:hover {
    opacity: 0.85;
  }
  .ghost {
    font-family: var(--mono);
    font-size: 12px;
    padding: 8px 12px;
    border: 1px solid var(--rule);
    background: transparent;
    color: var(--ink-2);
    cursor: pointer;
  }
  .ghost:hover {
    border-color: var(--accent-strong);
    color: var(--ink);
  }
  .goal {
    font-family: var(--mono);
    font-size: 12px;
    color: var(--ink-3);
    margin-left: auto;
  }
  .goal code {
    color: var(--accent);
  }
  .hint {
    margin: 0;
    padding: 10px 12px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-left: 3px solid var(--accent-strong);
    font-size: 13px;
    color: var(--ink-2);
    line-height: 1.5;
    max-width: 680px;
  }
  .verdict {
    font-family: var(--mono);
    font-size: 14px;
    font-weight: 600;
    padding: 10px 14px;
    border: 1px solid var(--rule);
  }
  .verdict.pass {
    color: var(--accent);
    border-color: var(--accent);
    background: var(--bg-alt);
  }
  .verdict.fail {
    color: var(--ink-2);
  }
  .cols {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  @media (max-width: 700px) {
    .cols {
      grid-template-columns: 1fr;
    }
  }
  .settled {
    color: var(--accent);
  }
  .out {
    color: var(--ink);
  }
  .exp {
    color: var(--ink-3);
  }
  .errs {
    color: var(--ink-3);
    font-size: 12px;
    font-family: var(--mono);
  }
</style>
