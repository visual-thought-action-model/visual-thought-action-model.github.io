'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const data = window.VTA_DATA;
const dialog = $('#media-dialog');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let motionPaused = reducedMotion.matches;
const mediaGroups = Object.fromEntries(Object.entries(window.VTA_MEDIA_GROUPS)
  .flatMap(([group, ids]) => ids.map(id => [id, group])));
const assetPath = (id, extension) => `assets/${mediaGroups[id]}/${id}.${extension}`;
const source = id => assetPath(id, 'mp4');
const poster = id => assetPath(id, 'webp');
const format = n => Number(n.toFixed(2)).toString();
function setActive(group, selected, attr='aria-selected') {
  group.forEach(button => {const active=button===selected;button.setAttribute(attr,String(active));button.classList.toggle('active',active);if(button.getAttribute('role')==='tab')button.tabIndex=active?0:-1;});
}
function setupKeyboardTabs(container) {
  container.addEventListener('keydown',e=>{
    const tabs=[...container.querySelectorAll('[role="tab"]')];
    const current=tabs.indexOf(document.activeElement);if(current<0)return;
    let next=current;
    if(e.key==='ArrowRight'||e.key==='ArrowDown')next=(current+1)%tabs.length;
    else if(e.key==='ArrowLeft'||e.key==='ArrowUp')next=(current-1+tabs.length)%tabs.length;
    else if(e.key==='Home')next=0;else if(e.key==='End')next=tabs.length-1;else return;
    e.preventDefault();tabs[next].focus();tabs[next].click();
  });
}

// Play inline videos while they are in view.
const visibleAmbientVideos = new Set();
function syncAmbientVideo(video) {
  if (!visibleAmbientVideos.has(video) || video.hidden || motionPaused || document.hidden || dialog.open) {
    video.pause();
    return;
  }
  if (!video.getAttribute('src')) video.src = video.dataset.src;
  video.play().catch(() => {});
}
function selectAmbientVideo(video, id) {
  video.poster = poster(id);
  video.dataset.src = source(id);
  if (video.getAttribute('src') && video.getAttribute('src') !== video.dataset.src) {
    video.removeAttribute('src');
    video.load();
  }
  syncAmbientVideo(video);
}
const ambientObserver = new IntersectionObserver(entries => {
  entries.forEach(({target, isIntersecting}) => {
    if (isIntersecting) visibleAmbientVideos.add(target);
    else visibleAmbientVideos.delete(target);
    syncAmbientVideo(target);
  });
}, {threshold: .15});
$$('.ambient').forEach(video => ambientObserver.observe(video));
reducedMotion.addEventListener('change', event => {
  motionPaused = event.matches;
  document.dispatchEvent(new Event('vta-motion-change'));
  visibleAmbientVideos.forEach(syncAmbientVideo);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) $$('video').forEach(video => video.pause());
  else visibleAmbientVideos.forEach(syncAmbientVideo);
});

function setupGeneratedGallery() {
  const gallery = $('.generated-grid');
  const more = $('.generated-more');
  const entries = window.VTA_GENERATED_GALLERY;
  const batch = 8;
  let displayed = 0;

  function addPlans() {
    const first = displayed;
    for (const {id, title, scene} of entries.slice(first, first + batch)) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'generated-card';
      card.dataset.watch = id;
      card.dataset.title = title;
      card.setAttribute('aria-label', `Play generated plan: ${title} (${scene})`);

      const preview = document.createElement('video');
      preview.className = 'ambient';
      preview.dataset.src = source(id);
      preview.poster = poster(id);
      preview.preload = 'none';
      preview.muted = true;
      preview.loop = true;
      preview.playsInline = true;
      preview.setAttribute('aria-hidden', 'true');
      const caption = document.createElement('span');
      caption.className = 'generated-card-caption';
      caption.innerHTML = '<span><strong></strong><small></small></span><span aria-hidden="true">↗</span>';
      caption.querySelector('strong').textContent = title;
      caption.querySelector('small').textContent = scene;
      card.append(preview, caption);
      gallery.append(card);
      ambientObserver.observe(preview);
      displayed++;
    }
    more.hidden = displayed === entries.length;
    if (first) gallery.children[first]?.focus({preventScroll: true});
  }

  more.addEventListener('click', addPlans);
  addPlans();
}
setupGeneratedGallery();

