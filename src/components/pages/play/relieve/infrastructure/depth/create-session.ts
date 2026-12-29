import * as ort from 'onnxruntime-web/webgpu';

/**
 * Opens the model with fixed input dimensions. Without graph capture on purpose: with version 1.31 of the runtime and
 * several steps at once it repeats the result of the first run for ever, whatever the picture is.
 */
export const createSession = (model: Uint8Array, width: number, height: number, batch: number): Promise<ort.InferenceSession> =>
  ort.InferenceSession.create(model, {
    executionProviders: ['webgpu'],
    graphOptimizationLevel: 'all',
    freeDimensionOverrides: { batch_size: 1, height, width },
    preferredOutputLocation: 'gpu-buffer',
    enableGraphCapture: false,
    // Not in the types of the runtime. A value out of range is refused, so it does read it.
    extra: { ep: { webgpuexecutionprovider: { maxNumPendingDispatches: String(batch) } } },
  });
