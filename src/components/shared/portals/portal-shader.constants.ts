export const PORTAL_VERTEX = /* glsl */ `
  varying vec2 vAt;
  varying vec3 vEye;
  void main() {
    vAt = uv * 2.0 - 1.0;
    vec4 seen = modelViewMatrix * vec4( position, 1.0 );
    vec3 way = normalize( seen.xyz );
    vEye = vec3( dot( way, normalize( normalMatrix * vec3( 1, 0, 0 ) ) ), dot( way, normalize( normalMatrix * vec3( 0, 1, 0 ) ) ), - dot( way, normalize( normalMatrix * vec3( 0, 0, 1 ) ) ) );
    gl_Position = projectionMatrix * seen;
  }
`;

/** A round window with the cover of the game behind it. The cover moves with the eye, so it looks far away. */
export const PORTAL_FRAGMENT = /* glsl */ `
  uniform sampler2D cover;
  uniform vec3 color;
  uniform float time, lit, load, isReady, fade;
  varying vec2 vAt;
  varying vec3 vEye;
  void main() {
    float turn = atan( vAt.x, vAt.y );
    float edge = length( vAt ) - 0.86 + ( sin( turn * 5.0 + time * 2.0 ) + sin( turn * 9.0 - time * 3.0 ) ) * 0.008;
    vec2 far = vAt * 0.88 + vEye.xy / max( vEye.z, 0.25 ) * 0.3;
    vec2 at = clamp( vec2( 0.5 + far.x * 0.28125, 0.5 + far.y * 0.5 ), 0.005, 0.995 );
    vec3 world = mix( color * 0.12, texture2D( cover, at ).rgb, isReady ) * ( 0.8 + 0.35 * lit ) * mix( 0.35, 1.0, smoothstep( 0.0, -0.22, edge ) );
    float rim = exp( -abs( edge ) * mix( 36.0, 26.0, lit ) );
    float part = load > 0.0 ? mix( 0.2, 1.6, step( turn / 6.28318 + 0.5, load ) ) : 1.0;
    vec3 glow = mix( color, vec3( 1.0 ), 0.55 * exp( -abs( edge ) * 90.0 ) ) * rim * ( 1.1 + lit * 0.9 ) * part;
    float inside = step( edge, 0.0 );
    float alpha = max( inside, min( 1.0, rim * 1.2 ) ) * fade;
    if ( alpha < 0.01 ) discard;
    gl_FragColor = vec4( world * inside + glow, alpha );
    #include <colorspace_fragment>
  }
`;