// Instruction-following galleries use the user's full-frame curated clips.
function selectShowcase(id){
 const entry=data.showcases[id];const buttons=$$('[data-showcase]');setActive(buttons,buttons.find(b=>b.dataset.showcase===id));
 $('#instruction-panel').setAttribute('aria-labelledby',`showcase-tab-${id}`);
 $('#instruction-kind').textContent=entry.kind;$('#instruction-title').textContent=entry.title;$('#instruction-description').textContent=entry.description;$('#instruction-count').textContent=entry.count;
 $('#instruction-expand').dataset.watch=entry.video;$('#instruction-expand').dataset.title=entry.title;
 selectAmbientVideo($('#instruction-video'),entry.video);
}
$$('[data-showcase]').forEach(b=>b.addEventListener('click',()=>selectShowcase(b.dataset.showcase)));
selectShowcase('tasks');

// Task explorer.
$('.demo-nav').innerHTML=data.tasks.map((t,i)=>`<button role="tab" id="task-tab-${t.id}" aria-controls="demo-panel" aria-selected="${i===0}" tabindex="${i===0?0:-1}" class="${i===0?'active':''}" data-task="${t.id}"><span class="task-number">0${i+1}</span><span class="task-name">${t.name}<small>${t.short}</small></span><span class="task-arrow">↗</span></button>`).join('');
$('.demo-stage').id='demo-panel';$('.demo-stage').setAttribute('role','tabpanel');
function selectTask(id){
 const task=data.tasks.find(t=>t.id===id);
 const buttons=$$('[data-task]');setActive(buttons,buttons.find(b=>b.dataset.task===id));
 $('.demo-stage').setAttribute('aria-labelledby',`task-tab-${id}`);
 $('#demo-count').textContent=`0${data.tasks.indexOf(task)+1} / 05`;
 $('#demo-title').textContent=task.title;$('#demo-description').textContent=task.description;$('#demo-score').innerHTML=`${task.score}<span>%</span>`;
 $('#demo-route').hidden=id!=='track';
 if(id==='track')setActive($$('[data-route]'),$('[data-route="front"]'),'aria-pressed');
 selectAmbientVideo($('#demo-video'),task.video);
}
$$('[data-task]').forEach(b=>b.addEventListener('click',()=>selectTask(b.dataset.task)));
$$('[data-route]').forEach(b=>b.addEventListener('click',()=>{setActive($$('[data-route]'),b,'aria-pressed');selectAmbientVideo($('#demo-video'),`track-${b.dataset.route}`);}));
selectTask('track');

// Backbone comparison: linear axes are labeled for the selected metric.
function renderPrior(metric){
 const maximum=metric==='if'?100:10;
 $('#prior-bars').innerHTML=data.priors.map((row,index)=>{const mean=row[metric].reduce((a,b)=>a+b,0)/8;return `<div class="prior-bar ${row.ours?'ours':''}" style="--step:${index}"><div class="prior-bar-head"><span>${row.name}</span><strong>${mean.toFixed(2)}%</strong></div><div class="prior-track"><i class="chart-fill" style="--value:${mean/maximum*100}%"></i></div></div>`;}).join('')+`<div class="prior-axis"><span>0</span><span>${maximum/2}</span><span>${maximum}%</span></div>`;
 $('#prior-note').textContent=metric==='if'?'A trial counts when the generated video follows the instruction and the robot execution follows the video. GPT-6.1 Sol judges both checks. Scores are averaged across eight tasks.':'Eight-task mean task completion after target adaptation. These backbone-transfer results use the same evaluation setting as the paper’s comparison.';
}
$$('[data-prior-metric]').forEach(b=>b.addEventListener('click',()=>{setActive($$('[data-prior-metric]'),b,'aria-pressed');renderPrior(b.dataset.priorMetric);}));renderPrior('if');
const iclReference = $('#icl-reference');
const iclExecution = $('#icl-execution');
[iclReference, iclExecution].forEach(video => {
  video.defaultPlaybackRate = 2;
  video.playbackRate = 2;
});
iclExecution.addEventListener('playing', () => $('.icl-player').classList.add('is-playing'));
iclExecution.addEventListener('pause', () => $('.icl-player').classList.remove('is-playing'));

