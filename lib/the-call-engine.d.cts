declare class PlateEngine {
  constructor(seed: number);
  state: { done: boolean };
  nextPitch(): object | null;
  call(strike: boolean, elapsedMs: number): unknown;
  grade(): { points: number; accuracy: number; correct: number; total: number; letter: string };
}
export = PlateEngine;
