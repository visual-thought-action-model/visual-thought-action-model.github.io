'use strict';

function setupIntroduction() {
  const button = $('#reveal-story');
  const answer = $('#story-answer');
  if (!motionPaused) {
    answer.classList.add('is-waiting');
    answer.inert = true;
  } else {
    button.setAttribute('aria-expanded', 'true');
  }

  function reveal() {
    answer.classList.remove('is-waiting');
    answer.classList.add('is-revealed');
    answer.inert = false;
    button.setAttribute('aria-expanded', 'true');
    observer.disconnect();
  }

  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) reveal();
  }, {threshold: .28});
  if (!motionPaused) observer.observe(answer);
  button.addEventListener('click', () => {
    reveal();
    answer.scrollIntoView({behavior: motionPaused ? 'instant' : 'smooth', block: 'center'});
  });
  document.addEventListener('vta-motion-change', () => { if (motionPaused) reveal(); });
  const wallObserver = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => target.classList.toggle('is-visible', isIntersecting));
  }, {threshold: .12});
  answer.querySelectorAll('.story-wall').forEach(wall => wallObserver.observe(wall));
}

function setupBasketWires(map) {
  const svg = map.querySelector('.basket-wires');
  const nodes = Object.fromEntries([...map.querySelectorAll('[data-basket-node]')].map(node => [node.dataset.basketNode, node]));
  function make(tag, attributes) {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }
  const edges = [
    {from: 'input', to: 'brain', type: 'plan', kind: 'prompt'},
    ...Array.from({length: 4}, (_, branch) => [
      {from: 'brain', to: 'prompt-' + branch, type: 'plan', kind: 'prompt', branch},
      {from: 'prompt-' + branch, to: 'video', type: 'plan', kind: 'deliver', branch},
      {from: 'video', to: 'plan-' + branch, type: 'plan', kind: 'distribute', branch},
      {from: 'plan-' + branch, to: 'idm', type: 'plan', kind: 'compile', branch}
    ]).flat(),
    {from: 'idm', to: 'vla', type: 'plan', kind: 'memory'},
    {from: 'observations', to: 'vla', type: 'control'},
    {from: 'vla', to: 'actions', type: 'control'},
    {from: 'actions', to: 'execution', type: 'control'},
    {from: 'execution', to: 'observations', type: 'control', kind: 'return'}
  ];
  const defs = make('defs', {});
  for (const type of ['plan', 'control']) {
    const marker = make('marker', {id: 'basket-arrow-' + type, markerWidth: 7, markerHeight: 7, refX: 6, refY: 3.5, orient: 'auto', markerUnits: 'userSpaceOnUse'});
    marker.append(make('path', {d: 'M1 1L6 3.5 1 6', fill: 'none', stroke: 'var(--' + type + '-beam)', 'stroke-width': 1.2}));
    defs.append(marker);
  }
  svg.append(defs);
  edges.forEach(edge => {
    edge.path = make('path', {class: 'basket-wire ' + edge.type + (edge.kind === 'return' ? ' feedback-return' : ''), 'marker-end': 'url(#basket-arrow-' + edge.type + ')'});
    edge.dot = make('circle', {class: 'basket-packet ' + edge.type, r: 2.8, visibility: 'hidden'});
    svg.append(edge.path, edge.dot);
  });

  function redraw() {
    const bounds = map.getBoundingClientRect();
    svg.setAttribute('width', bounds.width);
    svg.setAttribute('height', bounds.height);
    const positions = Object.fromEntries(Object.entries(nodes).map(([name, node]) => {
      const box = node.getBoundingClientRect();
      return [name, {
        l: box.left - bounds.left, r: box.right - bounds.left,
        t: box.top - bounds.top, b: box.bottom - bounds.top,
        x: (box.left + box.right) / 2 - bounds.left, y: (box.top + box.bottom) / 2 - bounds.top
      }];
    }));
    for (const edge of edges) {
      const a = positions[edge.from];
      const b = positions[edge.to];
      let path;
      if (edge.kind === 'distribute') {
        const rail = b.t - 13 - (3 - edge.branch) * 3;
        path = 'M' + a.x + ' ' + a.t + ' V' + rail + ' H' + b.x + ' V' + (b.t - 2);
      } else if (edge.kind === 'compile' || edge.kind === 'memory') {
        const rail = Math.min(positions.idm.t, positions.vla.t, positions.observations.t, positions.execution.t) -
          (edge.kind === 'compile' ? 48 - edge.branch * 4 : 15);
        const move = edge.kind === 'compile' ? 'M' + a.x + ' ' + a.b : 'M' + a.x + ' ' + a.t;
        path = move + ' V' + rail + ' H' + b.x + ' V' + (b.t - 2);
      } else if (edge.kind === 'return') {
        const rail = bounds.height - 24;
        path = 'M' + a.x + ' ' + a.b + ' C' + a.x + ' ' + rail + ' ' + a.x + ' ' + rail + ' ' + (a.x - 20) + ' ' + rail +
          ' H' + (b.x + 20) + ' C' + b.x + ' ' + rail + ' ' + b.x + ' ' + rail + ' ' + b.x + ' ' + (b.b + 2);
      } else {
        const middle = (a.r + b.l) / 2;
        path = 'M' + a.r + ' ' + a.y + ' C' + middle + ' ' + a.y + ' ' + middle + ' ' + b.y + ' ' + (b.l - 2) + ' ' + b.y;
      }
      edge.path.setAttribute('d', path);
      edge.length = edge.path.getTotalLength();
    }
  }

  const observer = new ResizeObserver(redraw);
  observer.observe(map);
  Object.values(nodes).forEach(node => observer.observe(node));
  redraw();
  return (now, branch, animate) => {
    edges.forEach((edge, index) => {
      const active = edge.kind !== 'compile' || edge.branch === branch;
      edge.path.classList.toggle('is-active', active);
      edge.dot.setAttribute('visibility', animate && active ? 'visible' : 'hidden');
      if (!animate || !active || !edge.length) return;
      const progress = ((now / 1550 + index * .17) % 1) * edge.length;
      const point = edge.path.getPointAtLength(progress);
      edge.dot.setAttribute('cx', point.x);
      edge.dot.setAttribute('cy', point.y);
    });
  };
}

