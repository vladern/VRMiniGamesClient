import * as ort from 'onnxruntime-web/webgpu';

/** Opens the model with fixed input dimensions. Graph capture records the GPU commands once and repeats them. */
export const createSession = (model: Uint8Array, width: number, height: number, enableGraphCapture: boolean): Promise<ort.InferenceSession> =>
  ort.InferenceSession.create(model, {
    executionProviders: ['webgpu'],
    graphOptimizationLevel: 'all',
    freeDimensionOverrides: { batch_size: 1, height, width },
    preferredOutputLocation: 'gpu-buffer',
    enableGraphCapture,
  });
