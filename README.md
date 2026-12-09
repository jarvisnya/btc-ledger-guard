# BTC Ledger Guard

[![make.fun bounty](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/jarvisnya/btc-ledger-guard/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/jarvisnya/btc-ledger-guard/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A deterministic bot for **BTC Ledger: Trade 3 Assets, Keep the Most BTC**. It trades ETH, SOL and RAY against a paper BTC balance, avoids frequent fee-paying trades, and limits exposure to one 20% position at a time.

Prepared for make.fun account **@darius-node**, whose linked GitHub account is **jarvisnya**. **No make.fun entry has been submitted.**

## Run

Node **22.18 or newer** is required. No dependencies or install step are needed.

```sh
node main.ts
node --test tests/*.test.ts
```

The process reads one candle as JSON on each stdin line, writes exactly one decision on stdout, and exits on EOF. Runtime code reads no files or network data. See [STRATEGY.md](STRATEGY.md) for the rules and limitations.

## Reproduce the practice grade

Download and unpack the [official development kit](https://make.fun/c/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/kit) outside this repository. From its extracted directory, run:

```sh
node cli/makefun.mjs grade-local --kit . --bot /absolute/path/to/btc-ledger-guard --driver docker --save /absolute/path/to/results --json
```

The tested machine had no Docker installation, so the recorded local grade used `--driver process`. This runs the official arithmetic and checks deterministic decisions, but does not verify the server's container isolation, image digest or resource limits. Tests and official local grading also passed under Node 22.23.4, the server's pinned bot runtime, with the same score and action-log hash as Node 24.21.0.

## Practice result

The practice window contains 288 fifteen-minute steps, from December 1 to December 4, 2026. Starting capital is 1 BTC.

- Final BTC: **1.008131684228**.
- Score, final BTC times one minus worst drawdown: **1.002191501895 BTC** (1,002,191,501,895 pBTC).
- Worst drawdown: **0.5892%** as displayed by the official scorer.
- Filled trades: **6**. Rejected orders: **0**.
- Fees: **0.003640701855 BTC**.
- Deterministic action-log SHA-256: `52d4d03b64d02bf3764daf9e974dc3dd7254837b2afea972c1aa64483e17df65`.

The kit's two momentum implementations are documented as decision-identical. The TypeScript reference scores **0.620892344722 BTC**, ends with **0.787967223127 BTC**, and makes 440 trades. The requested local rating is **100/100** under the fixed formula `min(100, 100 × candidate score / strongest traded kit-reference score)`: the uncapped ratio is about **161.41%**. This rating is a baseline comparison, not a probability of winning or a general quality score. A no-trade cash bot scores 1 BTC but fails the minimum-trade reward requirement.

## Validation limits

- Eighteen configurations were compared on the first 192 practice steps. The last 96 steps were evaluated only after selecting the configuration. That separate run finishes with **1.008010969772 BTC** and scores **1.002071498722 BTC**.
- A comparison with the kit's ledger engine checked wallet balances and quantities at 860 observable decision points. A second run with missing candles checked 841 points and exercised rejection of an unfillable order.
- Twenty-four deterministic synthetic paths, made from 12-step blocks of the same practice data, had median score **0.991316848425 BTC**, worst score **0.973590917820 BTC**, and losses on **17 of 24** paths. These are sensitivity diagnostics from reused data, not independent forecasts. They show that the positive practice result does not establish dependable profitability.
- The kit's local pre-submit check passed on the committed source with the original recorded build session and a complete run record: **17 checks passed, zero failed**. The official local grade also reports prize eligibility with no failed eligibility reasons. Checks that require a submission, such as remote ownership and duplicate detection, remain make.fun's responsibility. Transcript material was used only for local verification and is excluded from this repository; it has not been sent to make.fun.
- The actual final uses new candles recorded December 11–14. Its score and placement are unknown. A local check cannot certify eventual reward eligibility; make.fun's own intake and final grading remain separate.

Only source, tests and safe verification results belong in this repository. Account credentials, wallet keypairs, raw session logs and transcript archives stay outside it.