function setupBasketReplay() {
  const root = $('#basket-demo');
  const video = $('#basket-sequence');
  const timeline = $('#basket-timeline');
  const prompts = $$('[data-branch]');
  const plans = $$('[data-select-plan]');
  const typed = prompts.map(button => button.querySelector('.typed-prompt'));
  const text = typed.map(element => element.textContent);
  const characterTime = 24;
  const branchDelay = 140;
  const typingDuration = Math.max(...text.map((line, index) => line.length * characterTime + index * branchDelay));
  const typingCycle = typingDuration + 3000;
  const fps = Number(video.dataset.fps);
  const chunkSize = 10;
  const lastFrame = Number(timeline.max);
  const viewWidth = 320;
  const viewHeight = 240;
  const packet = setupBasketWires($('#basket-map'));
  const tokens = Array.from({length: chunkSize}, () => document.createElement('i'));
  $('#basket-tokens').append(...tokens);
  const snapshots = Array.from({length: Math.floor(lastFrame / chunkSize) + 1}, (_, index) => {
    const image = new Image();
    image.src = 'assets/method/basket/observations/' + String(index).padStart(2, '0') + '.webp';
    return image;
  });

  function createSurface(canvas, col, row) {
    canvas.width = viewWidth;
    canvas.height = viewHeight;
    return {ctx: canvas.getContext('2d'), col, row};
  }

  const planSurfaces = $$('[data-plan-view]').map(canvas => createSurface(canvas, Number(canvas.dataset.planView), 0));
  const obsSurfaces = $$('[data-observation-view]').map(canvas => createSurface(canvas, null, Number(canvas.dataset.observationView)));
  const execSurfaces = $$('[data-execution-view]').map(canvas => createSurface(canvas, null, Number(canvas.dataset.executionView)));
  let isVisible = false;
  let introComplete = motionPaused;
  let scrubbing = false;
  let autoplayRejected = false;
  let branch = 0;
  let currentFrame = -1;
  let currentChunk = -1;
  let typingElapsed = 0;
  let lastTick = 0;
  let frameRequest = 0;
  let overlayTimer = 0;
  let resumeTimer = 0;

  const format = number => String(number).padStart(2, '0');

  function paint(surface, source, fallback = snapshots[0]) {
    if (source instanceof HTMLImageElement ? !source.naturalWidth : source.readyState < 2) source = fallback;
    if (source instanceof HTMLImageElement && !source.naturalWidth) return;
    const col = surface.col ?? branch;
    surface.ctx.drawImage(source, col * viewWidth, surface.row * viewHeight, viewWidth, viewHeight, 0, 0, viewWidth, viewHeight);
  }

  function updateFrame(frame, shouldFlash = false) {
    const chunk = Math.floor(frame / chunkSize);
    if (frame !== currentFrame || video.seeking) {
      const clip = video.readyState >= 2 && !video.seeking ? video : snapshots[chunk];
      [...planSurfaces, ...execSurfaces].forEach(surface => paint(surface, clip));
    }
    if (chunk !== currentChunk) {
      const hadChunk = currentChunk !== -1;
      currentChunk = chunk;
      obsSurfaces.forEach(surface => paint(surface, snapshots[chunk]));
      $('#basket-obs-frame').textContent = 'F' + format(chunk * chunkSize);
      $('#basket-chunk-range').textContent = 'Frames ' + format(chunk * chunkSize) + '–' + format(Math.min(lastFrame, chunk * chunkSize + chunkSize - 1));
      if (shouldFlash && hadChunk && !motionPaused) {
        root.classList.remove('is-refreshing');
        void root.offsetWidth;
        root.classList.add('is-refreshing');
        clearTimeout(overlayTimer);
        overlayTimer = setTimeout(() => root.classList.remove('is-refreshing'), 295);
        video.pause();
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => {
          resumeTimer = 0;
          if (canPlay()) startVideo();
        }, 240);
      }
    }
    if (frame !== currentFrame) {
      currentFrame = frame;
      timeline.value = frame;
      timeline.setAttribute('aria-valuetext', 'Frame ' + frame + ' of ' + lastFrame);
      $('#basket-exec-frame').textContent = 'F' + format(frame);
      $('#basket-time').textContent = 'Frame ' + format(frame) + ' / ' + lastFrame;
      tokens.forEach((token, i) => token.classList.toggle('is-out', i <= frame % chunkSize));
    }
  }

  function canAnimate() {
    return isVisible && !motionPaused && !document.hidden && !dialog.open;
  }

  function canPlay() {
    return canAnimate() && introComplete && !scrubbing && !autoplayRejected;
  }

  function startVideo() {
    video.play().catch(error => {
      if (error.name !== 'AbortError') autoplayRejected = true;
    });
  }

  function synchronize() {
    if (isVisible && video.preload === 'none') {
      video.preload = 'auto';
      video.load();
    }
    if (canAnimate()) {
      if (!frameRequest) frameRequest = requestAnimationFrame(tick);
      if (canPlay() && video.paused && !resumeTimer) startVideo();
    } else {
      cancelAnimationFrame(frameRequest);
      frameRequest = 0;
      lastTick = 0;
      clearTimeout(resumeTimer);
      resumeTimer = 0;
      video.pause();
      packet(0, branch, false);
    }
  }

  function revealPromptText(elapsed) {
    typed.forEach((element, index) => {
      const length = Math.max(0, Math.floor((elapsed - index * branchDelay) / characterTime));
      const content = text[index].slice(0, length);
      if (element.textContent !== content) element.textContent = content;
    });
  }

  function completeIntro() {
    introComplete = true;
    root.dataset.phase = 'execution';
  }

  function tick(now) {
    frameRequest = 0;
    if (!canAnimate()) return;
    if (lastTick) typingElapsed += now - lastTick;
    lastTick = now;
    revealPromptText(typingElapsed % typingCycle);
    if (!introComplete && typingElapsed >= typingDuration) {
      completeIntro();
      if (canPlay()) startVideo();
    }
    if (canPlay() && video.readyState >= 2 && !video.seeking) {
      const frame = Math.min(lastFrame, Math.floor(video.currentTime * fps + .0001));
      const chunk = Math.floor(frame / chunkSize);
      const boundary = chunk * chunkSize;
      if (chunk !== currentChunk && frame !== boundary) {
        video.currentTime = boundary / fps;
        updateFrame(boundary, true);
      } else {
        updateFrame(frame, true);
      }
    }
    packet(now, branch, true);
    frameRequest = requestAnimationFrame(tick);
  }

  function selectBranch(index) {
    branch = index;
    setActive(prompts, prompts[branch], 'aria-pressed');
    setActive(plans, plans[branch], 'aria-pressed');
    const frame = Math.max(0, currentFrame);
    currentChunk = -1;
    currentFrame = -1;
    updateFrame(frame);
    packet(0, branch, false);
    if (autoplayRejected) {
      autoplayRejected = false;
      synchronize();
    }
  }

  video.loop = true;
  video.playbackRate = .72;
  root.dataset.phase = introComplete ? 'execution' : 'prompt';
  timeline.addEventListener('pointerdown', () => {
    scrubbing = true;
    video.pause();
    clearTimeout(resumeTimer);
    resumeTimer = 0;
  });
  function finishScrub() {
    if (!scrubbing) return;
    scrubbing = false;
    synchronize();
  }
  document.addEventListener('pointerup', finishScrub);
  document.addEventListener('pointercancel', finishScrub);
  timeline.addEventListener('input', () => {
    completeIntro();
    const frame = Number(timeline.value);
    video.currentTime = frame / fps;
    currentFrame = -1;
    updateFrame(frame);
    synchronize();
  });
  video.addEventListener('seeked', () => {
    if (scrubbing || motionPaused) {
      const frame = Number(timeline.value);
      currentFrame = -1;
      updateFrame(frame);
    }
  });
  snapshots.forEach(image => image.addEventListener('load', () => {
    const frame = Math.max(0, currentFrame);
    if (image !== snapshots[Math.floor(frame / chunkSize)]) return;
    currentFrame = -1;
    currentChunk = -1;
    updateFrame(frame);
  }, {once:true}));
  prompts.forEach((button, index) => button.addEventListener('click', () => selectBranch(index)));
  plans.forEach((button, index) => button.addEventListener('click', () => selectBranch(index)));
  if (!introComplete) revealPromptText(0);
  selectBranch(0);
  new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    synchronize();
  }, {threshold: .18}).observe(root);
  new MutationObserver(synchronize).observe(dialog, {attributeFilter: ['open']});
  document.addEventListener('visibilitychange', synchronize);
  document.addEventListener('vta-motion-change', () => {
    if (motionPaused) {
      completeIntro();
      revealPromptText(typingDuration);
    }
    synchronize();
  });
}

function setupArchitectureMotion() {
  const stage = document.querySelector('.architecture-stage');
  const dialog = document.querySelector('#media-dialog');
  let visible = false;
  const updateFlow = () => {
    stage.classList.toggle('is-flowing', visible && !motionPaused && !document.hidden && !dialog.open);
  };
  stage.querySelectorAll('.architecture-clip').forEach(clip => {
    clip.addEventListener('playing', () => clip.classList.add('is-ready'), {once: true});
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateFlow();
  }).observe(stage);
  new MutationObserver(updateFlow).observe(dialog, {attributeFilter: ['open']});
  document.addEventListener('visibilitychange', updateFlow);
  document.addEventListener('vta-motion-change', updateFlow);
}

setupIntroduction();
setupBasketReplay();
setupArchitectureMotion();
