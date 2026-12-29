import * as ort from 'onnxruntime-web/webgpu';

/** Opens the model with fixed input dimensions. Graph capture records the GPU commands once and repeats them. */
export const createSession = (model: Uint8Array, width: number, height: number, batch: number, enableGraphCapture: boolean): Promise<ort.InferenceSession> =>
  ort.InferenceSession.create(model, {
    executionProviders: ['webgpu'],
    graphOptimizationLevel: 'all',
    freeDimensionOverrides: { batch_size: 1, height, width },
    preferredOutputLocation: 'gpu-buffer',
    enableGraphCapture,
    // Not in the types of the runtime. A value out of range is refused, so it does read it.
    extra: { ep: { webgpuexecutionprovider: { maxNumPendingDispatches: String(batch) } } },
  });
