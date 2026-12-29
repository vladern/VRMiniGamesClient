import * as ort from 'onnxruntime-web/webgpu';
import { PictureChange } from '../../domain/picture-change';
import { TemporalDepth } from '../../domain/temporal-depth';
import type { DepthInit, DepthJob, DepthModel, DepthRequest, DepthResponse } from './depth-worker.types';
import { loadModel } from './model-store';
import { openModel } from './open-model';
import { runModel } from './run-model';
import { ORT_WASM_URL } from './runtime.constants';

const pictures = new PictureChange();
let temporal = new TemporalDepth();
let model: DepthModel | null = null;

const send = (message: DepthResponse, transfer: Transferable[] = []): void => self.postMessage(message, { transfer });

async function init({ variant, width, height, newWeight, batch }: DepthInit): Promise<void> {
  temporal = new TemporalDepth(newWeight);
  const started = performance.now();
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('This browser has no WebGPU.');
  if (variant !== 'fp32' && !adapter.features.has('shader-f16')) {
    throw new Error('This GPU has no 16-bit numbers (shader-f16). Pick the 32-bit model.');
  }
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: ORT_WASM_URL };

  const weights = await loadModel(variant, (loaded, total) => send({ type: 'progress', loaded, total }));
  model = await openModel(weights, width, height, batch);
  const device = await ort.env.webgpu.device;
  void device.lost.then(({ message }) => send({ type: 'error', message: `The GPU restarted: ${message}`, fatal: true }));
  const { vendor, architecture, description } = adapter.info;
  send({ type: 'ready', gpu: [vendor, architecture, description].filter(Boolean).join(' '), graphCapture: model.graphCapture, loadMs: performance.now() - started });
}

async function process({ id, frame }: DepthJob): Promise<void> {
  if (!model) {
    frame.close();
    return;
  }
  const started = performance.now();
  try {
    model.preprocessor.run(frame);
  } finally {
    frame.close();
  }
  const { width, height } = model.output;
  const [picture, depth] = await Promise.all([model.picture.read(), runModel(model)]);
  const change = pictures.measure(picture, width, height);
  const data = temporal.push(depth, change);
  send({ type: 'map', id, width, height, data, inferenceMs: performance.now() - started, cuts: temporal.cuts }, [data.buffer]);
}

self.onmessage = ({ data }: MessageEvent<DepthRequest>) => {
  const task = data.type === 'init' ? init(data) : process(data);
  task.catch((error: unknown) =>
    send({ type: 'error', message: error instanceof Error ? error.message : String(error), fatal: data.type === 'init' }),
  );
};
