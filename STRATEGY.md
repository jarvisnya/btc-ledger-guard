# Strategy

## Objective and state

Maximize final paper BTC multiplied by one minus maximum drawdown, after the 0.3% fee on each buy and sell. The bot starts with 1 BTC and keeps all wallet quantities, spend, proceeds and fees as exact `BigInt` integers at the protocol's 10^-12 scale.

The bot holds at most one asset position and one pending order. This is intentional: each new step's fills happen before any inputs arrive, while the protocol provides neither wallet acknowledgements nor all of that step's opens at once. The bot waits until the pending order's asset is observable before making another allocation. A pending order fills only if that asset's next candle is exactly 15 minutes later; a gap cancels it. Missed sells retain the existing position and are retried.

## Entry

At startup, make one minimum-sized ETH buy (20% of holdings), then sell the whole position when the fill is observed. This small round trip satisfies the bounty's requirement for an actual filled trade even when no signal appears; it still pays fees and can lose money. If that candle is missing, retry rather than pretending the trade filled.

Subsequent entries need a strong positive 12-step log-price change. Divide that change by the larger of its 12-step return volatility estimate and 0.0061, slightly above a two-sided fee hurdle. Enter only above 3.0. Each entry spends 20% of total equity, which is BTC while flat. Other assets' simultaneous signals wait for the position to close. No volume indicator is used because the feed always reports zero volume; synthetic ratio highs and lows do not drive fills.

## Exit and risk

Sell 100% of the position if the signal turns negative, price retreats more than 1.5% from the highest observed close since entry, or the position reaches 48 steps (12 hours). A 2% decline in observed portfolio equity from its peak latches a stop on future entries and requests an exit. These are decisions made on closes and filled at next opens: they cannot cap realized losses during gaps or price jumps. Leftover positions are liquidated by the official engine at its last recorded close.

## Parameter choice

The first 192 of 288 practice steps were used to compare trend and contrarian direction, lookbacks of 12/24/48 and thresholds of 1.5/2/3: 18 configurations total. All shared 20% allocation, 48-step maximum holding and a 1.5% trailing exit. Choose the highest practice score, then fewer trades, then deterministic enumeration order. Several candidates tied on training because they stayed in BTC after the initial round trip; 12-step trend with threshold 3 was the first such candidate.

After fixing this configuration, evaluate a fresh bot on the remaining 96 steps and the full official practice window. Do not treat the 96-step run as a fully independent market sample: it is still only one day from the same three-day dataset. Synthetic resampling also produced losses on most paths, as documented in the README. No future final candles, memorized timestamp schedule or prerecorded decisions are used.

## Interface

Input is one JSON candle per line, in the house asset order. Output contains exactly `{"action":"hold"}`, `{"action":"buy","pct":20}` or `{"action":"sell","pct":100}`. Every line is answered, including malformed input with a hold; no logging goes to stdout. No dependencies, network, unseeded randomness, clock access or data-file reads are needed at runtime.
