'use strict';

function createWebGLGlobe(canvas, grid) {
  const gl = canvas.getContext('webgl', {alpha: true, antialias: false, powerPreference: 'low-power'});
  if (!gl) return;

  const vertexSource = 'attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }';
  const fragmentSource = `
    precision highp float;
    uniform vec2 resolution;
    uniform float angle;
    uniform sampler2D atlas;

    const vec3 blue = vec3(0.58, 0.77, 1.0);
    const float cameraDistance = ${grid.cameraDistance.toFixed(1)};

    vec4 sampleSurface(vec3 point) {
      vec3 tilted = vec3(0.954 * point.x - 0.300 * point.y, 0.300 * point.x + 0.954 * point.y, point.z);
      vec3 axis = vec3(tilted.x, 0.981 * tilted.y + 0.195 * tilted.z, 0.981 * tilted.z - 0.195 * tilted.y);
      float latitude = asin(clamp(axis.y, -1.0, 1.0));
      float longitude = atan(axis.x, axis.z) + angle;
      vec2 uv = vec2(fract(0.5 + longitude / 6.283185), clamp(0.5 - latitude / 3.141593, 0.001, 0.999));
      return texture2D(atlas, uv);
    }

    void main() {
      vec2 p = (2.0 * gl_FragCoord.xy - resolution) / min(resolution.x, resolution.y);
      vec2 disk = (p - vec2(0.0, -0.055)) / 0.86;
      float r = length(disk);
      if (r >= 1.0) {
        float glow = exp(-13.0 * (r - 1.0)) * 0.12 * (1.0 - smoothstep(1.02, 1.095, r));
        gl_FragColor = vec4(blue * glow, glow);
        return;
      }

      // A ray samples the near and far sides separately, with the rear cards visible through the gaps.
      float lens = sqrt(cameraDistance * cameraDistance - 1.0);
      vec3 eye = vec3(0.0, 0.0, cameraDistance);
      vec3 ray = vec3(disk, -lens);
      float offset = sqrt(max(0.0, 1.0 - r * r));
      float divisor = dot(ray, ray);
      vec3 nearPoint = eye + ray * (lens * (cameraDistance - offset) / divisor);
      vec3 farPoint = eye + ray * (lens * (cameraDistance + offset) / divisor);
      vec4 nearCard = sampleSurface(nearPoint);
      vec4 farCard = sampleSurface(farPoint);
      float light = max(0.0, dot(nearPoint, normalize(vec3(-0.44, 0.5, 0.86))));
      vec3 nearColor = nearCard.rgb * (0.66 + 0.34 * light);
      vec3 farColor = mix(farCard.rgb, blue * 0.55, 0.39);
      float nearAlpha = nearCard.a;
      float farAlpha = farCard.a * 0.42 * (1.0 - nearAlpha);
      float rim = smoothstep(0.96, 1.0, r) * 0.12 * (1.0 - nearAlpha - farAlpha);
      gl_FragColor = vec4(nearColor * nearAlpha + farColor * farAlpha + blue * rim,
                          nearAlpha + farAlpha + rim);
    }`;
  const program = gl.createProgram();
  function compile(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }
  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) return;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const angleUniform = gl.getUniformLocation(program, 'angle');
  const resolution = gl.getUniformLocation(program, 'resolution');

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program, 'atlas'), 0);
  let textureReady = false;

  return {
    resize() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolution, canvas.width, canvas.height);
    },
    draw(atlas, angle, atlasUpdated) {
      if (!textureReady) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
        textureReady = true;
      } else if (atlasUpdated) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
      }
      gl.uniform1f(angleUniform, angle);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}

