import * as ort from 'onnxruntime-web/webgpu';
import { BufferReader } from './buffer-reader';

/**
 * Where the model always leaves its result. With graph capture the runtime repeats the recorded commands,
 * so an output of its own, freed after the first run, may be gone in the next one.
 */
export class DepthOutput {
  readonly tensor: ort.Tensor;
  private readonly reader: BufferReader;

  constructor(
    device: GPUDevice,
    readonly width: number,
    readonly height: number,
    type: 'float16' | 'float32',
  ) {
    // Buffers are bound in blocks of 16 bytes.
    const size = Math.ceil((width * height * (type === 'float16' ? 2 : 4)) / 16) * 16;
    const buffer = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
    this.reader = new BufferReader(device, buffer, width * height, type);
    this.tensor = ort.Tensor.fromGpuBuffer(buffer, { dataType: type, dims: [1, height, width] });
  }

  read(): Promise<Float32Array> {
    return this.reader.read();
  }
}
