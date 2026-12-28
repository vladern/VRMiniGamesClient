import * as ort from 'onnxruntime-web/webgpu';
import { TemporalDepth } from '../../domain/temporal-depth';
import { createSession } from './create-session';
import type { DepthInit, DepthJob, DepthModel, DepthRequest, DepthResponse } from './depth-worker.types';
import { FramePreprocessor } from './frame-preprocessor';
import { loadModel } from './model-store';
import { ORT_WASM_URL } from './runtime.constants';

const temporal = new TemporalDepth();
let model: DepthModel | null = null;

const send = (message: DepthResponse, transfer: Transferable[] = []): void => self.postMessage(message, { transfer });

async function init({ variant, width, height }: DepthInit): Promise<void> {
  const started = performance.now();
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('This browser has no WebGPU.');
  if (variant !== 'fp32' && !adapter.features.has('shader-f16')) {
    throw new Error('This GPU has no 16-bit numbers (shader-f16). Pick the 32-bit model.');
  }
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { wasm: ORT_WASM_URL };

  const weights = await loadModel(variant, (loaded, total) => send({ type: 'progress', loaded, total }));
  const { session, graphCapture } = await createSession(weights, width, height);
  // The runtime creates the device, so the frames have to be prepared on that same one.
  const device = await ort.env.webgpu.device;
  void device.lost.then(({ message }) => send({ type: 'error', message: `The GPU restarted: ${message}`, fatal: true }));
  const metadata = session.inputMetadata[0];
  const type = metadata.isTensor && metadata.type === 'float16' ? 'float16' : 'float32';
  const preprocessor = new FramePreprocessor(device, width, height, type === 'float16');
  const input = ort.Tensor.fromGpuBuffer(preprocessor.buffer, { dataType: type, dims: [1, 3, height, width] });
  model = { session, preprocessor, input };

  // The first run compiles every shader, so it happens before playback starts.
  (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]].dispose();
  const { vendor, architecture, description } = adapter.info;
  send({ type: 'ready', gpu: [vendor, architecture, description].filter(Boolean).join(' '), graphCapture, loadMs: performance.now() - started });
}

async function process({ id, frame }: DepthJob): Promise<void> {
  if (!model) {
    frame.close();
    return;
  }
  const started = performance.now();
  const { session, preprocessor, input } = model;
  try {
    preprocessor.run(frame);
  } finally {
    frame.close();
  }
  const output = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
  const raw = await output.getData(true);
  const [height, width] = output.dims.slice(-2);
  const data = temporal.push(raw instanceof Float32Array ? raw : Float32Array.from(raw as unknown as ArrayLike<number>));
  send({ type: 'map', id, width, height, data, inferenceMs: performance.now() - started, cuts: temporal.cuts }, [data.buffer]);
}

self.onmessage = ({ data }: MessageEvent<DepthRequest>) => {
  const task = data.type === 'init' ? init(data) : process(data);
  task.catch((error: unknown) =>
    send({ type: 'error', message: error instanceof Error ? error.message : String(error), fatal: data.type === 'init' }),
  );
};
