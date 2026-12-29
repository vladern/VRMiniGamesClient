import * as ort from 'onnxruntime-web/webgpu';
import { BufferReader } from './buffer-reader';
import { createSession } from './create-session';
import { DepthOutput } from './depth-output';
import type { DepthModel } from './depth-worker.types';
import { FramePreprocessor } from './frame-preprocessor';
import { runModel } from './run-model';

const numberType = (metadata: ort.InferenceSession.ValueMetadata): 'float16' | 'float32' =>
  metadata.isTensor && metadata.type === 'float16' ? 'float16' : 'float32';

const open = async (weights: Uint8Array, width: number, height: number, batch: number, graphCapture: boolean): Promise<DepthModel> => {
  const session = await createSession(weights, width, height, batch, graphCapture);
  // The runtime creates the device, so the frames have to be prepared on that same one.
  const device = await ort.env.webgpu.device;
  const type = numberType(session.inputMetadata[0]);
  const preprocessor = new FramePreprocessor(device, width, height, type === 'float16');
  const input = ort.Tensor.fromGpuBuffer(preprocessor.buffer, { dataType: type, dims: [1, 3, height, width] });
  const output = new DepthOutput(device, width, height, numberType(session.outputMetadata[0]));
  const picture = new BufferReader(device, preprocessor.buffer, width * height * 3, type);
  const model = { session, preprocessor, input, picture, output, graphCapture };
  // The first run compiles every shader and records the commands. The second one repeats them, which with some
  // models and sizes fails because the runtime has already freed a buffer they use.
  await runModel(model);
  await runModel(model);
  return model;
};

/** Repeating recorded commands is faster, but not every model, size or driver allows it. */
export const openModel = async (weights: Uint8Array, width: number, height: number, batch: number): Promise<DepthModel> => {
  try {
    return await open(weights, width, height, batch, true);
  } catch (error) {
    console.warn('Graph capture does not work with this model', error);
    return open(weights, width, height, batch, false);
  }
};
