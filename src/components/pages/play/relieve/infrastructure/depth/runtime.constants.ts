/** Must match the version in package.json: the script and its WebAssembly file go together. */
export const ORT_VERSION = '1.31.1';

/** Served by the CDN, like A-Frame, so that 28 MB don't go into every deployment. */
export const ORT_WASM_URL = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort-wasm-simd-threaded.asyncify.wasm`;
