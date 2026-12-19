/** Things closer than this (the held guns) cover the visor; the world behind never does. */
const COVER_M = 1.2;

/** Changes the shader to draw the visor at its real place but depth-test it as if it were COVER_M away. */
export function pinDepth(vertexShader: string): string {
  const chunk = '#include <logdepthbuf_vertex>';
  if (!vertexShader.includes(chunk)) throw new Error('visor: unexpected vertex shader');
  return vertexShader.replace(
    chunk,
    `${chunk}
    vec4 cover = projectionMatrix * vec4(0.0, 0.0, -${COVER_M.toFixed(2)}, 1.0);
    gl_Position.z = cover.z / cover.w * gl_Position.w;
    #if defined(USE_LOGDEPTHBUF) || defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      vFragDepth = 1.0 + cover.w;
    #endif`
  );
}