function createLocalGlobe(canvas, grid) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const farSide = document.createElement('canvas');
  const farContext = farSide.getContext('2d');
  const lens = Math.sqrt(grid.cameraDistance ** 2 - 1);

  // Subdivide each clip to curve it around the sphere without reading media pixels.
  const subdivisions = 3;
  const columns = grid.columns * subdivisions;
  const rows = grid.rows * subdivisions;
  const parallels = Array.from({length: rows + 1}, (_, row) => {
    const latitude = (0.5 - row / rows) * Math.PI;
    return {y: Math.sin(latitude), radius: Math.cos(latitude)};
  });
  let glow;
  let shading;
  let centerX;
  let centerY;
  let radius;

  function resize() {
    farSide.width = canvas.width;
    farSide.height = canvas.height;
    centerX = canvas.width / 2;
    centerY = canvas.height / 2 + Math.min(canvas.width, canvas.height) * 0.0275;
    radius = Math.min(canvas.width, canvas.height) * 0.43;
    glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 1.09);
    glow.addColorStop(0, '#96c7ff00');
    glow.addColorStop(0.82, '#96c7ff00');
    glow.addColorStop(0.92, '#96c7ff2f');
    glow.addColorStop(1, '#96c7ff00');
    shading = context.createRadialGradient(
      centerX - radius * 0.27, centerY - radius * 0.27, radius * 0.15,
      centerX, centerY, radius
    );
    shading.addColorStop(0, '#b4cbff00');
    shading.addColorStop(0.88, '#9ec7ff00');
    shading.addColorStop(1, '#9ec7ff30');
  }

  function drawTriangle(atlas, a, b, c) {
    const winding = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(winding) < 0.05) return;
    const target = winding > 0 ? context : farContext;
    const u1 = b.u - a.u;
    const v1 = b.v - a.v;
    const u2 = c.u - a.u;
    const v2 = c.v - a.v;
    const determinant = u1 * v2 - u2 * v1;
    const xx = ((b.x - a.x) * v2 - (c.x - a.x) * v1) / determinant;
    const yx = ((b.y - a.y) * v2 - (c.y - a.y) * v1) / determinant;
    const xy = ((c.x - a.x) * u1 - (b.x - a.x) * u2) / determinant;
    const yy = ((c.y - a.y) * u1 - (b.y - a.y) * u2) / determinant;

    const meanX = (a.x + b.x + c.x) / 3;
    const meanY = (a.y + b.y + c.y) / 3;
    const overlap = 1.055;
    target.save();
    target.beginPath();
    target.moveTo(meanX + (a.x - meanX) * overlap, meanY + (a.y - meanY) * overlap);
    target.lineTo(meanX + (b.x - meanX) * overlap, meanY + (b.y - meanY) * overlap);
    target.lineTo(meanX + (c.x - meanX) * overlap, meanY + (c.y - meanY) * overlap);
    target.closePath();
    target.clip();
    target.transform(xx, yx, xy, yy, a.x - xx * a.u - xy * a.v, a.y - yx * a.u - yy * a.v);
    const left = Math.max(0, Math.min(a.u, b.u, c.u) - 2);
    const top = Math.max(0, Math.min(a.v, b.v, c.v) - 2);
    const width = Math.min(atlas.width, Math.max(a.u, b.u, c.u) + 2) - left;
    const height = Math.min(atlas.height, Math.max(a.v, b.v, c.v) + 2) - top;
    target.drawImage(atlas, left, top, width, height, left, top, width, height);
    target.restore();
  }

  function draw(atlas, angle) {
    if (!radius) return;
    const meridians = Array.from({length: columns + 1}, (_, column) => {
      const longitude = (column / columns - 0.5) * Math.PI * 2 - angle;
      return {x: Math.sin(longitude), z: Math.cos(longitude)};
    });
    const points = parallels.map((parallel, row) => meridians.map((meridian, column) => {
      const x = parallel.radius * meridian.x;
      const axisZ = parallel.radius * meridian.z;
      const y = 0.981 * parallel.y - 0.195 * axisZ;
      const z = 0.195 * parallel.y + 0.981 * axisZ;
      const projectedRadius = radius * lens / (grid.cameraDistance - z);
      return {
        x: centerX + projectedRadius * (0.954 * x + 0.300 * y),
        y: centerY - projectedRadius * (-0.300 * x + 0.954 * y),
        u: column * grid.tileWidth / subdivisions,
        v: row * grid.tileHeight / subdivisions
      };
    }));

    context.clearRect(0, 0, canvas.width, canvas.height);
    farContext.clearRect(0, 0, canvas.width, canvas.height);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = points[row][column];
        const b = points[row][column + 1];
        const c = points[row + 1][column];
        const d = points[row + 1][column + 1];
        drawTriangle(atlas, a, b, d);
        drawTriangle(atlas, a, d, c);
      }
    }
    context.save();
    context.globalCompositeOperation = 'destination-over';
    context.globalAlpha = 0.42;
    context.drawImage(farSide, 0, 0);
    context.globalAlpha = 1;
    context.fillStyle = glow;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'source-over';
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.fillStyle = shading;
    context.fill();
    context.restore();
  }
  return {resize, draw};
}

