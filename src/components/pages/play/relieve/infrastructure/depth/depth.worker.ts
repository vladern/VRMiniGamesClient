import * as ort from 'onnxruntime-web/webgpu';
import { fillFrame } from '../../domain/fill-frame';
import { TemporalDepth } from '../../domain/temporal-depth';
import type { DepthInit, DepthJob, DepthModel, DepthRequest, DepthResponse, Glimpse } from './depth-worker.types';
import { loadModel } from './model-store';
import { openModel } from './open-model';
import { PacedQueue } from './paced-queue';
import { runModel } from './run-model';
import { ORT_WASM_URL } from './runtime.constants';

let temporal = new TemporalDepth();
let model: DepthModel | null = null;
let pace: PacedQueue | null = null;
let rest: number | null = null;

const send = (message: DepthResponse, transfer: Transferable[] = []): void => self.postMessage(message, { transfer });

async function init({ variant, width, height, isAhead, batch }: DepthInit): Promise<void> {
  temporal = new TemporalDepth(isAhead);
  const started = performance.now();
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('This browser has no WebGPU.');
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: ORT_WASM_URL };

  // Older graphics chips have no 16-bit numbers, so they need the bigger file.
  const { weights, origin, steps } = await loadModel(adapter.features.has('shader-f16') ? variant : 'fp32', (loaded, total) => send({ type: 'progress', loaded, total }));
  model = await openModel(weights, width, height, batch, steps);
  const device = await ort.env.webgpu.device;
  pace = new PacedQueue(device.queue);
  pace.rest = rest;
  void device.lost.then(({ message }) => send({ type: 'error', message: `The GPU restarted: ${message}`, fatal: true }));
  const { vendor, architecture, description } = adapter.info;
  send({ type: 'ready', gpu: [vendor, architecture, description].filter(Boolean).join(' '), loadMs: performance.now() - started, origin, steps });
}

async function process({ id, frame, startsShot }: DepthJob): Promise<void> {
  if (!model || !pace) {
    frame.close();
    return;
  }
  const started = performance.now();
  let glimpse: Glimpse;
  try {
    const { glance, preprocessor } = model;
    glimpse = await pace.urgently(() => glance.take(frame));
    pace.urgently(() => preprocessor.run(frame, glimpse.area));
  } finally {
    frame.close();
  }
  const { width, height } = model.output;
  const data = fillFrame(temporal.push(await runModel(model), glimpse.change, startsShot), width, height, glimpse.area);
  send({ type: 'map', id, width, height, data, span: temporal.span, inferenceMs: performance.now() - started, cuts: temporal.cuts }, [data.buffer]);
}

self.onmessage = ({ data }: MessageEvent<DepthRequest>) => {
  if (data.type === 'ease') {
    rest = data.rest;
    if (pace) pace.rest = rest;
    return;
  }
  const task = data.type === 'init' ? init(data) : process(data);
  task.catch((error: unknown) =>
    send({ type: 'error', message: error instanceof Error ? error.message : String(error), fatal: data.type === 'init' }),
  );
};