function selectICL(id){
 const entry=data.icl[id];const buttons=$$('[data-icl]');setActive(buttons,buttons.find(b=>b.dataset.icl===id));
 $('#icl-input-label').textContent=entry.label;$('#icl-title').textContent=entry.title;$('#icl-description').textContent=entry.description;
 iclReference.hidden=!!entry.image;$('#icl-image').hidden=!entry.image;
 if(entry.image){iclReference.pause();$('#icl-image').src=poster(entry.reference);}else selectAmbientVideo(iclReference,entry.reference);
 selectAmbientVideo(iclExecution,entry.execution);
}
$$('[data-icl]').forEach(b=>b.addEventListener('click',()=>selectICL(b.dataset.icl)));
selectICL('pour');

// Benchmark explorer. Tables remain available alongside the visual comparison.
let activeBenchmark='real';
function pretrainingLabel({hours,qualifier=''},compact=false){
 const amount=compact&&hours>=1000?`${format(hours/1000)}k`:hours.toLocaleString('en-US');
 return `${qualifier}${amount} h`;
}
function completionTimeLabel(seconds){
 return seconds>=60?`${format(seconds/60)} min`:`${seconds} s`;
}
function renderBenchmark(id){
 activeBenchmark=id;const b=data.benchmarks[id];const buttons=$$('[data-benchmark]');setActive(buttons,buttons.find(btn=>btn.dataset.benchmark===id));
 $('#benchmark-eyebrow').textContent=b.eyebrow;$('#benchmark-score').innerHTML=`${b.score}<span>%</span>`;$('#benchmark-title').textContent=b.title;$('#benchmark-description').textContent=b.description;$('#benchmark-protocol').textContent=b.protocol;
 $('#benchmark-score-label').textContent=id==='twin'?'CLEAN → RANDOM SUCCESS':'MEAN TASK SUCCESS';
 $('#benchmark-task').innerHTML=(id==='twin'?'':'<option value="mean">Mean success</option>')+b.tasks.map((t,i)=>`<option value="${i}">${t}</option>`).join('');
 renderBenchmarkBars();
 const pretrainingColumn=id==='dojo'?'<th>Embodied pretraining</th>':'';
 const completionColumn=id==='real'?'<th>Avg. completion time</th>':'';
 $('#benchmark-table').innerHTML=`<table><caption class="sr-only">${b.eyebrow} task success percentages</caption><thead><tr><th>Method</th>${pretrainingColumn}${b.tasks.map(t=>`<th>${t}</th>`).join('')}${id==='twin'?'':'<th>Mean</th>'}${completionColumn}</tr></thead><tbody>${b.rows.map(r=>`<tr class="${r.ours?'ours':r.beforeRL?'before-rl':''}"><td>${r.name}</td>${r.pretraining?`<td>${pretrainingLabel(r.pretraining)}</td>`:''}${r.scores.map(s=>`<td>${format(s)}</td>`).join('')}${id==='twin'?'':`<td>${format(r.average)}</td>`}${r.completionSeconds?`<td>≈${completionTimeLabel(r.completionSeconds)}</td>`:''}</tr>`).join('')}</tbody></table>`;
}
function renderBenchmarkBars(){
 const b=data.benchmarks[activeBenchmark],metric=$('#benchmark-task').value;
 const rows=b.rows.map(r=>({...r,value:metric==='mean'?r.average:r.scores[Number(metric)]})).sort((a,b)=>b.value-a.value);
 const showPretraining=activeBenchmark==='dojo';
 const showCompletion=activeBenchmark==='real';
 const bidirectional=showPretraining||showCompletion;
 const axisMax=showPretraining?Math.max(40,Math.ceil(rows[0].value/20)*20):100;
 const secondaryAmount=row=>showPretraining?row.pretraining.hours:row.completionSeconds;
 const secondaryMax=bidirectional?Math.max(...rows.map(secondaryAmount)):0;
 const compression=showPretraining?1000:15;
 const secondaryPosition=amount=>100*Math.log1p(amount/compression)/Math.log1p(secondaryMax/compression);
 const positions=[0,25,50,75,100];
 const ticks=positions.map(position=>`<span style="--tick:${position}%">${axisMax*position/100}</span>`).join('');
 const secondaryTickValues=showPretraining?[0,1000,5000,20000,secondaryMax]:showCompletion?[0,15,60,300,secondaryMax]:[];
 const secondaryTicks=secondaryTickValues.map(amount=>{
  const label=amount===0?'0':showPretraining?`${amount/1000}k`:completionTimeLabel(amount);
  return `<span style="--tick:${secondaryPosition(amount)}%">${label}</span>`;
 }).join('');
 const columns=rows.map((row,index)=>`
  <div class="benchmark-column ${row.ours?'ours':row.beforeRL?'before-rl':''}" role="listitem" style="--value:${row.value/axisMax*100}%;--step:${index}">
   <span class="benchmark-column-name">${row.name}</span>
   <span class="benchmark-column-track">
    <i class="chart-fill" aria-hidden="true"></i>
    <strong class="benchmark-column-value">${format(row.value)}%</strong>
   </span>
   ${bidirectional?`<span class="benchmark-secondary-track${secondaryAmount(row)===0?' is-zero':''}" style="--secondary-value:${secondaryPosition(secondaryAmount(row))}%">
    ${secondaryAmount(row)?`<i class="chart-fill" aria-hidden="true"></i>`:''}
    <strong class="benchmark-secondary-value">${showPretraining?pretrainingLabel(row.pretraining,true):`≈${completionTimeLabel(row.completionSeconds)}`}</strong>
   </span>`:''}
  </div>`).join('');
 $('#benchmark-bars').classList.toggle('has-many-columns',rows.length>5);
 const note=$('#benchmark-secondary-note');
 note.hidden=!bidirectional;
 if(bidirectional) note.innerHTML=showPretraining
  ?'<strong>↓ Additional embodied pretraining (hours)</strong> Compressed scale. Bars use the reported estimates or lower bounds and exclude target adaptation and online RL.'
  :'<strong>↓ Average task completion time</strong> Approximate averages across all five tasks, shown on a compressed time scale.';
 $('#benchmark-bars').innerHTML=`<div class="benchmark-plot${bidirectional?' is-bidirectional':''}${showCompletion?' has-completion-time':''}" style="--columns:${rows.length}">
  <div class="benchmark-ticks" aria-hidden="true">${ticks}</div>
  ${bidirectional?`<div class="benchmark-ticks benchmark-secondary-ticks" aria-hidden="true">${secondaryTicks}</div>`:''}
  <div class="benchmark-columns" role="list">${columns}</div>
 </div>`;
}
$$('[data-benchmark]').forEach(b=>b.addEventListener('click',()=>renderBenchmark(b.dataset.benchmark)));$('#benchmark-task').addEventListener('change',renderBenchmarkBars);renderBenchmark('real');
$$('[data-result-link]').forEach(a=>a.addEventListener('click',()=>renderBenchmark(a.dataset.resultLink)));

