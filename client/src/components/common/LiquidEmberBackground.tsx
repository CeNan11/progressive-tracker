import React, { useEffect, useRef } from 'react';

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_velocity;
uniform float u_pointer_active;

// Smooth 2D simplex-style gradient hash & noise for silky liquid motion
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);

  float a = dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
  float b = dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  vec2 mouse = (u_mouse - 0.5) * vec2(aspect, 1.0);

  // Cursor-responsive liquid swirl & displacement
  vec2 toCursor = p - mouse;
  float dist = length(toCursor);
  float influence = exp(-dist * dist * 3.4) * u_pointer_active;

  // Swirl + directional velocity drag like silk/molten liquid
  float angle = influence * 1.15;
  float ca = cos(angle);
  float sa = sin(angle);
  vec2 warpedP = p;
  warpedP -= mouse;
  warpedP = mat2(ca, -sa, sa, ca) * warpedP;
  warpedP += mouse;
  warpedP -= u_velocity * influence * 0.45;

  float t = u_time * 0.22;

  // Two-stage domain warping for authentic fluid silk folds
  vec2 q = vec2(
    fbm(warpedP * 1.35 + vec2(t * 0.7, -t * 0.4)),
    fbm(warpedP * 1.35 + vec2(-t * 0.5 + 3.2, t * 0.6 + 1.4))
  );

  vec2 r = vec2(
    fbm(warpedP * 1.6 + 2.4 * q + vec2(t * 0.55 + 1.8, -t * 0.35 + 4.1)),
    fbm(warpedP * 1.6 + 2.4 * q + vec2(-t * 0.45 + 6.3, t * 0.5 + 2.7))
  );

  float f = fbm(warpedP * 1.45 + 2.1 * r);
  float liquid = clamp(f * 0.72 + 0.52, 0.0, 1.0);

  // Forge Obsidian -> Deep Burnt Copper -> Kinetic Ember -> Warm Amber Gold
  vec3 colObsidian = vec3(0.039, 0.043, 0.055); // #0A0B0E
  vec3 colCharcoal = vec3(0.075, 0.045, 0.038); // warm dark iron
  vec3 colCopper   = vec3(0.46, 0.13, 0.03);    // deep ember
  vec3 colEmber    = vec3(1.00, 0.353, 0.122);  // #FF5A1F
  vec3 colGold     = vec3(1.00, 0.62, 0.28);    // warm molten amber

  vec3 col = mix(colObsidian, colCharcoal, smoothstep(0.15, 0.52, liquid));
  col = mix(col, colCopper, smoothstep(0.42, 0.72, liquid + length(q) * 0.25));
  col = mix(col, colEmber, smoothstep(0.62, 0.88, liquid + r.x * 0.28));
  col = mix(col, colGold, smoothstep(0.84, 1.05, liquid + length(r) * 0.25));

  // Cursor luminous molten bloom
  float cursorGlow = exp(-dist * dist * 4.2) * u_pointer_active;
  col += mix(colEmber, colGold, 0.38) * cursorGlow * 0.38;

  // Keep overall brightness balanced so typography & frosted card stay crisp
  float vignette = 1.0 - smoothstep(0.35, 1.35, length(p * vec2(0.75, 1.0)));
  col = mix(colObsidian, col, 0.52 + 0.48 * vignette);

  // Subtle filmic grain to eliminate 8-bit gradient banding
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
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

    // Graceful Canvas2D liquid orb fallback if WebGL isn't available
    if (!gl) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let rafId = 0;
      let mx = 0.65;
      let my = 0.45;
      let tx = 0.65;
      let ty = 0.45;

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
      };
      resize();

      const onMove = (e: PointerEvent) => {
        tx = e.clientX / Math.max(window.innerWidth, 1);
        ty = e.clientY / Math.max(window.innerHeight, 1);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('resize', resize);

      const draw2D = (now: number) => {
        const t = now * 0.0005;
        mx += (tx - mx) * 0.07;
        my += (ty - my) * 0.07;

        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#0A0B0E';
        ctx.fillRect(0, 0, w, h);

        const blobs = [
          { x: w * (0.28 + Math.sin(t) * 0.12), y: h * (0.45 + Math.cos(t * 0.8) * 0.14), r: Math.max(w, h) * 0.45, c: 'rgba(255,90,31,0.28)' },
          { x: w * (0.72 + Math.cos(t * 0.9) * 0.12), y: h * (0.55 + Math.sin(t * 0.7) * 0.14), r: Math.max(w, h) * 0.48, c: 'rgba(230,68,14,0.24)' },
          { x: w * mx, y: h * my, r: Math.max(w, h) * 0.34, c: 'rgba(255,148,74,0.26)' },
        ];

        ctx.globalCompositeOperation = 'screen';
        for (const b of blobs) {
          const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
          g.addColorStop(0, b.c);
          g.addColorStop(1, 'rgba(10,11,14,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.globalCompositeOperation = 'source-over';

        if (!prefersReducedMotion) {
          rafId = requestAnimationFrame(draw2D);
        }
      };

      rafId = requestAnimationFrame(draw2D);
      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('pointermove', onMove);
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
    const uMouse = gl.getUniformLocation(program, 'u_mouse');
    const uVelocity = gl.getUniformLocation(program, 'u_velocity');
    const uPointerActive = gl.getUniformLocation(program, 'u_pointer_active');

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

    let targetX = 0.72;
    let targetY = 0.58;
    let currentX = 0.72;
    let currentY = 0.58;
    let velX = 0;
    let velY = 0;
    let pointerActive = 0.55;
    let targetPointerActive = 0.55;

    const handlePointerMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(window.innerWidth, 1);
      const ny = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
      targetX = nx;
      targetY = ny;
      targetPointerActive = 1.0;
    };

    const handlePointerLeave = () => {
      targetPointerActive = 0.45;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('resize', resize);

    let rafId = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      const elapsed = prefersReducedMotion ? 1.5 : (now - startTime) * 0.001;

      // Silky damped fluid inertia following the cursor
      const prevX = currentX;
      const prevY = currentY;
      currentX += (targetX - currentX) * 0.065;
      currentY += (targetY - currentY) * 0.065;

      const dx = (currentX - prevX) * 18.0;
      const dy = (currentY - prevY) * 18.0;
      velX = velX * 0.9 + dx * 0.1;
      velY = velY * 0.9 + dy * 0.1;
      pointerActive += (targetPointerActive - pointerActive) * 0.05;

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uMouse, currentX, currentY);
      gl.uniform2f(uVelocity, velX, velY);
      gl.uniform1f(uPointerActive, pointerActive);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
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
