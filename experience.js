'use strict';

const gallery = window.VTA_GALLERY;
const mediaCategories = {
  robot: 'Real robot',
  generated: 'Generated video',
  reference: 'In-context robot execution'
};

function setupGallery() {
  const grid = $('#gallery-grid');
  const more = $('#gallery-more');
  const filters = $$('[data-gallery-filter]');
  const pageSize = 9;
  let selected = 'all';
  let limit = pageSize;
  let preview;

  function stopPreview() {
    if (!preview) return;
    const video = preview;
    preview = null;
    video.pause();
    video.classList.remove('is-playing');
  }

  function makeCard(entry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gallery-card';
    button.dataset.watch = entry.id;
    button.dataset.title = entry.title + ' · ' + mediaCategories[entry.category];
    button.setAttribute('aria-label', 'Play ' + button.dataset.title);
    button.innerHTML = '<span class="gallery-media"><img alt="" loading="lazy" decoding="async"><span class="gallery-play" aria-hidden="true">▷</span></span><span class="gallery-meta"><small></small><strong></strong></span>';
    button.querySelector('img').src = poster(entry.id);
    button.querySelector('small').textContent = mediaCategories[entry.category];
    button.querySelector('strong').textContent = entry.title;

    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || motionPaused || dialog.open) return;
      stopPreview();
      let video = button.querySelector('video');
      if (!video) {
        video = document.createElement('video');
        video.setAttribute('aria-hidden', 'true');
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'none';
        video.src = source(entry.id);
        button.querySelector('.gallery-media').append(video);
      }
      preview = video;
      video.play().then(() => {
        if (preview === video) video.classList.add('is-playing');
      }).catch(() => {});
    });
    button.addEventListener('pointerleave', stopPreview);
    button.addEventListener('click', stopPreview);
    return button;
  }

  function render(append = false) {
    const entries = selected === 'all' ? gallery : gallery.filter(entry => entry.category === selected);
    const offset = append ? grid.children.length : 0;
    if (!append) {
      stopPreview();
      grid.replaceChildren();
    }
    grid.append(...entries.slice(offset, limit).map(makeCard));
    $('#gallery-count').textContent = entries.length > limit
      ? 'Showing ' + limit + ' of ' + entries.length
      : entries.length + ' videos';
    more.hidden = limit >= entries.length;
    if (append) grid.children[offset]?.focus({preventScroll: true});
  }

  filters.forEach(button => button.addEventListener('click', () => {
    selected = button.dataset.galleryFilter;
    limit = pageSize;
    setActive(filters, button, 'aria-pressed');
    render();
  }));
  more.addEventListener('click', () => {
    limit += pageSize;
    render(true);
  });
  document.addEventListener('vta-motion-change', stopPreview);
  document.addEventListener('visibilitychange', stopPreview);
  render();
}