function setupGlobeOrbits(stage) {
  const layer = stage.querySelector('.globe-orbits');
  const paths = [
    {major: 1.23, minor: 0.32, tilt: -0.30, period: 13, starts: [0.10, 2.04, 3.45]},
    {major: 1.30, minor: 0.40, tilt: 0.39, period: 20, starts: [0.92, 2.42, 5.93]},
    {major: 1.20, minor: 0.24, tilt: -0.91, period: 17, starts: [0.42, 3.35, 5.07]}
  ];
  const tracks = paths.map(path => {
    const ring = document.createElement('i');
    ring.className = 'globe-orbit';
    layer.appendChild(ring);
    return {...path, ring, cos: Math.cos(path.tilt), sin: Math.sin(path.tilt)};
  });
  const colors = ['#66dbff', '#ca9bff', '#ffb583', '#77e9cb', '#80aaff', '#ff8db7', '#ffdc8d', '#88ddff', '#bdadff'];
  const sparks = tracks.flatMap((track, index) => track.starts.map((phase, item) => {
    const element = document.createElement('i');
    element.className = 'globe-orbit-spark';
    element.style.setProperty('--spark-size', (item % 2 ? 3 : 4) + 'px');
    element.style.setProperty('--spark-color', colors[index * track.starts.length + item]);
    layer.appendChild(element);
    return {element, track, phase};
  }));
  let centerX = 0;
  let centerY = 0;
  let radius = 0;

  function resize(width, height) {
    const side = Math.min(width, height);
    centerX = width / 2;
    centerY = height / 2 + side * 0.0275;
    radius = side * 0.43;
    tracks.forEach(({ring, major, minor, tilt}) => {
      ring.style.width = 2 * radius * major + 'px';
      ring.style.height = 2 * radius * minor + 'px';
      ring.style.transform = 'translate(' + centerX + 'px,' + centerY + 'px) translate(-50%,-50%) rotate(' + tilt + 'rad)';
    });
  }

  function draw(seconds) {
    for (const {element, track, phase} of sparks) {
      const angle = phase + seconds * 2 * Math.PI / track.period;
      const depth = Math.sin(angle);
      const horizontal = Math.cos(angle);
      const x = radius * track.major * horizontal;
      const y = radius * track.minor * depth;
      const screenX = centerX + x * track.cos - y * track.sin;
      const screenY = centerY + x * track.sin + y * track.cos;
      const dx = -track.major * depth;
      const dy = track.minor * horizontal;
      const heading = Math.atan2(dx * track.sin + dy * track.cos, dx * track.cos - dy * track.sin);
      const scale = 0.85 + 0.15 * depth;
      element.style.zIndex = depth < 0 ? '0' : '2';
      element.style.opacity = 0.79 + 0.21 * depth;
      element.style.transform = 'translate(' + screenX + 'px,' + screenY + 'px) translate(-50%,-50%) rotate(' + heading + 'rad) scale(' + scale + ')';
    }
  }
  return {resize, draw};
}

