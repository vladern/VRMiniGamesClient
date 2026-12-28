import * as ort from 'onnxruntime-web/webgpu';

/**
 * Opens the model with fixed input dimensions. Recording the GPU commands once (graph capture)
 * is faster, but not every model or driver allows it.
 */
export async function createSession(
  model: Uint8Array,
  width: number,
  height: number,
): Promise<{ session: ort.InferenceSession; graphCapture: boolean }> {
  const open = (graphCapture: boolean): Promise<ort.InferenceSession> =>
    ort.InferenceSession.create(model, {
      executionProviders: ['webgpu'],
      graphOptimizationLevel: 'all',
      freeDimensionOverrides: { batch_size: 1, height, width },
      preferredOutputLocation: 'gpu-buffer',
      enableGraphCapture: graphCapture,
    });
  try {
    return { session: await open(true), graphCapture: true };
  } catch (error) {
    console.warn('Graph capture is not available for this model', error);
    return { session: await open(false), graphCapture: false };
  }
}
