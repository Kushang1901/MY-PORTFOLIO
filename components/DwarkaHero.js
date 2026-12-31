"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./DwarkaHero.module.css";

const IMAGE_SRC = "/Dwarka%20Sunset%20with%20Trident%20and%20Temple.png";
const IMG_W = 1753;
const IMG_H = 897;
const IMG_ASPECT = IMG_W / IMG_H;

// Normalized top-left image UV coordinates (measured from 1753x897 PNG)
const FLAG_POLE_U = 0.8435;
const FLAG_TOP_V = 0.178;
const FLAG_BOTTOM_V = 0.236;
const FLAG_LENGTH_U = 0.056;

const VERTEX_SHADER = `
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main() {
    v_uv = a_pos * 0.5 + 0.5;
    // Flip Y so UV (0,0) is top-left to match image coordinates
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;
  varying vec2 v_uv;

  uniform sampler2D u_tex;
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform float u_imgAspect;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // Responsive object-fit: cover mapping
  // Desktop centers at 0.50; portrait mobile shifts focus right (~0.78) so the temple, spire & waving flag sit behind hero!
  vec2 screenToImage(vec2 sUv, vec2 res, float imgAspect) {
    float screenAspect = res.x / max(res.y, 1.0);
    vec2 scale = vec2(1.0);
    if (screenAspect > imgAspect) {
      scale.y = imgAspect / screenAspect;
    } else {
      scale.x = screenAspect / imgAspect;
    }
    float focusX = mix(0.78, 0.50, smoothstep(0.65, 1.55, screenAspect));
    // Clamp so left/right edges never show out-of-bounds stretching
    float halfW = scale.x * 0.5;
    focusX = clamp(focusX, halfW, 1.0 - halfW);
    return (sUv - 0.5) * scale + vec2(focusX, 0.5);
  }

  float ellipseMask(vec2 p, vec2 center, vec2 radii, float feather) {
    vec2 d = (p - center) / radii;
    float dist = length(d);
    return 1.0 - smoothstep(1.0 - feather, 1.0 + feather, dist);
  }

  // Cleanly paint out only the static saffron flag (sky is already bird-free!)
  vec3 sampleCleanScene(vec2 uv) {
    vec3 col = texture2D(u_tex, clamp(uv, 0.001, 0.999)).rgb;

    vec2 flagBoxMin = vec2(0.8445, 0.171);
    vec2 flagBoxMax = vec2(0.908, 0.268);
    if (uv.x > flagBoxMin.x - 0.006 && uv.x < flagBoxMax.x + 0.010 &&
        uv.y > flagBoxMin.y - 0.008 && uv.y < flagBoxMax.y + 0.010) {
      float mx = smoothstep(flagBoxMin.x - 0.005, flagBoxMin.x + 0.003, uv.x)
               * (1.0 - smoothstep(flagBoxMax.x - 0.004, flagBoxMax.x + 0.008, uv.x));
      float my = smoothstep(flagBoxMin.y - 0.006, flagBoxMin.y + 0.005, uv.y)
               * (1.0 - smoothstep(flagBoxMax.y - 0.005, flagBoxMax.y + 0.008, uv.y));
      float t = clamp((uv.x - flagBoxMin.x) / (flagBoxMax.x - flagBoxMin.x), 0.0, 1.0);
      vec3 skyLeft = texture2D(u_tex, vec2(flagBoxMin.x - 0.022, uv.y)).rgb;
      vec3 skyRight = texture2D(u_tex, vec2(flagBoxMax.x + 0.018, uv.y)).rgb;
      vec3 skyFill = mix(skyLeft, skyRight, t);
      float isFlagHue = smoothstep(0.08, 0.28, col.r - col.b) * smoothstep(0.05, 0.22, col.r - col.g);
      float mask = clamp(mx * my * max(isFlagHue, 0.85), 0.0, 1.0);
      col = mix(col, skyFill, mask);
    }

    return col;
  }

  // Smooth multi-octave FBM for organic foam lacing & natural wave warping (zero grid lines!)
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  // Exact ocean mask matching 1753x897 Dwarka Sunset with Trident and Temple.png
  // Water flows flush against the Om stone & every boulder with ZERO static diagonal wedge!
  float getWaterMask(vec2 uv) {
    float horizonY = 0.735;
    horizonY = mix(horizonY, 0.748, smoothstep(0.56, 0.64, uv.x));
    horizonY = mix(horizonY, 0.732, smoothstep(0.85, 0.94, uv.x));

    float belowHorizon = smoothstep(horizonY - 0.004, horizonY + 0.012, uv.y);

    // Keep lighthouse base rock crisp
    float wallExclude = ellipseMask(uv, vec2(0.64, 0.722), vec2(0.055, 0.028), 0.38);

    // Tight foreground boulder base curve (stays strictly INSIDE the dark lower rocks)
    float lowerRocks = mix(0.875, 0.915, smoothstep(0.10, 0.24, uv.x));
    lowerRocks = mix(lowerRocks, 0.955, smoothstep(0.24, 0.38, uv.x));
    lowerRocks = mix(lowerRocks, 1.06, smoothstep(0.38, 0.49, uv.x));
    float rockBaseExclude = smoothstep(lowerRocks + 0.012, lowerRocks - 0.012, uv.y);

    // Tight color-aware sandstone/rock protection so animated waves kiss the exact edge of the Om stone & boulders
    vec3 origCol = texture2D(u_tex, clamp(uv, 0.001, 0.999)).rgb;
    float isLeftRockZone = 1.0 - smoothstep(0.42, 0.52, uv.x);
    float warmRock = smoothstep(0.005, 0.065, origCol.r - origCol.b) * isLeftRockZone * smoothstep(0.732, 0.750, uv.y);
    // Protect very dark shadowed face of the left Om boulder & lower rocks
    float lum = dot(origCol, vec3(0.299, 0.587, 0.114));
    float darkBoulder = (1.0 - smoothstep(0.06, 0.14, lum)) * (1.0 - smoothstep(0.32, 0.46, uv.x)) * smoothstep(0.76, 0.80, uv.y);

    float mask = belowHorizon * rockBaseExclude * (1.0 - wallExclude) * (1.0 - warmRock) * (1.0 - darkBoulder);
    return clamp(mask, 0.0, 1.0);
  }

  // Smooth C∞ differentiable organic wave octave (ZERO abs() creases or straight grid lines!)
  float seaOctave(vec2 uv, float choppy) {
    float n1 = noise(uv * 1.15);
    float n2 = noise(uv * 1.15 + vec2(4.3, 2.9));
    uv += (vec2(n1, n2) - 0.5) * 1.65;
    float wx = 0.5 + 0.5 * sin(uv.x);
    float wy = 0.5 + 0.5 * cos(uv.y);
    float wave = mix(wx * wy, (wx + wy) * 0.5, 0.55);
    return pow(clamp(wave, 0.0, 1.0), choppy);
  }

  // True 3D procedural ocean heightfield flowing diagonally LEFT-BACK -> RIGHT-FRONT
  float seaHeight(vec2 p, float time) {
    float freq = 0.28;
    float amp = 0.65;
    float choppy = 1.65;

    // Diagonal wave propagation direction: back-left -> front-right
    vec2 drift = vec2(-0.56, -0.83) * time * 1.05;
    vec2 uv = p;
    uv.x *= 0.80;

    mat2 octaveM = mat2(1.48, 1.24, -1.24, 1.48);

    float h = 0.0;
    for (int i = 0; i < 5; i++) {
      float d = seaOctave((uv + drift) * freq, choppy);
      d += seaOctave((uv - drift * 0.38 + vec2(7.1, 3.4)) * freq * 1.12, choppy);
      h += d * amp;
      uv *= octaveM;
      freq *= 1.82;
      amp *= 0.30;
      choppy = mix(choppy, 1.0, 0.25);
      drift *= 1.16;
    }
    return h;
  }

  // Compute crisp, sculpted 3D ocean surface normal
  vec3 seaNormal(vec2 p, float eps, float time) {
    float hL = seaHeight(p - vec2(eps, 0.0), time);
    float hR = seaHeight(p + vec2(eps, 0.0), time);
    float hD = seaHeight(p - vec2(0.0, eps), time);
    float hU = seaHeight(p + vec2(0.0, eps), time);
    return normalize(vec3(hL - hR, 2.0 * eps * 0.56, hD - hU));
  }

  void main() {
    vec2 uv = screenToImage(v_uv, u_resolution, u_imgAspect);
    vec2 clampedUv = clamp(uv, 0.001, 0.999);

    float waterMask = getWaterMask(clampedUv);
    vec3 sceneCol = sampleCleanScene(clampedUv);

    if (waterMask > 0.001) {
      float horizonY = 0.735;
      float depth = clamp((clampedUv.y - horizonY) / (1.0 - horizonY), 0.001, 1.0);

      // Perspective 3D sea plane coordinates flowing naturally from LEFT-BACK -> RIGHT-FRONT
      float perspZ = 1.6 / (0.14 + depth * 0.86);
      vec2 worldP = vec2((clampedUv.x - 0.5) * perspZ * 6.4, perspZ * 4.8);

      float t = u_time;
      float h = seaHeight(worldP, t);
      float eps = 0.055 + 0.045 * (1.0 - depth);
      vec3 N = seaNormal(worldP, eps, t);

      vec3 V = normalize(vec3((clampedUv.x - 0.5) * 0.75, 0.25 + depth * 0.42, 1.0));
      vec3 sunDir = normalize(vec3(0.72, 0.18, -0.68));

      // Crisp Fresnel sky & temple reflection
      float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.2);
      fresnel = clamp(fresnel * 1.12 + 0.06, 0.0, 0.90);

      float reflY = horizonY - (depth * 0.36 + max(0.0, N.z) * 0.09 + abs(N.x) * 0.03);
      float reflX = clampedUv.x + N.x * (0.048 + depth * 0.038);
      vec2 reflUv = vec2(clamp(reflX, 0.01, 0.99), clamp(reflY, 0.06, horizonY - 0.008));
      vec3 reflectedSky = sampleCleanScene(reflUv);

      // Deep sculpted Arabian Sea color palette matching the sunset artwork
      vec3 troughCol = vec3(0.014, 0.068, 0.148);
      vec3 midSea = vec3(0.032, 0.168, 0.278);
      vec3 crestTeal = vec3(0.078, 0.365, 0.425);

      float waveCrest = smoothstep(0.50, 1.02, h);
      float slopeShade = clamp(dot(N, vec3(0.0, 1.0, 0.0)) * 0.65 + 0.25, 0.0, 1.0);
      float sss = pow(clamp(dot(N, sunDir) * 0.5 + 0.5, 0.0, 1.0), 2.2) * waveCrest;

      vec3 waterBody = mix(troughCol, midSea, slopeShade);
      waterBody = mix(waterBody, crestTeal, sss * 0.8 + waveCrest * 0.34);

      vec3 oceanColor = mix(waterBody, reflectedSky * vec3(0.92, 0.90, 0.98), fresnel * 0.72);

      // Warm golden sun glints dancing across rolling wave ridges
      vec3 H = normalize(sunDir + V);
      float specBroad = pow(max(0.0, dot(N, H)), 16.0);
      float specSharp = pow(max(0.0, dot(N, H)), 82.0);
      vec3 sunCol = vec3(1.0, 0.75, 0.36);

      float templeGlintMask = exp(-pow((clampedUv.x - 0.65) / 0.16, 2.0));
      oceanColor += sunCol * (specBroad * 0.32 + specSharp * 0.78) * (0.35 + 0.65 * templeGlintMask);

      // Organic lacy white foam ONLY from soft warped FBM (zero straight stripes!)
      vec2 foamDrift = vec2(-0.56, -0.83) * t * 0.68;
      float f1 = fbm(worldP * 1.15 + foamDrift);
      float f2 = fbm(worldP * 2.65 + foamDrift * 1.45 + vec2(3.7, 1.9));
      float lace = smoothstep(0.42, 0.84, f1 * 0.6 + f2 * 0.4);

      // Foam forms softly on organic rolling wave peaks
      float crestFoam = smoothstep(0.62, 1.08, h) * lace;

      // Extra lush organic white-water surf near the right-side breaking zone
      float surfZone = smoothstep(0.44, 0.86, clampedUv.x) * smoothstep(0.76, 0.95, clampedUv.y);
      float surfFoam = smoothstep(0.32, 0.82, h * 0.72 + f1 * 0.48) * lace * surfZone;

      // Soft horizon atmospheric blend
      float horizonBlend = 1.0 - smoothstep(0.0, 0.11, depth);
      vec3 horizonHaze = mix(reflectedSky, vec3(0.36, 0.35, 0.48), 0.22);
      oceanColor = mix(oceanColor, horizonHaze, horizonBlend * 0.64);

      vec3 foamCol = mix(vec3(0.84, 0.90, 0.97), vec3(1.0, 0.92, 0.82), templeGlintMask * 0.55);
      oceanColor = mix(oceanColor, foamCol, clamp(crestFoam * 0.58 + surfFoam * 0.72, 0.0, 0.86));

      float edgeShadow = smoothstep(0.0, 0.30, waterMask);
      oceanColor *= (0.78 + 0.22 * edgeShadow);

      sceneCol = mix(sceneCol, oceanColor, waterMask);
    }

    // Subtle warm sky glow behind the temple spire & sunset clouds
    float sunGlow = exp(-pow(length((clampedUv - vec2(0.91, 0.42)) * vec2(1.0, 1.8)) / 0.26, 2.0));
    sceneCol += vec3(1.0, 0.62, 0.24) * sunGlow * (0.025 + 0.015 * sin(u_time * 0.45));

    // Gentle dusk scrim for crisp headline legibility (stronger vertical wash on mobile over temple)
    float screenAspect = u_resolution.x / max(u_resolution.y, 1.0);
    float isMobile = 1.0 - smoothstep(0.65, 1.15, screenAspect);
    float leftScrim = 1.0 - smoothstep(0.02, 0.60, v_uv.x);
    vec3 scrimColor = vec3(0.055, 0.088, 0.185);
    sceneCol = mix(sceneCol, scrimColor, leftScrim * (0.60 * (1.0 - isMobile)));
    // Balanced mobile overlay so temple & waving flag glow warmly behind readable crisp text
    float mobScrim = isMobile * (0.38 + 0.16 * smoothstep(0.15, 0.68, v_uv.y));
    sceneCol = mix(sceneCol, scrimColor, mobScrim);

    // Soft bottom edge blend into page background
    float botScrim = smoothstep(0.92, 1.0, v_uv.y);
    sceneCol = mix(sceneCol, vec3(0.045, 0.08, 0.16), botScrim * 0.42);

    gl_FragColor = vec4(sceneCol, 1.0);
  }
`;