function setupGlobe() {
  let canvas = $('#film-globe');
  const stage = $('#globe-stage');
  const clip = $('#globe-video');
  const still = new Image();
  const executionSlots = new Set(window.VTA_GLOBE_EXECUTION_SLOTS);
  const legend = stage.parentElement.querySelector('.globe-legend');
  const legendButtons = [...legend.querySelectorAll('button')];
  const compact = matchMedia('(max-width: 760px)').matches;
  const grid = {
    columns: 12, rows: 7,
    tileWidth: compact ? 176 : 256,
    tileHeight: compact ? 120 : 174,
    cameraDistance: 4.8
  };
  const {columns, rows, tileWidth, tileHeight} = grid;
  const gutterX = Math.round(tileWidth * 0.035);
  const gutterY = Math.round(tileHeight * 0.041);
  const cardWidth = tileWidth - 2 * gutterX;
  const cardHeight = tileHeight - 2 * gutterY;
  // file:// media can be displayed by Canvas 2D but cannot be uploaded as a WebGL texture.
  let renderer = location.protocol === 'file:' ? null : createWebGLGlobe(canvas, grid);
  const useCanvas2D = !renderer;
  if (useCanvas2D) {
    const freshCanvas = canvas.cloneNode();
    canvas.replaceWith(freshCanvas);
    canvas = freshCanvas;
    renderer = createLocalGlobe(canvas, grid);
  }
  if (!renderer) return;

  const orbits = setupGlobeOrbits(stage);
  const atlas = document.createElement('canvas');
  atlas.width = tileWidth * columns;
  atlas.height = tileHeight * rows;
  const atlasContext = atlas.getContext('2d');
  atlasContext.imageSmoothingQuality = 'high';
  let seen = false;
  let angle = 0.24;
  let orbitalSeconds = 0;
  let frame = 0;
  let lastFrame = 0;
  let lastUpload = 0;
  let atlasDirty = true;
  let contextLost = false;
  let drag = null;
  let hovered = null;
  let focused = null;
  let pinned = null;

  function canAnimate() {
    return seen && !motionPaused && !document.hidden && !dialog.open && !contextLost;
  }

  function draw(elapsed) {
    frame = 0;
    if (contextLost) return;
    const active = canAnimate();
    if (useCanvas2D && active && lastFrame && elapsed - lastFrame < 32) {
      frame = requestAnimationFrame(draw);
      return;
    }
    if (active && lastFrame) {
      const step = Math.min(60, elapsed - lastFrame);
      if (!drag) angle = (angle + step * 0.00022) % (Math.PI * 2);
      orbitalSeconds += step / 1000;
    }
    lastFrame = active ? elapsed : 0;
    const hasVideoFrame = clip.readyState >= 2;
    const picture = hasVideoFrame ? clip : still;
    if (hasVideoFrame || still.naturalWidth) {
      const upload = atlasDirty || (active && hasVideoFrame && elapsed - lastUpload > 48);
      if (upload) {
        lastUpload = elapsed;
        atlasDirty = false;
        const sourceWidth = (picture.videoWidth || picture.naturalWidth) / columns;
        const sourceHeight = (picture.videoHeight || picture.naturalHeight) / rows;
        atlasContext.clearRect(0, 0, atlas.width, atlas.height);
        const highlight = hovered ?? focused ?? pinned;
        for (let row = 0; row < rows; row++) {
          for (let column = 0; column < columns; column++) {
            const x = column * tileWidth + gutterX;
            const y = row * tileHeight + gutterY;
            const execution = executionSlots.has(row * columns + column);
            const kind = execution ? 'execution' : 'generated';
            const color = execution ? '255, 173, 115' : '101, 214, 255';
            const selected = highlight === kind;
            const dimmed = highlight !== null && !selected;
            atlasContext.drawImage(picture, column * sourceWidth + 1, row * sourceHeight + 1,
              sourceWidth - 2, sourceHeight - 2, x, y, cardWidth, cardHeight);
            if (dimmed) {
              atlasContext.fillStyle = '#07152859';
              atlasContext.fillRect(x, y, cardWidth, cardHeight);
            }
            atlasContext.lineWidth = selected ? 6 : 3;
            atlasContext.strokeStyle = `rgba(${color}, ${selected ? 0.37 : 0.10})`;
            atlasContext.strokeRect(x, y, cardWidth, cardHeight);
            atlasContext.lineWidth = selected ? 2.4 : 1.5;
            atlasContext.strokeStyle = `rgba(${color}, ${selected ? 0.97 : dimmed ? 0.26 : 0.67})`;
            atlasContext.strokeRect(x, y, cardWidth, cardHeight);
          }
        }
      }
      renderer.draw(atlas, angle, upload);
      stage.classList.add('is-rendered');
    }
    orbits.draw(orbitalSeconds);
    if (active) frame = requestAnimationFrame(draw);
  }

  function requestDraw() {
    if (!frame && !contextLost) frame = requestAnimationFrame(draw);
  }

  function syncPlayback() {
    if (canAnimate()) {
      if (!clip.getAttribute('src')) clip.src = clip.dataset.src;
      clip.play().catch(() => {});
    } else {
      clip.pause();
    }
    requestDraw();
  }

  function refreshAtlas() {
    atlasDirty = true;
    requestDraw();
  }

  function setPinned(kind) {
    pinned = kind;
    for (const button of legendButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.globeKind === pinned));
    }
    refreshAtlas();
  }

  for (const button of legendButtons) {
    const kind = button.dataset.globeKind;
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      hovered = kind;
      refreshAtlas();
    });
    button.addEventListener('pointerleave', () => {
      hovered = null;
      refreshAtlas();
    });
    button.addEventListener('focus', () => {
      if (!button.matches(':focus-visible')) return;
      focused = kind;
      refreshAtlas();
    });
    button.addEventListener('blur', () => {
      focused = null;
      refreshAtlas();
    });
    button.addEventListener('click', () => setPinned(pinned === kind ? null : kind));
  }
  legend.addEventListener('keydown', event => {
    if (event.key === 'Escape') setPinned(null);
  });

  still.addEventListener('load', refreshAtlas, {once: true});
  still.src = clip.poster;
  clip.addEventListener('loadeddata', refreshAtlas);
  new ResizeObserver(() => {
    const {width, height} = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 2.5, 1440 / Math.max(width, height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    renderer.resize();
    orbits.resize(width, height);
    requestDraw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    syncPlayback();
  }, {threshold: 0.12}).observe(stage);
  canvas.classList.add('is-draggable');
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    drag = {id: event.pointerId, x: event.clientX};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    angle = (angle - (event.clientX - drag.x) * 0.013) % (Math.PI * 2);
    drag.x = event.clientX;
    requestDraw();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true;
    stage.classList.remove('is-rendered');
    canvas.classList.remove('is-draggable');
    syncPlayback();
  }, {once: true});
  document.addEventListener('vta-motion-change', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);
  new MutationObserver(syncPlayback).observe(dialog, {attributeFilter: ['open']});
}

