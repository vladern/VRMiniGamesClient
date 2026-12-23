/** Added to the vertex shader of a Lambert material: the way the view bounces on the surface. Exact on flat faces, and free per pixel. */
export const BOUNCE_VERTEX = /* glsl */ `
  #include <project_vertex>
  vec3 coatNormal = normalize( mat3( modelMatrix ) * normal );
  vec3 coatView = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz - cameraPosition;
  vBounce = reflect( coatView, coatNormal );
`;

/** The same, but the reflection itself is read for each corner: coarser, and one texture less per pixel. */
export const CORNER_BOUNCE_VERTEX = /* glsl */ `
  ${BOUNCE_VERTEX}
  vBounce = textureLod( mirror, vBounce, 0.0 ).rgb;
`;

/** Metal mirrors the lights of the room with its own color, takes little direct light and shows a wide glint of each distant lamp. */
export const METAL_FRAGMENT = /* glsl */ `
  vec3 glint = vec3( 0.0 );
  #if NUM_DIR_LIGHTS > 0
    vec3 toEye = normalize( vViewPosition );
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
      glint += directionalLights[ i ].color * pow( max( dot( normal, normalize( directionalLights[ i ].direction + toEye ) ), 0.0 ), 28.0 );
    }
    #pragma unroll_loop_end
  #endif
  outgoingLight = diffuseColor.rgb * ( outgoingLight / max( diffuseColor.rgb, vec3( 0.001 ) ) * 0.25 + textureCube( mirror, vBounce ).rgb * shine + glint * 2.2 );
`;

/** Metal in the dark, without lamps: only what it mirrors. */
export const DIM_METAL_FRAGMENT = /* glsl */ `
  outgoingLight = diffuseColor.rgb * ( 0.2 + vBounce * shine );
`;

/** The wet floor only shines at a low angle, more where the water is (where it lets more through). */
export const WET_FRAGMENT = /* glsl */ `
  float graze = 1.0 - clamp( normalize( vBounce ).y, 0.0, 1.0 );
  graze *= graze;
  outgoingLight += textureCube( mirror, vBounce ).rgb * shine * graze * graze * ( 1.1 - diffuseColor.a ) * 0.35;
`;
