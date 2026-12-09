import { createInterface } from 'node:readline';
import { Strategy, parseCandle } from './strategy.ts';

const strategy = new Strategy();
const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of input) {
  const candle = parseCandle(line);
  const answer = candle ? strategy.decide(candle) : { action: 'hold' };
  if (!process.stdout.write(JSON.stringify(answer) + '\n')) {
    await new Promise<void>(resolve => process.stdout.once('drain', resolve));
  }
}