// All viewports in a replay use the same decoded frame.
for (const replay of $$('[data-replay-grid]')) {
  const video = replay.querySelector('video');
  const [columns, rows] = replay.dataset.replayGrid.split(',').map(Number);
  const views = [...replay.querySelectorAll('[data-replay-tile]')].map(canvas => ({
    canvas, context: canvas.getContext('2d'), tile: Number(canvas.dataset.replayTile),
    cropY: Number(canvas.dataset.replayY || 0)
  }));
  const still = new Image();
  function paint(source) {
    const width = (source.videoWidth || source.naturalWidth) / columns;
    const height = (source.videoHeight || source.naturalHeight) / rows;
    for (const {canvas, context, tile, cropY} of views) {
      const top = Math.floor(tile / columns) * height + cropY;
      context.drawImage(source, tile % columns * width, top, width, canvas.height,
        0, 0, canvas.width, canvas.height);
    }
  }
  let frame = null;
  const precise = typeof video.requestVideoFrameCallback === 'function';
  function schedule() {
    if (frame !== null) return;
    frame = precise ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
  }
  function draw() {
    frame = null;
    if (video.readyState >= 2) paint(video);
    if (!video.paused) schedule();
  }
  still.addEventListener('load', () => {
    if (video.readyState < 2) paint(still);
  }, {once: true});
  still.src = video.poster;
  video.addEventListener('loadeddata', () => paint(video));
  video.addEventListener('playing', () => {
    replay.classList.add('is-playing');
    schedule();
  });
  video.addEventListener('pause', () => {
    replay.classList.remove('is-playing');
    if (frame === null) return;
    if (precise) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    frame = null;
  });
}

