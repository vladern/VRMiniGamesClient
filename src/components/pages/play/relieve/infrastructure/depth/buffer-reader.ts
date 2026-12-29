/** Brings the numbers of a GPU buffer to the CPU. One reading at a time. */
export class BufferReader {
  private readonly copy: GPUBuffer;

  constructor(
    private readonly device: GPUDevice,
    private readonly buffer: GPUBuffer,
    private readonly count: number,
    private readonly type: 'float16' | 'float32',
  ) {
    this.copy = device.createBuffer({ size: buffer.size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  }

  async read(): Promise<Float32Array> {
    const encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(this.buffer, 0, this.copy, 0, this.copy.size);
    this.device.queue.submit([encoder.finish()]);
    await this.copy.mapAsync(GPUMapMode.READ);
    const bytes = this.copy.getMappedRange();
    const values = Float32Array.from(this.type === 'float16' ? new Float16Array(bytes, 0, this.count) : new Float32Array(bytes, 0, this.count));
    this.copy.unmap();
    return values;
  }
}
