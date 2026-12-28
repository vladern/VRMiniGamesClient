import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ORT_VERSION } from './runtime.constants';

it('downloads the WebAssembly file of the installed runtime', () => {
  const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string> };
  expect(dependencies['onnxruntime-web']).toBe(ORT_VERSION);
});