// Interpolate the illustrative wrist annotations on the decoded video clock.
function attachGripperOverlay(video, initialId){
 const layer=document.createElementNS('http://www.w3.org/2000/svg','svg');
 layer.setAttribute('class','synth-gripper-overlay');
 layer.setAttribute('viewBox','0 0 240 135');
 layer.setAttribute('preserveAspectRatio','none');
 layer.setAttribute('aria-hidden','true');
 layer.innerHTML=['L','R'].map(arm=>`
  <g class="synth-arm arm-${arm.toLowerCase()}">
   <g class="wrist-pose">
    <path class="wrist-axis axis-x" d="M0 0h15m-3-1.8 3 1.8-3 1.8"/>
    <path class="wrist-axis axis-y" d="M0 0 -3 10m-.5-3 0.5 3 2-2.1"/>
    <path class="wrist-axis axis-z" d="M0 0 -8 -8m3.2.9-3.2-.9.7 3.1"/>
    <path class="gripper-base" d="M-2.5-3H6v6h-8.5z"/>
    <path class="gripper-finger upper" d="M6-2.4h10l2 1.6"/>
    <path class="gripper-finger lower" d="M6 2.4h10l2-1.6"/>
    <circle class="wrist-origin" r="1.3"/>
   </g>
   <g class="wrist-tag"><rect x="-3.8" y="-3.8" width="7.6" height="7.6" rx="1.7"/><text y="1.7">${arm}</text></g>
  </g>`).join('');
 video.parentElement.append(layer);
 const arms=[...layer.querySelectorAll('.synth-arm')].map(group=>({
  group,pose:group.querySelector('.wrist-pose'),tag:group.querySelector('.wrist-tag'),
  upper:group.querySelector('.upper'),lower:group.querySelector('.lower')
 }));
 let tracks;
 let frameRequest=null;
 const decodedFrames=typeof video.requestVideoFrameCallback==='function';

 function paint(time){
  arms.forEach(({group,pose,tag,upper,lower},index)=>{
   const track=tracks[index];
   const next=track.findIndex(sample=>sample[0]>=time);
   const a=track[next<0?track.length-1:Math.max(0,next-1)];
   const b=track[next<0?track.length-1:next];
   const mix=a===b?0:(time-a[0])/(b[0]-a[0]);
   const interpolate=(key,fallback=1)=>{
    const start=a[key]??fallback;
    return start+((b[key]??fallback)-start)*mix;
   };
   const x=interpolate(1);
   const y=interpolate(2);
   const angle=a[3]+(((b[3]-a[3]+540)%360)-180)*mix;
   const aperture=interpolate(4);
   const scale=interpolate(5);
   const jaw=aperture*30;
   group.setAttribute('transform',`translate(${x} ${y})`);
   group.setAttribute('opacity',interpolate(6));
   pose.setAttribute('transform',`rotate(${angle}) scale(${scale})`);
   upper.setAttribute('transform',`rotate(${-jaw} 6 -2.4)`);
   lower.setAttribute('transform',`rotate(${jaw} 6 2.4)`);
   tag.setAttribute('transform',`translate(0 ${y<15?11:-11})`);
  });
 }
 function tick(now,metadata){
  frameRequest=null;
  paint(metadata?.mediaTime??video.currentTime);
  if(!video.paused) schedule();
 }
 function schedule(){
  if(frameRequest!==null) return;
  frameRequest=decodedFrames?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
 }
 function stop(){
  if(frameRequest!==null){
   if(decodedFrames) video.cancelVideoFrameCallback(frameRequest);
   else cancelAnimationFrame(frameRequest);
   frameRequest=null;
  }
  paint(video.currentTime);
 }
 function select(id){
  const {left,right}=window.VTA_SYNTH_GRIPPERS[id];
  tracks=[left,right];
  paint(0);
 }
 select(initialId);
 video.addEventListener('playing',schedule);
 video.addEventListener('pause',stop);
 video.addEventListener('ended',stop);
 ['loadeddata','seeked'].forEach(event=>video.addEventListener(event,()=>paint(video.currentTime)));
 return select;
}

