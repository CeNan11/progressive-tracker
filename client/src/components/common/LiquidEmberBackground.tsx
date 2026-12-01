import React, { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Continuous, uniform diagonal ember gradient — mathematically guaranteed to never fade out or go blank
const FRAGMENT_SHADER = `
precision highp float;

varying vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_time;

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

  // Steady, uniform diagonal drift (never stalls, never resets)
  float t = u_time * 0.32;

  // Normalized diagonal coordinate across the viewport (~[-1.0, +1.0])
  float diag = p.x * 0.68 + p.y * 0.55;
  float cross = p.x * 0.35 - p.y * 0.62;

  // Two smooth phase-offset traveling bands whose wavelength fits inside the viewport,
  // so as one crest exits, the next is always visibly gliding across the screen.
  float bandA = sin(diag * 3.2 - t + sin(cross * 1.4 - t * 0.35) * 0.25) * 0.5 + 0.5;
  float bandB = sin(diag * 3.2 - t + 3.14159) * 0.5 + 0.5;

  // Permanent diagonal depth floor + continuously conserved moving crest
  float baseSlope = clamp((uv.x * 0.6 + (1.0 - uv.y) * 0.4), 0.0, 1.0);
  float crest = max(pow(bandA, 1.35), pow(bandB, 2.2) * 0.52);
  float flow = clamp(baseSlope * 0.32 + crest * 0.78, 0.0, 1.0);

  // Forge Obsidian -> Warm Iron -> Burnt Copper -> Smooth Kinetic Ember
  vec3 colObsidian = vec3(0.043, 0.045, 0.058); // #0B0C0F
  vec3 colDeepWarm = vec3(0.14, 0.052, 0.028);  // warm dark iron
  vec3 colCopper   = vec3(0.42, 0.125, 0.032);  // rich burnt copper
  vec3 colEmber    = vec3(0.96, 0.34, 0.115);   // #F5571D smooth ember

  vec3 col = mix(colObsidian, colDeepWarm, smoothstep(0.05, 0.48, flow));
  col = mix(col, colCopper, smoothstep(0.38, 0.78, flow));
  col = mix(col, colEmber, smoothstep(0.70, 1.0, flow) * 0.72);

  // Gentle vignette keeping edges rich without extinguishing the gradient
  float vignette = 1.0 - smoothstep(0.65, 1.65, length(p * vec2(0.62, 0.88)));
  col = mix(colObsidian, col, 0.62 + 0.38 * vignette);

  // Subtle dither to keep dark gradients silky smooth
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
  col += grain;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export const LiquidEmberBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const gl =
      (canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) as
        | WebGLRenderingContext
        | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    // Smooth Canvas2D fallback if WebGL isn't available
    if (!gl) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let rafId = 0;
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
      };
      resize();
      window.addEventListener('resize', resize);

      const draw2D = (now: number) => {
        const t = now * 0.0003;
        const w = canvas.width;
        const h = canvas.height;
        const shift = Math.sin(t) * 0.2;
        const g = ctx.createLinearGradient(w * (0.1 + shift), 0, w * (0.9 + shift), h);
        g.addColorStop(0, '#0A0B0E');
        g.addColorStop(0.5, '#2A0E07');
        g.addColorStop(0.82, '#6A210B');
        g.addColorStop(1, '#0A0B0E');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        if (!prefersReducedMotion) {
          rafId = requestAnimationFrame(draw2D);
        }
      };

      rafId = requestAnimationFrame(draw2D);
      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }

    const compileShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.floor(window.innerWidth * dpr));
      const height = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      const elapsed = prefersReducedMotion ? 1.2 : (now - startTime) * 0.001;
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 w-full h-full z-0"
    />
  );
};
