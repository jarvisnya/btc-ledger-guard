import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Strategy, parseCandle, SCALE, STEP, type Candle } from '../strategy.ts';

const candle = (asset = 'ETH', t = STEP, open = '1000000000', close = open): Candle =>
  ({ asset, t, open, high: open > close ? open : close, low: open < close ? open : close, close, volume: '0' });

test('probe reserves 20%, fills at next open, and closes with both integer fees', () => {
  const s = new Strategy();
  assert.deepEqual(s.decide(candle()), { action: 'buy', pct: 20 });
  assert.equal(s.btc, SCALE, 'cash is deducted only at the fill');
  assert.deepEqual(s.decide(candle('SOL')), { action: 'hold' });
  assert.deepEqual(s.decide(candle('ETH', 2*STEP, '2000000000')), { action: 'sell', pct: 100 });
  assert.equal(s.btc, 800_000_000_000n);
  assert.equal(s.position?.qty, 99_700_000_000_000n);
  s.decide(candle('ETH', 3*STEP, '3000000000'));
  assert.equal(s.position, null);
  assert.equal(s.btc, 1_098_202_700_000n);
  assert.equal(s.trades, 2);
});

test('a missed next candle cancels a buy without inventing a fill', () => {
  const s = new Strategy(); s.decide(candle());
  s.decide(candle('SOL', 2*STEP));
  assert.equal(s.position, null);
  s.decide(candle('RAY', 3*STEP));
  assert.equal(s.pending, null);
  assert.equal(s.trades, 0);
  assert.equal(s.btc, SCALE);
  assert.deepEqual(s.decide(candle('ETH', 3*STEP)), { action: 'buy', pct: 20 });
});

test('a missed sell retains the position and retries on its next line', () => {
  const s = new Strategy(); s.decide(candle()); s.decide(candle('ETH', 2*STEP));
  const qty = s.position!.qty;
  s.decide(candle('SOL', 4*STEP));
  assert.equal(s.position!.qty, qty);
  assert.equal(s.trades, 1);
  assert.deepEqual(s.decide(candle('ETH', 4*STEP)), { action: 'sell', pct: 100 });
  s.decide(candle('ETH', 5*STEP));
  assert.equal(s.position, null);
  assert.equal(s.trades, 2);
});

test('flat market makes a single round trip, then preserves BTC', () => {
  const s = new Strategy();
  for (let i=1; i<=288; i++) for (const a of ['ETH','SOL','RAY']) s.decide(candle(a,i*STEP));
  assert.equal(s.trades, 2);
  assert.equal(s.btc, 998_801_800_000n);
  assert.equal(s.position, null);
});

test('a strong trend opens a bounded position and loss disables new entries', () => {
  const s = new Strategy(); s.probeDone = true;
  let answer: object = {};
  for (let i=1; i<=13; i++) answer=s.decide(candle('SOL',i*STEP,String(Math.round(1e9*1.004**i))));
  assert.deepEqual(answer,{action:'buy',pct:20});
  s.decide(candle('SOL',14*STEP,'1100000000','900000000'));
  assert.equal(s.halted,true);
  assert.deepEqual(s.pending?.side,'sell');
  s.decide(candle('SOL',15*STEP,'900000000'));
  for(let i=16;i<40;i++) assert.deepEqual(s.decide(candle('SOL',i*STEP,String(Math.round(1e9*1.01**i)))),{action:'hold'});
});

test('malformed and out-of-domain candles cannot mutate the wallet', () => {
  for (const line of ['no json','null','[]',JSON.stringify({...candle(),open:'0'}),JSON.stringify({...candle(),asset:'BTC'}),JSON.stringify({...candle(),t:1}),JSON.stringify({...candle(),volume:'5'})]) assert.equal(parseCandle(line),null);
  assert.deepEqual(parseCandle(JSON.stringify(candle())),candle());
});

test('stream emits exactly one JSON line per input line and exits on EOF', () => {
  const main=fileURLToPath(new URL('../main.ts',import.meta.url));
  const lines=[JSON.stringify(candle()),'invalid','',JSON.stringify(candle('ETH',2*STEP)),JSON.stringify(candle('ETH',3*STEP))];
  const run=spawnSync(process.execPath,[main],{input:lines.join('\n'),encoding:'utf8',timeout:5000});
  assert.equal(run.status,0,run.stderr); assert.equal(run.stderr,'');
  const answers=run.stdout.trimEnd().split('\n').map(JSON.parse);
  assert.equal(answers.length,lines.length);
  assert.deepEqual(answers,[{action:'buy',pct:20},{action:'hold'},{action:'hold'},{action:'sell',pct:100},{action:'hold'}]);
});
