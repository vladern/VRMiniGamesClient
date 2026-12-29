import type { PictureArea } from '../../domain/picture-area.types';

const shader = (half: boolean): string => /* wgsl */ `
@group(0) @binding(0) var frame: texture_external;
@group(0) @binding(1) var linear: sampler;
@group(0) @binding(2) var<storage, read_write> tensor: array<${half ? 'u32' : 'f32'}>;
@group(0) @binding(3) var<uniform> area: vec4f;
override WIDTH: u32;
override HEIGHT: u32;
const MEAN = vec3f(0.485, 0.456, 0.406);
const DEVIATION = vec3f(0.229, 0.224, 0.225);

fn pixel(x: u32, y: u32) -> vec3f {
  var sum = vec3f(0.0);
  for (var j = 0u; j < 3u; j++) {
    for (var i = 0u; i < 3u; i++) {
      let spot = (vec2f(f32(x), f32(y)) + (vec2f(f32(i), f32(j)) + 0.5) / 3.0) / vec2f(f32(WIDTH), f32(HEIGHT));
      sum += textureSampleBaseClampToEdge(frame, linear, area.xy + spot * area.zw).rgb;
    }
  }
  return (sum / 9.0 - MEAN) / DEVIATION;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  ${
    half
      ? `let x = id.x * 2u;
  if (x >= WIDTH || id.y >= HEIGHT) { return; }
  let a = pixel(x, id.y);
  let b = pixel(x + 1u, id.y);
  for (var c = 0u; c < 3u; c++) {
    tensor[(c * WIDTH * HEIGHT + id.y * WIDTH + x) / 2u] = pack2x16float(vec2f(a[c], b[c]));
  }`
      : `if (id.x >= WIDTH || id.y >= HEIGHT) { return; }
  let a = pixel(id.x, id.y);
  for (var c = 0u; c < 3u; c++) { tensor[c * WIDTH * HEIGHT + id.y * WIDTH + id.x] = a[c]; }`
  }
}`;

/** Shrinks a video frame and writes it as the model's input tensor without leaving the GPU. */
export class FramePreprocessor {
  readonly buffer: GPUBuffer;
  private readonly pipeline: GPUComputePipeline;
  private readonly sampler: GPUSampler;
  private readonly area: GPUBuffer;
  private readonly groups: [number, number];

  /** `width` must be even: with half floats two pixels share a word. Multiples of 14 always are. */
  constructor(private readonly device: GPUDevice, width: number, height: number, half: boolean) {
    this.buffer = device.createBuffer({
      size: width * height * 3 * (half ? 2 : 4),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    });
    this.area = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module: device.createShaderModule({ code: shader(half) }), entryPoint: 'main', constants: { WIDTH: width, HEIGHT: height } },
    });
    this.groups = [Math.ceil(width / (half ? 16 : 8)), Math.ceil(height / 8)];
  }

  /** `area` is the part of the frame to look at. */
  run(frame: VideoFrame, { left, top, width, height }: PictureArea): void {
    const { device, pipeline } = this;
    device.queue.writeBuffer(this.area, 0, new Float32Array([left, top, width, height]));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: device.importExternalTexture({ source: frame }) },
          { binding: 1, resource: this.sampler },
          { binding: 2, resource: { buffer: this.buffer } },
          { binding: 3, resource: { buffer: this.area } },
        ],
      }),
    );
    pass.dispatchWorkgroups(...this.groups);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
}
