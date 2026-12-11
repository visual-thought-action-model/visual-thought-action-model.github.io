import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const galleryScript = new URL('../data.js', import.meta.url);
const context = {window: {}};
runInNewContext(readFileSync(galleryScript, 'utf8'), context);
const ffmpeg = process.env.VTA_FFMPEG ?? 'ffmpeg';
const groups = Object.fromEntries(Object.entries(context.window.VTA_MEDIA_GROUPS)
  .flatMap(([group, ids]) => ids.map(id => [id, group])));
const outputDirectory = new URL('../assets/hero/globe/', import.meta.url);
mkdirSync(outputDirectory, {recursive: true});

for (const {id} of context.window.VTA_GALLERY) {
  const input = new URL('../assets/' + groups[id] + '/' + id + '.mp4', import.meta.url);
  const output = new URL(id + '.mp4', outputDirectory);
  const temporary = new URL(id + '.partial.mp4', outputDirectory);
  try {
    execFileSync(ffmpeg, [
      '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', fileURLToPath(input),
      '-map', '0:v:0', '-an', '-vf', 'scale=384:-2:flags=lanczos,fps=20',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      fileURLToPath(temporary)
    ], {stdio: 'inherit'});
    renameSync(temporary, output);
  } finally {
    rmSync(temporary, {force: true});
  }
}
console.log('Built ' + context.window.VTA_GALLERY.length + ' globe video previews.');
