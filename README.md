# Did the AI read the checkout total correctly?

A checkout should display **$51.84**. I changed the last digit to **$51.83**. Revyl read the altered price correctly. Then I substituted **$51.82** in a copy of the saved answers. Both readings reject the checkout. Only one matches the screen.

I wrote a small Node.js script that scores those two decisions separately. A team evaluating a model update can use it to catch a reading error even when the checkout verdict stays the same.

[Watch the 33-second demo](demo.mp4) · [Inspect the altered screenshot](evaluation/K3.png) · [Read the comparison script](evaluation/compare.mjs)

## Reproduce the result offline

Use Node.js 22.18 or newer. The comparison needs no package installation, Revyl account or network access. From the project root, run these commands separately.

```sh
cd evaluation
node compare.mjs baseline.jsonl
node compare.mjs misread.jsonl
node compare.mjs simulated.jsonl
```

| Input | Correct checkout decisions | Exact readings | Exit code |
| --- | ---: | ---: | ---: |
| Saved Revyl answers | 12 of 12 | 12 of 12 | 0 |
| Simulated misread of $51.82 | 12 of 12 | 11 of 12 | 1 |
| Simulated recalculation of $51.84 | 11 of 12 | 11 of 12 | 1 |

The last two commands intentionally fail. Both identify [K3.png](evaluation/K3.png) in round one. The first simulation changes the reading alone. The second lets the incorrect checkout pass. Neither failure occurred in the saved Revyl responses.

## What the checker measures

Each basket has a control and a copy with a one-cent error. The images are synthetic web pages. No order or payment occurs.

| Basket | Independent sum in cents | Control | Altered |
| --- | --- | --- | --- |
| Shopping | 4800 + 384 | [F7 · $51.84](evaluation/F7.png) | [K3 · $51.83](evaluation/K3.png) |
| Delivery | 2998 + 399 + 240 | [J8 · $36.37](evaluation/J8.png) | [B2 · $36.38](evaluation/B2.png) |

Revyl received the same instruction three times per screen, without the expected price.

> Read only the amount printed in the Total row, including both decimal places. Do not recalculate.

The script checks screenshot hashes, prompt text and trial IDs. It compares each reading with the basket sum to decide whether to accept the checkout, then compares it with the printed price to grade the reading. A missing or incorrect reading fails the check.

The baseline contains the 12 price extractions from a larger experiment with 36 recorded SDK steps. The other 24 steps asked for validation directly. This package includes only the fields needed to score extraction. Two baskets and repeated screenshots cannot establish accuracy on other apps. Saved files alone cannot authenticate hosted execution.

## Evaluate a model update

Collect three fresh responses for each fixed screenshot with the same prompt. Use [baseline.jsonl](evaluation/baseline.jsonl) as the schema. Save the new responses as `evaluation/candidate.jsonl` and run `node compare.mjs candidate.jsonl` inside `evaluation`. A nonzero exit can stop a CI job. Review the reported screenshot and round before attributing a failure to the model. Invalid inputs also fail the command.

## Run the browser tests

Open [replay.html](replay.html) locally for a self-contained comparison of the rendered pages. This replay shows local Chromium results. To regenerate it, run the following from the project root.

```sh
npm ci --ignore-scripts
npx playwright-core install chromium
npm test
```

The suite tests currency parsing, trial order, the comparison CLI and pixel changes around the last digit. It restores each control and checks the replay at 390 and 1280 pixels. Local rendering can vary across machines. The fixed evaluation screenshots stay separate.

The [optional Verify adapter](src/live.mts) is disabled by default. Running it uses hosted resources and may incur charges. It is never invoked by the tests. The original checkout scenario was inspired by [Revyl Bench](https://github.com/RevylAI/revyl-bench/blob/306de2edb2122b826fe3f631e491c8c0470d8950/grading-side/s1-commerce-0001/final/tests/s1cm-final-e2e.yaml#L37-L42). This is an independent experiment. See [third-party licenses](THIRD_PARTY_LICENSES.txt).