// Helper: offscreen canvas texture of the Dwarkadhish saffron flag with Om symbol
function createFlagTextureCanvas() {
  const w = 260;
  const h = 150;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(w * 0.45, h * 0.18, w - 2, h * 0.48);
  ctx.quadraticCurveTo(w * 0.48, h * 0.72, 0, h - 2);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, w, h * 0.6);
  grad.addColorStop(0, "#d93f0b");
  grad.addColorStop(0.32, "#f05a14");
  grad.addColorStop(0.7, "#ff6e1f");
  grad.addColorStop(1, "#e2470f");
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 198, 92, 0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = "#ffdfa0";
  ctx.shadowColor = "rgba(120, 20, 0, 0.45)";
  ctx.shadowBlur = 4;
  ctx.font = "bold 56px 'Noto Sans Devanagari', 'Nirmala UI', 'Mangal', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ॐ", w * 0.25, h * 0.52);
  ctx.restore();

  return c;
}

export default function DwarkaHero({ onReady }) {
  const containerRef = useRef(null);
  const glCanvasRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!container || !glCanvas || !overlayCanvas) return;

    let rafId = null;
    let disposed = false;

    const imageToScreen = (u, v, width, height) => {
      const screenAspect = width / Math.max(height, 1);
      let scaleX = 1;
      let scaleY = 1;
      if (screenAspect > IMG_ASPECT) {
        scaleY = IMG_ASPECT / screenAspect;
      } else {
        scaleX = screenAspect / IMG_ASPECT;
      }

      // Match shader smoothstep(0.65, 1.55, screenAspect) -> focusX 0.78 on mobile, ~0.58 at 1024x768, 0.50 on desktop
      const t = Math.max(0, Math.min(1, (screenAspect - 0.65) / (1.55 - 0.65)));
      const s = t * t * (3 - 2 * t);
      let focusX = 0.78 + (0.50 - 0.78) * s;
      const halfW = scaleX * 0.5;
      focusX = Math.max(halfW, Math.min(1.0 - halfW, focusX));

      const sU = (u - focusX) / scaleX + 0.5;
      const sV = (v - 0.5) / scaleY + 0.5;
      return {
        x: sU * width,
        y: sV * height,
      };
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));

      glCanvas.width = Math.round(w * dpr);
      glCanvas.height = Math.round(h * dpr);
      glCanvas.style.width = `${w}px`;
      glCanvas.style.height = `${h}px`;

      overlayCanvas.width = Math.round(w * dpr);
      overlayCanvas.height = Math.round(h * dpr);
      overlayCanvas.style.width = `${w}px`;
      overlayCanvas.style.height = `${h}px`;
    };
    resize();
    window.addEventListener("resize", resize);

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        if (!disposed) resize();
      });
      resizeObserver.observe(container);
    }

    const gl =
      glCanvas.getContext("webgl", {
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      }) || glCanvas.getContext("experimental-webgl");

    let program = null;
    let uTime = null;
    let uRes = null;
    let uImgAspect = null;
    let texture = null;
    let textureLoaded = false;
    let contextLost = false;
    let loadedImg = null;
    let retryCount = 0;
    let retryTimer = null;

    const compileShader = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error("Shader compile error:", gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const uploadTexture = (imgEl) => {
      if (!gl || !imgEl || disposed || contextLost) return;
      if (!texture) {
        texture = gl.createTexture();
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imgEl);
      textureLoaded = true;
    };

    const initGLProgram = () => {
      if (!gl || disposed) return false;
      const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vs || !fs) return false;

      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error("Program link error:", gl.getProgramInfoLog(program));
        return false;
      }

      gl.useProgram(program);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const aPos = gl.getAttribLocation(program, "a_pos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      uTime = gl.getUniformLocation(program, "u_time");
      uRes = gl.getUniformLocation(program, "u_resolution");
      uImgAspect = gl.getUniformLocation(program, "u_imgAspect");
      texture = gl.createTexture();
      return true;
    };

    const handleContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      textureLoaded = false;
    };

    const handleContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      if (initGLProgram() && loadedImg) {
        uploadTexture(loadedImg);
      }
    };

    const loadHeroImage = () => {
      if (disposed) return;
      const img = new Image();
      img.onload = () => {
        if (disposed) return;
        loadedImg = img;
        uploadTexture(img);
        if (onReady) onReady();
      };
      img.onerror = () => {
        if (disposed) return;
        if (retryCount < 2) {
          retryCount += 1;
          retryTimer = setTimeout(loadHeroImage, 250);
        } else {
          setWebglFailed(true);
        }
      };
      img.src = IMAGE_SRC;
    };

    if (gl) {
      glCanvas.addEventListener("webglcontextlost", handleContextLost, false);
      glCanvas.addEventListener("webglcontextrestored", handleContextRestored, false);

      if (initGLProgram()) {
        loadHeroImage();
      } else {
        setWebglFailed(true);
      }
    } else {
      setWebglFailed(true);
    }

    const ctx = overlayCanvas.getContext("2d");
    const flagTex = createFlagTextureCanvas();
    const flagScratch = document.createElement("canvas");
    const flagScratchCtx = flagScratch.getContext("2d");

    // Natural flock of dynamic seabirds soaring across the clean twilight sunset sky
    const birds = [
      { u: 0.60, v: 0.28, speed: 0.0115, size: 1.15, phase: 0.0, flapFreq: 5.0, bank: -0.06, glideBias: 0.35 },
      { u: 0.65, v: 0.32, speed: 0.0098, size: 0.96, phase: 1.7, flapFreq: 5.5, bank: 0.04, glideBias: 0.45 },
      { u: 0.56, v: 0.34, speed: 0.0128, size: 0.88, phase: 3.1, flapFreq: 5.8, bank: -0.03, glideBias: 0.28 },
      { u: 0.63, v: 0.38, speed: 0.0085, size: 0.82, phase: 4.5, flapFreq: 4.9, bank: 0.05, glideBias: 0.52 },
      { u: 0.50, v: 0.25, speed: 0.0074, size: 0.68, phase: 2.3, flapFreq: 6.3, bank: -0.02, glideBias: 0.40 },
      { u: 0.72, v: 0.24, speed: 0.0068, size: 0.62, phase: 5.1, flapFreq: 6.0, bank: 0.03, glideBias: 0.48 },
      { u: 0.46, v: 0.30, speed: 0.0092, size: 0.76, phase: 0.9, flapFreq: 5.4, bank: -0.04, glideBias: 0.38 },
      { u: 0.54, v: 0.20, speed: 0.0080, size: 0.58, phase: 3.7, flapFreq: 6.6, bank: 0.02, glideBias: 0.50 },
      { u: 0.68, v: 0.21, speed: 0.0104, size: 0.70, phase: 2.8, flapFreq: 5.9, bank: -0.05, glideBias: 0.42 },
      { u: 0.76, v: 0.30, speed: 0.0076, size: 0.54, phase: 5.7, flapFreq: 6.4, bank: 0.03, glideBias: 0.46 },
    ];

    const drawBird = (x, y, scale, flap, bank, opacity) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(bank);
      ctx.scale(scale, scale);

      const wingSpan = 14.5;
      const lift = flap * 7.8;
      const innerLift = flap * 4.0;

      ctx.strokeStyle = `rgba(20, 16, 26, ${opacity})`;
      ctx.fillStyle = `rgba(20, 16, 26, ${opacity * 0.96})`;
      ctx.lineWidth = 1.9;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.beginPath();
      ctx.ellipse(0, 0, 3.0, 1.05, 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-1, -0.2);
      ctx.quadraticCurveTo(-wingSpan * 0.42, -innerLift - 2.2, -wingSpan, -lift + 1.4);
      ctx.quadraticCurveTo(-wingSpan * 0.50, -innerLift + 0.8, -1, 0.6);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(1, -0.2);
      ctx.quadraticCurveTo(wingSpan * 0.44, -innerLift - 2.6, wingSpan * 1.04, -lift + 0.8);
      ctx.quadraticCurveTo(wingSpan * 0.52, -innerLift + 0.6, 1, 0.6);
      ctx.fill();

      ctx.restore();
    };

    const drawWavingFlag = (time, width, height, dpr) => {
      const top = imageToScreen(FLAG_POLE_U, FLAG_TOP_V, width, height);
      const bottom = imageToScreen(FLAG_POLE_U, FLAG_BOTTOM_V, width, height);
      const tip = imageToScreen(FLAG_POLE_U + FLAG_LENGTH_U, FLAG_TOP_V, width, height);

      const poleX = top.x;
      const poleTopY = top.y;
      const flagHeight = Math.max(12, bottom.y - top.y);
      const flagWidth = Math.max(24, tip.x - top.x);

      // Calm, slow, natural coastal sunset breeze
      const gust = 0.88 + 0.14 * Math.sin(time * 0.32) + 0.06 * Math.sin(time * 0.78);
      const slices = 44;
      const texW = flagTex.width;
      const texH = flagTex.height;

      ctx.save();
      ctx.strokeStyle = "rgba(38, 28, 22, 0.9)";
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.moveTo(poleX, poleTopY - 2 * dpr);
      ctx.lineTo(poleX, poleTopY + flagHeight + 10 * dpr);
      ctx.stroke();
      ctx.restore();

      const padTop = Math.ceil(flagHeight * 0.55);
      const padBottom = Math.ceil(flagHeight * 0.85);
      const padRight = Math.ceil(flagWidth * 0.15);
      const bufW = Math.max(4, Math.ceil(flagWidth + padRight));
      const bufH = Math.max(4, Math.ceil(flagHeight + padTop + padBottom));

      if (flagScratch.width !== bufW || flagScratch.height !== bufH) {
        flagScratch.width = bufW;
        flagScratch.height = bufH;
      } else {
        flagScratchCtx.clearRect(0, 0, bufW, bufH);
      }

      for (let i = 0; i < slices; i++) {
        const t0 = i / slices;
        const t1 = (i + 1) / slices;
        const tm = (t0 + t1) * 0.5;

        const amp = Math.pow(tm, 1.22);
        const phase1 = tm * 4.8 - time * 1.95 * gust;
        const phase2 = tm * 8.6 - time * 3.05 * gust;
        const waveY = (Math.sin(phase1) * 0.76 + Math.sin(phase2) * 0.24) * flagHeight * 0.15 * amp * gust;
        const droop = Math.pow(tm, 1.38) * flagHeight * 0.25;
        const waveDeriv = Math.cos(phase1) * 0.76 + Math.cos(phase2) * 0.24;
        const foreshorten = 1.0 - Math.abs(waveDeriv) * 0.036 * amp;

        const dx = tm * flagWidth * foreshorten;
        const sliceW = (flagWidth / slices) * 1.28;
        const dy = padTop + droop + waveY;
        const sliceH = flagHeight * (1.0 + waveDeriv * 0.06 * amp);

        flagScratchCtx.drawImage(
          flagTex,
          t0 * texW,
          0,
          Math.max(1, (t1 - t0) * texW),
          texH,
          dx,
          dy,
          sliceW,
          sliceH
        );
      }

      flagScratchCtx.save();
      flagScratchCtx.globalCompositeOperation = "source-atop";
      for (let i = 0; i < slices; i++) {
        const t0 = i / slices;
        const t1 = (i + 1) / slices;
        const tm = (t0 + t1) * 0.5;
        const amp = Math.pow(tm, 1.22);
        const phase1 = tm * 4.8 - time * 1.95 * gust;
        const phase2 = tm * 8.6 - time * 3.05 * gust;
        const waveDeriv = Math.cos(phase1) * 0.76 + Math.cos(phase2) * 0.24;
        const foreshorten = 1.0 - Math.abs(waveDeriv) * 0.036 * amp;

        const dx = tm * flagWidth * foreshorten;
        const sliceW = (flagWidth / slices) * 1.32;
        const shade = waveDeriv * 0.22 * amp;

        if (shade > 0.005) {
          flagScratchCtx.fillStyle = `rgba(255, 224, 150, ${shade.toFixed(3)})`;
          flagScratchCtx.fillRect(dx, 0, sliceW, bufH);
        } else if (shade < -0.005) {
          flagScratchCtx.fillStyle = `rgba(75, 16, 4, ${(-shade * 1.15).toFixed(3)})`;
          flagScratchCtx.fillRect(dx, 0, sliceW, bufH);
        }
      }
      flagScratchCtx.restore();

      ctx.drawImage(flagScratch, poleX, poleTopY - padTop);
    };

    const startTime = performance.now();

    const render = (now) => {
      if (disposed) return;
      const elapsed = (now - startTime) * 0.001;

      if (gl && program && textureLoaded && !contextLost) {
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.useProgram(program);
        gl.uniform1f(uTime, elapsed);
        gl.uniform2f(uRes, glCanvas.width, glCanvas.height);
        gl.uniform1f(uImgAspect, IMG_ASPECT);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      const w = overlayCanvas.width;
      const h = overlayCanvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w > 0 && h > 0) {
        ctx.clearRect(0, 0, w, h);

        drawWavingFlag(elapsed, w, h, dpr);

        for (let i = 0; i < birds.length; i++) {
          const b = birds[i];
          const wrapSpan = 0.56;
          const startU = 0.42;
          const rawU = (b.u - startU + elapsed * b.speed) % wrapSpan;
          const u = startU + rawU;
          const v = b.v + Math.sin(elapsed * 0.55 + b.phase) * 0.012;

          const glideCycle = Math.sin(elapsed * 0.65 + b.phase * 1.4);
          const flapStrength = glideCycle > b.glideBias ? 0.18 : 1.0;
          const flap = Math.sin(elapsed * b.flapFreq + b.phase * 3.1) * flapStrength + 0.12;

          const edgeFade = Math.min(rawU / 0.08, (wrapSpan - rawU) / 0.09, 1);
          const pos = imageToScreen(u, v, w, h);
          const dynamicBank = b.bank + Math.cos(elapsed * 0.55 + b.phase) * 0.06;

          drawBird(pos.x, pos.y, b.size * dpr * 1.05, flap, dynamicBank, 0.92 * edgeFade);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (retryTimer) clearTimeout(retryTimer);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener("resize", resize);
      glCanvas.removeEventListener("webglcontextlost", handleContextLost, false);
      glCanvas.removeEventListener("webglcontextrestored", handleContextRestored, false);
    };
  }, [onReady]);

  return (
    <div ref={containerRef} className={styles.scene} aria-hidden="true">
      {webglFailed ? (
        <img
          src={IMAGE_SRC}
          alt=""
          className={styles.fallbackImage}
        />
      ) : (
        <canvas ref={glCanvasRef} className={styles.glCanvas} />
      )}
      <canvas ref={overlayCanvasRef} className={styles.overlayCanvas} />
      <div className={styles.editorialGlow} />
    </div>
  );
}