// The selected synthetic trajectory shares one player with its filmstrip.
const synthTabs=$$('[data-synth]');
const synthVideo=$('#synth-video');
const selectGrippers=attachGripperOverlay(synthVideo,$('[data-synth][aria-selected="true"]').dataset.synth);
synthTabs.forEach(tab=>tab.addEventListener('click',()=>{
 const id=tab.dataset.synth;
 const title=tab.textContent.trim();
 const expand=$('#synth-expand');
 setActive(synthTabs,tab);
 $('#synth-panel').setAttribute('aria-labelledby',tab.id);
 $('#synth-title').textContent=title;
 expand.dataset.watch=id;
 expand.dataset.title=`Generated trajectory · ${title}`;
 synthVideo.setAttribute('aria-label',`Generated trajectory: ${title}`);
 selectAmbientVideo(synthVideo,id);
 selectGrippers(id);
}));
$$('[role="tablist"]').forEach(setupKeyboardTabs);

// Accessible full-size video / figure viewer.
let mediaTrigger=null;
function openMedia(button,isImage=false){
 mediaTrigger=button;$$('video').forEach(v=>v.pause());
 $('#dialog-title').textContent=button.dataset.title;
 const content=$('#dialog-content');content.replaceChildren();
 if(isImage){const img=new Image();img.src=poster(button.dataset.image);img.alt=button.dataset.title;const link=document.createElement('a');link.href=img.src;link.target='_blank';link.rel='noopener';link.className='figure-original';link.textContent='Open full-resolution figure ↗';content.append(img,link);}
 else{
  const id=button.dataset.watch;
  const v=document.createElement('video');v.controls=true;v.playsInline=true;v.src=source(id);v.poster=poster(id);v.setAttribute('aria-label',button.dataset.title);
  if(window.VTA_SYNTH_GRIPPERS[id]){
   const stage=document.createElement('div');
   stage.className='synth-trajectory';stage.append(v);content.append(stage);
   attachGripperOverlay(v,id);
  }else content.append(v);
 }
 dialog.showModal();if(!isImage)content.querySelector('video').play().catch(()=>{});
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-watch]');
  if (button) openMedia(button);
});$$('[data-image]').forEach(b=>b.addEventListener('click',()=>openMedia(b,true)));
$('#dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
dialog.addEventListener('close',()=>{$('#dialog-content').querySelectorAll('video').forEach(v=>{v.pause();v.removeAttribute('src');v.load();});$('#dialog-content').replaceChildren();mediaTrigger?.focus();visibleAmbientVideos.forEach(syncAmbientVideo);});

const menu=$('.menu-toggle');menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');$('#nav-links').classList.toggle('open',open);});
function closeMenu(){menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-label','Open navigation');$('#nav-links').classList.remove('open');}
$$('.nav-links a').forEach(a=>a.addEventListener('click',closeMenu));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus();}});
function updateNavigation() {
  const header = $('.nav-shell');
  header.classList.toggle('is-on-hero', $('.landing').getBoundingClientRect().bottom > header.offsetHeight);
  const links = $$('.nav-links a');
  let active = '';
  links.forEach(link => {
    if ($(link.hash).getBoundingClientRect().top <= 180) active = link.hash;
  });
  links.forEach(link => link.classList.toggle('active', link.hash === active));
}
updateNavigation();window.addEventListener('resize',updateNavigation);
let ticking=false;window.addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(()=>{const height=document.documentElement.scrollHeight-innerHeight;$('.reading-progress').style.width=`${height>0?scrollY/height*100:0}%`;updateNavigation();ticking=false;});ticking=true;}},{passive:true});
$('#resource-links').innerHTML=['paper','code'].map(key=>{const label=key==='paper'?'Paper':'Code';const url=window.VTA_RESOURCES[key];if(url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=`${label} ↗`;return a.outerHTML;}return `<span class="resource-pending">${label}<span>RELEASE FORTHCOMING</span></span>`;}).join('');
$('#copy-citation').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#bibtex').textContent);$('#copy-status').textContent='Citation copied.';$('#copy-citation').textContent='Copied ✓';}catch{$('#copy-status').textContent='Select and copy the BibTeX text below.';}});
