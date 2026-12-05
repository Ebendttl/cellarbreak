// A Kuwahara filter as a postprocessing Effect: each pixel takes the mean of
// the least-varied of its four neighbouring quadrants. Edges stay crisp, flat
// areas turn into brush-like patches, and the photoscanned props read as one
// painted set. Cost scales with radius²; it only runs when a frame renders.
import { forwardRef, useMemo } from 'react';
import { Effect } from 'postprocessing';
import { Uniform } from 'three';

const fragment = /* glsl */ `
uniform float radius;
uniform float strength;
uniform vec2 texel;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 mean[4];
  vec3 sigma[4];
  for (int k = 0; k < 4; k++) { mean[k] = vec3(0.0); sigma[k] = vec3(0.0); }
  vec2 offs[4];
  offs[0] = vec2(-radius, -radius); offs[1] = vec2(0.0, -radius);
  offs[2] = vec2(-radius, 0.0);     offs[3] = vec2(0.0, 0.0);
  float n = (radius + 1.0) * (radius + 1.0);
  for (int k = 0; k < 4; k++) {
    for (float j = 0.0; j <= 4.0; j++) {
      if (j > radius) break;
      for (float i = 0.0; i <= 4.0; i++) {
        if (i > radius) break;
        vec3 c = texture2D(inputBuffer, uv + (offs[k] + vec2(i, j)) * texel).rgb;
        mean[k] += c;
        sigma[k] += c * c;
      }
    }
  }
  float best = 1e9;
  vec3 col = inputColor.rgb;
  for (int k = 0; k < 4; k++) {
    vec3 m = mean[k] / n;
    vec3 s = abs(sigma[k] / n - m * m);
    float v = s.r + s.g + s.b;
    if (v < best) { best = v; col = m; }
  }
  // Blend toward the source so the brush look stays soft rather than blocky.
  outputColor = vec4(mix(inputColor.rgb, col, strength), inputColor.a);
}
`;

class KuwaharaEffect extends Effect {
  constructor(radius: number) {
    super('KuwaharaEffect', fragment, {
      uniforms: new Map<string, Uniform>([
        ['radius', new Uniform(radius)],
        ['strength', new Uniform(0.65)],
        ['texel', new Uniform([1 / 1024, 1 / 1024])],
      ]),
    });
  }
  setSize(width: number, height: number) {
    this.uniforms.get('texel')!.value = [1 / width, 1 / height];
  }
}

export const Painterly = forwardRef<KuwaharaEffect, { radius?: number }>(function Painterly({ radius = 2 }, ref) {
  const effect = useMemo(() => new KuwaharaEffect(radius), [radius]);
  return <primitive ref={ref} object={effect} dispose={null} />;
});
