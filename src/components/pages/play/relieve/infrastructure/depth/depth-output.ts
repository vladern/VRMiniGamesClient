import * as ort from 'onnxruntime-web/webgpu';

/**
 * Where the model always leaves its result. With graph capture the runtime repeats the recorded commands,
 * so an output of its own, freed after the first run, may be gone in the next one.
 */
export class DepthOutput {
  readonly tensor: ort.Tensor;
  private readonly buffer: GPUBuffer;
  private readonly copy: GPUBuffer;

  constructor(
    private readonly device: GPUDevice,
    readonly width: number,
    readonly height: number,
    private readonly type: 'float16' | 'float32',
  ) {
    // Buffers are bound in blocks of 16 bytes.
    const size = Math.ceil((width * height * (type === 'float16' ? 2 : 4)) / 16) * 16;
    this.buffer = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
    this.copy = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    this.tensor = ort.Tensor.fromGpuBuffer(this.buffer, { dataType: type, dims: [1, height, width] });
  }

  async read(): Promise<Float32Array> {
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(this.buffer, 0, this.copy, 0, this.copy.size);
    this.device.queue.submit([encoder.finish()]);
    await this.copy.mapAsync(GPUMapMode.READ);
    const bytes = this.copy.getMappedRange();
    const count = this.width * this.height;
    const values = Float32Array.from(this.type === 'float16' ? new Float16Array(bytes, 0, count) : new Float32Array(bytes, 0, count));
    this.copy.unmap();
    return values;
  }
}
