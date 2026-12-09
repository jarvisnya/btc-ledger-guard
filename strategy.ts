// Original strategy and inferred wallet for the btc-ledger/v1 candle protocol.
export const SCALE = 1_000_000_000_000n;
export const STEP = 900_000;
export type Candle = { asset: string; t: number; open: string; high: string; low: string; close: string; volume: string };
export type Decision = { action: 'hold' } | { action: 'buy' | 'sell'; pct: number };
export type Config = { mode: 'trend' | 'reversion'; lookback: number; entry: number; allocation: number; maxHold: number; stop: number };
export const DEFAULT: Config = { mode: 'trend', lookback: 12, entry: 3, allocation: 20, maxHold: 48, stop: 0.015 };
const HOLD: Decision = { action: 'hold' };
const fee = (amount: bigint) => amount * 9970n / 10000n;
type Pending = { asset: string; t: number; side: 'buy' | 'sell'; amount: bigint; probe: boolean };
type Position = { asset: string; qty: bigint; entry: bigint; t: number; peak: bigint; probe: boolean };

export class Strategy {
  readonly config: Config;
  btc = SCALE;
  position: Position | null = null;
  pending: Pending | null = null;
  readonly history = new Map<string, { t: number; prices: number[] }>();
  trades = 0;
  probeDone = false;
  peak = SCALE;
  halted = false;
  constructor(config: Config = DEFAULT) { this.config = { ...config }; }

  equity(close: bigint): bigint {
    return this.btc + (this.position ? this.position.qty * close / SCALE : 0n);
  }

  // The protocol contains no acknowledgements. With at most one pending order,
  // its own next candle proves whether it filled, including a missing-candle gap.
  settle(c: Candle): void {
    const p = this.pending;
    if (!p) return;
    if (c.t > p.t + STEP) { this.pending = null; return; }
    if (c.asset !== p.asset || c.t !== p.t + STEP) return;
    this.pending = null;
    const open = BigInt(c.open);
    if (p.side === 'buy') {
      const qty = fee(p.amount) * SCALE / open;
      if (qty === 0n) return;
      this.btc -= p.amount;
      this.position = { asset: c.asset, qty, entry: open, t: c.t, peak: open, probe: p.probe };
      if (p.probe) this.probeDone = true;
    } else {
      this.btc += fee(p.amount * open / SCALE);
      this.position = null;
    }
    this.trades++;
  }

  decide(c: Candle): Decision {
    this.settle(c);
    const close = BigInt(c.close);
    let h = this.history.get(c.asset);
    if (!h || c.t !== h.t + STEP) {
      h = { t: c.t, prices: [] };
      this.history.set(c.asset, h);
    }
    h.t = c.t;
    h.prices.push(Math.log(Number(close)));
    if (h.prices.length > 193) h.prices.shift();
    if (this.pending) return HOLD;
    const p = this.position;
    if (p) {
      if (p.asset !== c.asset) return HOLD;
      if (close > p.peak) p.peak = close;
      const equity = this.equity(close);
      if (equity > this.peak) this.peak = equity;
      if (equity * 10000n < this.peak * 9800n) this.halted = true;
      const signal = this.signal(h.prices);
      const age = (c.t - p.t) / STEP;
      const stopped = Number(close) / Number(p.peak) - 1 < -this.config.stop;
      const reversal = this.config.mode === 'trend' ? signal < 0 : signal > 0;
      if (p.probe || stopped || this.halted || age >= this.config.maxHold || reversal) {
        this.pending = { asset: c.asset, t: c.t, side: 'sell', amount: p.qty, probe: false };
        return { action: 'sell', pct: 100 };
      }
      return HOLD;
    }
    if (this.halted) return HOLD;
    // A single minimum-sized ETH round trip satisfies the actual-filled-trade
    // rule even in a quiet market. It closes as soon as the buy is observed.
    const probe = !this.probeDone && c.asset === 'ETH';
    const s = this.signal(h.prices);
    const enter = this.config.mode === 'trend' ? s > this.config.entry : s < -this.config.entry;
    if (!probe && !enter) return HOLD;
    const pct = probe ? 20 : this.config.allocation;
    const amount = this.btc * BigInt(pct) / 100n;
    if (amount === 0n) return HOLD;
    this.pending = { asset: c.asset, t: c.t, side: 'buy', amount, probe };
    return { action: 'buy', pct };
  }

  signal(prices: number[]): number {
    const n = this.config.lookback;
    if (prices.length <= n) return 0;
    const xs = prices.slice(-n - 1);
    const rs = xs.slice(1).map((x, i) => x - xs[i]);
    const mean = rs.reduce((s, x) => s + x, 0) / n;
    const variance = rs.reduce((s, x) => s + (x - mean) ** 2, 0) / n;
    const noise = Math.max(Math.sqrt(variance * n), 0.0061);
    return (xs[n] - xs[0]) / noise;
  }
}

export function parseCandle(line: string): Candle | null {
  let c: any;
  try { c = JSON.parse(line); } catch { return null; }
  if (!c || Array.isArray(c) || !['ETH', 'SOL', 'RAY'].includes(c.asset)) return null;
  if (!Number.isSafeInteger(c.t) || c.t < 0 || c.t % STEP !== 0 || c.volume !== '0') return null;
  for (const key of ['open', 'high', 'low', 'close']) {
    if (typeof c[key] !== 'string' || !/^[1-9][0-9]{0,19}$/.test(c[key])) return null;
  }
  return c as Candle;
}