function setupStarEffects() {
  const shower = $('.meteor-shower');
  new IntersectionObserver(([entry]) => {
    shower.classList.toggle('is-visible', entry.isIntersecting);
  }).observe(shower);

  const canvas = $('#pointer-stardust');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const stars = [];
  let frame = 0;
  let lastPoint = null;

  function resize() {
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(innerWidth * scale);
    canvas.height = Math.round(innerHeight * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function addStar(x, y, bornAt) {
    stars.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      drift: (Math.random() - 0.5) * 13,
      rise: 5 + Math.random() * 12,
      radius: 1.2 + Math.random() * 2.4,
      life: 290 + Math.random() * 250,
      bornAt
    });
    if (stars.length > 48) stars.shift();
  }

  function draw(now) {
    frame = 0;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    while (stars.length && now - stars[0].bornAt > 540) stars.shift();
    for (const star of stars) {
      const progress = (now - star.bornAt) / star.life;
      if (progress >= 1) continue;
      const x = star.x + progress * star.drift;
      const y = star.y - progress * star.rise;
      const radius = star.radius * (1 - progress * 0.58);
      ctx.globalAlpha = (1 - progress) ** 1.6;
      ctx.fillStyle = '#ecf6ff';
      ctx.strokeStyle = '#478fe9';
      ctx.lineWidth = 0.72;
      ctx.shadowColor = '#7dbbff';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(x, y - radius * 1.45);
      ctx.lineTo(x + radius * 0.30, y - radius * 0.33);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x + radius * 0.30, y + radius * 0.33);
      ctx.lineTo(x, y + radius * 1.45);
      ctx.lineTo(x - radius * 0.30, y + radius * 0.33);
      ctx.lineTo(x - radius, y);
      ctx.lineTo(x - radius * 0.30, y - radius * 0.33);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    if (stars.length) frame = requestAnimationFrame(draw);
  }

  function clear() {
    stars.length = 0;
    lastPoint = null;
    cancelAnimationFrame(frame);
    frame = 0;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
  }

  window.addEventListener('resize', resize);
  document.addEventListener('vta-motion-change', clear);
  document.addEventListener('visibilitychange', clear);
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motionPaused || dialog.open) return;
    const point = {x: event.clientX, y: event.clientY, time: performance.now()};
    if (!lastPoint || point.time - lastPoint.time > 140) {
      addStar(point.x, point.y, point.time);
    } else {
      const distance = Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y);
      if (distance < 9) return;
      const steps = Math.min(5, Math.floor(distance / 9));
      for (let step = 1; step <= steps; step++) {
        const mix = step / steps;
        addStar(lastPoint.x + (point.x - lastPoint.x) * mix, lastPoint.y + (point.y - lastPoint.y) * mix, point.time);
      }
    }
    lastPoint = point;
    if (!frame) frame = requestAnimationFrame(draw);
  }, {passive: true});
  resize();
}

function setupResultAnimations() {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting) return;
      target.classList.add('is-visible');
      observer.unobserve(target);
    });
  }, {threshold: .25});
  $$('.chart-motion').forEach(chart => {
    chart.classList.add('is-animated');
    observer.observe(chart);
  });
}

setupResultAnimations();
setupGlobe();

setupStarEffects();
