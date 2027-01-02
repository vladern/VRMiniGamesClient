import type { ModelVariant } from '../../domain/ports/depth-estimator.port';
import type { LoadedModel } from './depth-worker.types';

/** Depth Anything V2 Small, Apache 2.0. Pinned so a change upstream can't alter the measurements. */
const REPOSITORY = 'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx';
const FILES: Record<ModelVariant, string> = { fp16: 'model_fp16.onnx', fp32: 'model.onnx' };
const CACHE = 'relieve-models-v1';

/** Returns the model, downloading it only the first time. */
export async function loadModel(variant: ModelVariant, onProgress: (loaded: number, total: number) => void): Promise<LoadedModel> {
  const url = `${REPOSITORY}/${FILES[variant]}`;
  const cache = await caches.open(CACHE).catch(() => null);
  const cached = await cache?.match(url);
  if (cached) return { weights: new Uint8Array(await cached.arrayBuffer()), origin: 'device' };

  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`The model could not be downloaded (${response.status}).`);
  const total = Number(response.headers.get('content-length') ?? 0);
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  const reader = response.body.getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    chunks.push(next.value);
    loaded += next.value.length;
    onProgress(loaded, total);
  }
  const blob = new Blob(chunks);
  // A full disk only means downloading again next time.
  const isKept = await (cache?.put(url, new Response(blob)).then(() => true, (error: unknown) => {
    console.warn('The model will be downloaded again next time', error);
    return false;
  }) ?? false);
  return { weights: new Uint8Array(await blob.arrayBuffer()), origin: isKept ? 'network' : 'unkept' };
}