function createWebGLGlobe(canvas) {
  const gl = canvas.getContext('webgl', {alpha: true, antialias: false, powerPreference: 'low-power'});
  if (!gl) return;

  const vertexSource = 'attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }';
  const fragmentSource = `
    precision mediump float;
    uniform vec2 resolution;
    uniform float angle;
    uniform sampler2D atlas;

    void main() {
      vec2 p = (2.0 * gl_FragCoord.xy - resolution) / min(resolution.x, resolution.y);
      vec2 disk = (p - vec2(0.0, -0.055)) / 0.86;
      float r = length(disk);
      vec3 teal = vec3(0.60, 0.86, 0.79);
      if (r >= 1.0) {
        float glow = exp(-13.0 * (r - 1.0)) * 0.17;
        gl_FragColor = vec4(teal * glow, glow);
        return;
      }
      vec3 n = vec3(disk, sqrt(max(0.0, 1.0 - r * r)));
      vec3 tilted = vec3(0.954 * n.x - 0.300 * n.y, 0.300 * n.x + 0.954 * n.y, n.z);
      vec3 axis = vec3(tilted.x, 0.981 * tilted.y + 0.195 * tilted.z, 0.981 * tilted.z - 0.195 * tilted.y);
      float latitude = asin(clamp(axis.y, -1.0, 1.0));
      float longitude = atan(axis.x, axis.z) + angle;
      vec2 uv = vec2(fract(0.5 + longitude / 6.283185), clamp(0.5 - latitude / 3.141593, 0.001, 0.999));
      vec2 count = vec2(8.0, 5.0);
      vec2 tile = fract(uv * count);
      vec2 cell = floor(uv * count);
      vec2 safeUv = (cell + clamp(tile, 0.01, 0.99)) / count;
      vec3 image = texture2D(atlas, safeUv).rgb;
      float line = min(min(tile.x, 1.0 - tile.x), min(tile.y, 1.0 - tile.y));
      float film = smoothstep(0.007, 0.025, line);
      vec3 tint = mod(cell.x + cell.y, 2.0) < 1.0 ? teal : vec3(0.94, 0.63, 0.46);
      vec3 cellColor = mix(tint * 0.43, image, film);
      float light = dot(n, normalize(vec3(-0.48, 0.55, 0.86)));
      cellColor *= 0.48 + 0.57 * max(0.0, light);
      cellColor = mix(cellColor, teal, pow(r, 5.8) * 0.24 + 0.04);
      cellColor += teal * smoothstep(0.976, 1.0, r) * 0.22;
      gl_FragColor = vec4(cellColor, 1.0);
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

  return {
    resize() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolution, canvas.width, canvas.height);
    },
    draw(atlas, angle, atlasUpdated) {
      if (atlasUpdated) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
      gl.uniform1f(angleUniform, angle);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}

function createLocalGlobe(canvas, tileWidth, tileHeight) {
  const context = canvas.getContext('2d');
  if (!context) return;

  // Subdivide each clip to curve it around the sphere without reading media pixels.
  const columns = 8 * 4;
  const rows = 5 * 4;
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
    centerX = canvas.width / 2;
    centerY = canvas.height / 2 + Math.min(canvas.width, canvas.height) * 0.0275;
    radius = Math.min(canvas.width, canvas.height) * 0.43;
    glow = context.createRadialGradient(centerX, centerY, radius * 0.91, centerX, centerY, radius * 1.23);
    glow.addColorStop(0, '#9adac84a');
    glow.addColorStop(1, '#9adac800');
    shading = context.createRadialGradient(
      centerX - radius * 0.27, centerY - radius * 0.27, radius * 0.15,
      centerX, centerY, radius
    );
    shading.addColorStop(0, '#a9ddc914');
    shading.addColorStop(0.72, '#14222423');
    shading.addColorStop(0.97, '#1422249c');
    shading.addColorStop(1, '#9adac87d');
  }

  function drawTriangle(atlas, a, b, c) {
    const winding = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (winding < 0.05 || Math.max(a.z, b.z, c.z) <= 0) return;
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
    context.save();
    context.beginPath();
    context.moveTo(meanX + (a.x - meanX) * overlap, meanY + (a.y - meanY) * overlap);
    context.lineTo(meanX + (b.x - meanX) * overlap, meanY + (b.y - meanY) * overlap);
    context.lineTo(meanX + (c.x - meanX) * overlap, meanY + (c.y - meanY) * overlap);
    context.closePath();
    context.clip();
    context.transform(xx, yx, xy, yy, a.x - xx * a.u - xy * a.v, a.y - yx * a.u - yy * a.v);
    const left = Math.max(0, Math.min(a.u, b.u, c.u) - 2);
    const top = Math.max(0, Math.min(a.v, b.v, c.v) - 2);
    const width = Math.min(atlas.width, Math.max(a.u, b.u, c.u) + 2) - left;
    const height = Math.min(atlas.height, Math.max(a.v, b.v, c.v) + 2) - top;
    context.drawImage(atlas, left, top, width, height, left, top, width, height);
    context.restore();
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
      return {
        x: centerX + radius * (0.954 * x + 0.300 * y),
        y: centerY - radius * (-0.300 * x + 0.954 * y),
        z: 0.195 * parallel.y + 0.981 * axisZ,
        u: column * tileWidth / 4,
        v: row * tileHeight / 4
      };
    }));

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = glow;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = '#253b3c';
    context.fillRect(0, 0, canvas.width, canvas.height);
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
    context.fillStyle = shading;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.restore();
  }
  return {resize, draw};
}

function setupGlobe() {
  let canvas = $('#film-globe');
  const stage = $('#globe-stage');
  const tileWidth = 144;
  const tileHeight = 94;
  // file:// media can be displayed by Canvas 2D but cannot be uploaded as a WebGL texture.
  let renderer = location.protocol === 'file:' ? null : createWebGLGlobe(canvas);
  const useCanvas2D = !renderer;
  if (useCanvas2D) {
    const freshCanvas = canvas.cloneNode();
    canvas.replaceWith(freshCanvas);
    canvas = freshCanvas;
    renderer = createLocalGlobe(canvas, tileWidth, tileHeight);
  }
  if (!renderer) return;

  const atlas = document.createElement('canvas');
  atlas.width = tileWidth * 8;
  atlas.height = tileHeight * 5;
  const atlasContext = atlas.getContext('2d');
  const globeEntries = gallery.filter(entry => entry.category !== 'reference');
  const globeCategories = ['robot', 'generated'].map(category => globeEntries.filter(entry => entry.category === category));
  const tileOffsets = [0, 0];
  const tiles = Array.from({length: 40}, (_, i) => {
    const category = (i + Math.floor(i / 8)) % 2;
    const entries = globeCategories[category];
    return entries[tileOffsets[category]++ % entries.length];
  });
  const liveClips = ['route-over', 'cover-cube', 'general-pnp', 'synth-toast', 'synth-cup', 'synth-apple'];
  const media = new Map(globeEntries.map(entry => [entry.id, {still: new Image(), clip: null}]));
  let seen = false;
  let angle = 0.24;
  let frame = 0;
  let lastFrame = 0;
  let lastUpload = 0;
  let atlasDirty = true;
  let contextLost = false;
  let drag = null;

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
    if (active && lastFrame && !drag) angle = (angle + Math.min(60, elapsed - lastFrame) * 0.00022) % (Math.PI * 2);
    lastFrame = active ? elapsed : 0;
    const upload = atlasDirty || (active && elapsed - lastUpload > 75);
    if (upload) {
      const previousUpload = lastUpload;
      lastUpload = elapsed;
      atlasDirty = false;
      tiles.forEach(({id}, index) => {
        const {still, clip} = media.get(id);
        const picture = active && clip?.readyState >= 2 ? clip : still;
        const width = picture.videoWidth || picture.naturalWidth;
        const height = picture.videoHeight || picture.naturalHeight;
        const x = (index % 8) * tileWidth;
        const y = Math.floor(index / 8) * tileHeight;
        if (!width || !height) {
          if (!previousUpload) {
            atlasContext.fillStyle = index % 2 ? '#274542' : '#6d6255';
            atlasContext.fillRect(x, y, tileWidth, tileHeight);
          }
          return;
        }
        const scale = Math.max(tileWidth / width, tileHeight / height);
        const cropWidth = tileWidth / scale;
        const cropHeight = tileHeight / scale;
        atlasContext.drawImage(picture, (width - cropWidth) / 2, (height - cropHeight) / 2, cropWidth, cropHeight, x, y, tileWidth, tileHeight);
        if (useCanvas2D) {
          atlasContext.strokeStyle = index % 2 === Math.floor(index / 8) % 2 ? '#416862' : '#aa7961';
          atlasContext.lineWidth = 2;
          atlasContext.strokeRect(x + 1, y + 1, tileWidth - 2, tileHeight - 2);
        }
      });
      if ([...media.values()].some(({still}) => still.naturalWidth)) stage.classList.add('is-rendered');
    }
    renderer.draw(atlas, angle, upload);
    if (active) frame = requestAnimationFrame(draw);
  }

  function requestDraw() {
    if (!frame && !contextLost) frame = requestAnimationFrame(draw);
  }

  function syncPlayback() {
    const active = canAnimate();
    liveClips.forEach(id => {
      const entry = media.get(id);
      if (active && !entry.clip) {
        const clip = document.createElement('video');
        clip.preload = 'none';
        clip.muted = true;
        clip.playsInline = true;
        clip.loop = true;
        clip.src = source(id);
        entry.clip = clip;
      }
      if (active) entry.clip.play().catch(() => {});
      else entry.clip?.pause();
    });
    requestDraw();
  }

  media.forEach(({still}, id) => {
    still.addEventListener('load', () => {
      atlasDirty = true;
      requestDraw();
    });
    still.src = poster(id);
  });
  new ResizeObserver(() => {
    const {width, height} = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 1.5, 900 / Math.max(width, height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    renderer.resize();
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

function setupFlow() {
  const board = $('#flow-board');
  const map = $('#flow-map');
  const svg = map.querySelector('svg');
  const controls = $$('[data-flow-phase]');
  const play = $('#flow-play');
  const description = $('#flow-description');
  const nodes = Object.fromEntries($$('[data-flow-node]').map(node => [node.dataset.flowNode, node]));
  const descriptions = {
    plan: 'At a semantic boundary, the Video Expert imagines an event from the instruction and ego view. The IDM compiles it into reusable plan memory.',
    feedback: 'The VLA reads the same plan memory with fresh ego and wrist views, sends an action chunk, then observes the scene again at 15 Hz.'
  };
  const routes = [
    {from: 'input', to: 'video', phase: 'plan'},
    {from: 'video', to: 'memory', phase: 'plan'},
    {from: 'memory', to: 'control', phase: 'plan', shared: true},
    {from: 'control', to: 'output', phase: 'feedback'},
    {from: 'output', to: 'observations', phase: 'feedback', loop: true},
    {from: 'observations', to: 'control', phase: 'feedback', loop: true}
  ];
  let phase = 'plan';
  let autoplay = !motionPaused;
  let visible = false;
  let switchedAt = 0;
  let frame = 0;

  function svgElement(tag, attributes) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }

  const defs = svgElement('defs', {});
  for (const key of ['plan', 'feedback']) {
    const marker = svgElement('marker', {id: 'flow-arrow-' + key, markerWidth: 8, markerHeight: 8, refX: 6, refY: 4, orient: 'auto', markerUnits: 'userSpaceOnUse'});
    marker.append(svgElement('path', {d: 'M1 1 L6 4 L1 7', fill: 'none', stroke: 'var(--' + key + ')', 'stroke-width': 1.2}));
    defs.append(marker);
  }
  svg.append(defs);
  routes.forEach(route => {
    route.line = svgElement('path', {class: 'flow-wire ' + route.phase, 'marker-end': 'url(#flow-arrow-' + route.phase + ')'});
    route.packet = svgElement('circle', {class: 'flow-packet ' + route.phase, r: 3.1, visibility: 'hidden'});
    svg.append(route.line, route.packet);
  });

  function redraw() {
    const bounds = map.getBoundingClientRect();
    const stacked = matchMedia('(max-width: 760px)').matches;
    const positions = Object.fromEntries(Object.entries(nodes).map(([key, node]) => {
      const box = node.getBoundingClientRect();
      return [key, {left: box.left - bounds.left, right: box.right - bounds.left, top: box.top - bounds.top, bottom: box.bottom - bounds.top, x: (box.left + box.right) / 2 - bounds.left, y: (box.top + box.bottom) / 2 - bounds.top}];
    }));
    svg.setAttribute('viewBox', '0 0 ' + bounds.width + ' ' + bounds.height);
    routes.forEach(route => {
      const start = positions[route.from];
      const end = positions[route.to];
      let d;
      if (stacked && route.from === 'observations') {
        const side = bounds.width - 11;
        d = ['M', start.right, start.y, 'C', side, start.y, side, start.y, side, start.y - 17,
          'L', side, end.y + 17, 'Q', side, end.y, end.right + 2, end.y].join(' ');
      } else if (stacked) {
        d = ['M', start.x, start.bottom, 'L', end.x, end.top - 2].join(' ');
      } else if (route.loop) {
        const fromObservation = route.from === 'observations';
        const x = fromObservation ? Math.min(start.x, end.x + 18) : start.x;
        const targetX = fromObservation ? end.x : end.right - 31;
        const y = fromObservation ? start.top : start.bottom;
        const targetY = fromObservation ? end.bottom + 2 : end.top - 2;
        const middle = (y + targetY) / 2;
        d = ['M', x, y, 'C', x, middle, targetX, middle, targetX, targetY].join(' ');
      } else {
        d = ['M', start.right, start.y, 'L', end.left - 2, end.y].join(' ');
      }
      route.line.setAttribute('d', d);
      route.length = route.line.getTotalLength();
    });
  }

  function setPhase(next) {
    phase = next;
    switchedAt = 0;
    board.dataset.phase = phase;
    description.textContent = descriptions[phase];
    setActive(controls, controls.find(button => button.dataset.flowPhase === phase), 'aria-pressed');
    const activeNodes = new Set();
    routes.forEach(route => {
      const active = route.phase === phase || route.shared;
      route.line.classList.toggle('is-active', active);
      if (active) {
        activeNodes.add(route.from);
        activeNodes.add(route.to);
      }
    });
    Object.entries(nodes).forEach(([id, node]) => node.classList.toggle('is-active', activeNodes.has(id)));
  }

  function shouldAnimate() {
    return visible && !motionPaused && !document.hidden && !dialog.open;
  }

  function draw(now) {
    frame = 0;
    if (!shouldAnimate()) return;
    if (!switchedAt) switchedAt = now;
    if (autoplay && now - switchedAt > 4800) {
      setPhase(phase === 'plan' ? 'feedback' : 'plan');
      switchedAt = now;
    }
    routes.forEach((route, index) => {
      const active = route.phase === phase && route.length;
      route.packet.setAttribute('visibility', active ? 'visible' : 'hidden');
      if (!active) return;
      const cycle = phase === 'plan' ? 2550 : 1950;
      const progress = ((now - switchedAt + cycle - index * 140 % cycle) % cycle) / cycle;
      const point = route.line.getPointAtLength(route.length * progress);
      route.packet.setAttribute('cx', point.x);
      route.packet.setAttribute('cy', point.y);
    });
    frame = requestAnimationFrame(draw);
  }

  function syncAnimation() {
    play.setAttribute('aria-pressed', String(autoplay && !motionPaused));
    play.innerHTML = autoplay && !motionPaused ? 'Pause sequence <span aria-hidden="true">Ⅱ</span>' : 'Play sequence <span aria-hidden="true">▷</span>';
    play.disabled = motionPaused;
    if (shouldAnimate()) {
      if (!frame) frame = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      switchedAt = 0;
      routes.forEach(route => route.packet.setAttribute('visibility', 'hidden'));
    }
  }

  controls.forEach(button => button.addEventListener('click', () => {
    autoplay = false;
    setPhase(button.dataset.flowPhase);
    syncAnimation();
  }));
  play.addEventListener('click', () => {
    autoplay = !autoplay;
    switchedAt = 0;
    syncAnimation();
  });
  new ResizeObserver(redraw).observe(map);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncAnimation();
  }, {threshold: 0.25}).observe(board);
  new MutationObserver(syncAnimation).observe(dialog, {attributeFilter: ['open']});
  document.addEventListener('vta-motion-change', syncAnimation);
  document.addEventListener('visibilitychange', syncAnimation);
  redraw();
  setPhase('plan');
  syncAnimation();
}

setupGallery();
setupFlow();
setupGlobe();
