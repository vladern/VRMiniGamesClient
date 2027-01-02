import * as ort from 'onnxruntime-web/webgpu';
import { checkModel } from './check-model';
import { createSession } from './create-session';
import { DepthOutput } from './depth-output';
import type { DepthModel } from './depth-worker.types';
import { FramePreprocessor } from './frame-preprocessor';
import { Glance } from './glance';

const numberType = (metadata: ort.InferenceSession.ValueMetadata): 'float16' | 'float32' =>
  metadata.isTensor && metadata.type === 'float16' ? 'float16' : 'float32';

export const openModel = async (weights: Uint8Array, width: number, height: number, batch: number, steps: string[]): Promise<DepthModel> => {
  const began = performance.now();
  const session = await createSession(weights, width, height, batch);
  const opened = performance.now();
  // The runtime creates the device, so the frames have to be prepared on that same one.
  const device = await ort.env.webgpu.device;
  const type = numberType(session.inputMetadata[0]);
  const preprocessor = new FramePreprocessor(device, width, height, type === 'float16');
  const input = ort.Tensor.fromGpuBuffer(preprocessor.buffer, { dataType: type, dims: [1, 3, height, width] });
  const output = new DepthOutput(device, width, height, numberType(session.outputMetadata[0]));
  const model = { session, preprocessor, input, output, glance: new Glance(device) };
  await checkModel(device, model);
  steps.push(`open: ${Math.round(opened - began)} ms`, `first runs: ${Math.round(performance.now() - opened)} ms`);
  return model;
};
