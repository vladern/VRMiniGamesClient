import type { ModelVariant } from '../../domain/ports/depth-estimator.port';
import type { LoadedModel } from './depth-worker.types';
import { keepInPieces, readPieces } from './model-pieces';

/** Depth Anything V2 Small, Apache 2.0. Pinned so a change upstream can't alter the measurements. */
const REPOSITORY = 'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx';
const FILES: Record<ModelVariant, string> = { fp16: 'model_fp16.onnx', fp32: 'model.onnx' };
const CACHE = 'relieve-models-v1';

const words = (error: unknown): string => (error instanceof Error ? `${error.name}: ${error.message}` : String(error));

/** Whether it can be opened without downloading anything. */
export async function isModelKept(variant: ModelVariant): Promise<boolean> {
  return caches.open(CACHE).then(async (cache) => (await cache.match(`${REPOSITORY}/${FILES[variant]}`)) !== undefined, () => false);
}

/** Returns the model, downloading it only if it isn't on the device. `steps` tells what happened on the way. */
export async function loadModel(variant: ModelVariant, onProgress: (loaded: number, total: number) => void): Promise<LoadedModel> {
  const url = `${REPOSITORY}/${FILES[variant]}`;
  const steps = [FILES[variant]];
  const attempt = async <T>(name: string, action: () => Promise<T>): Promise<T | null> => {
    const began = performance.now();
    try {
      const result = await action();
      steps.push(`${name}: ${result instanceof Blob ? `${result.size} bytes` : result === null ? 'nothing' : 'done'} in ${Math.round(performance.now() - began)} ms`);
      return result;
    } catch (error) {
      steps.push(`${name}: ${words(error)}`);
      return null;
    }
  };
  const readWhole = async (): Promise<Blob | null> => (await (await caches.open(CACHE)).match(url))?.blob() ?? null;
  const known = (await attempt('read whole', readWhole)) ?? (await attempt('read pieces', () => readPieces(url)));
  if (known) return { weights: new Uint8Array(await known.arrayBuffer()), origin: 'device', steps };

  const blob = await download(url, onProgress);
  steps.push(`downloaded: ${blob.size} bytes`);
  await attempt('keep whole', async () => (await caches.open(CACHE)).put(url, new Response(blob)));
  // Some browsers say that it is kept and it isn't.
  let isKept = (await attempt('check whole', readWhole))?.size === blob.size;
  if (!isKept) {
    await attempt('keep pieces', () => keepInPieces(url, blob));
    isKept = (await attempt('check pieces', () => readPieces(url)))?.size === blob.size;
  }
  return { weights: new Uint8Array(await blob.arrayBuffer()), origin: isKept ? 'network' : 'unkept', steps };
}

async function download(url: string, onProgress: (loaded: number, total: number) => void): Promise<Blob> {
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
  return new Blob(chunks);
}
