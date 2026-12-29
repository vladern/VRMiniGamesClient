import type { DepthModel } from './depth-worker.types';
import { runModel } from './run-model';

/** Change between two answers, as a share of how far their values go, below which they are the same. */
const SAME = 0.01;
/** Side of the squares of the test picture, in values. */
const SQUARE = 23;

/**
 * Makes sure that the depth depends on the picture: a runtime that repeats its first answer gives no error at all,
 * and the film just looks wrong. The two runs also compile every shader before the film needs them.
 */
export async function checkModel(device: GPUDevice, model: DepthModel): Promise<void> {
  const { input, preprocessor } = model;
  const count = input.dims.reduce((product, side) => product * side, 1);
  const squares = Array.from({ length: count }, (_, i) => (Math.floor(i / SQUARE) % 3) - 1);
  const first = await runModel(model);
  device.queue.writeBuffer(preprocessor.buffer, 0, input.type === 'float16' ? new Float16Array(squares) : new Float32Array(squares));
  const second = await runModel(model);

  let [low, high, change] = [Infinity, -Infinity, 0];
  for (let i = 0; i < first.length; i++) {
    low = Math.min(low, first[i], second[i]);
    high = Math.max(high, first[i], second[i]);
    change += Math.abs(first[i] - second[i]) / first.length;
  }
  if (!(change > (high - low) * SAME)) throw new Error('The AI gives the same depth for every picture on this device.');
}
