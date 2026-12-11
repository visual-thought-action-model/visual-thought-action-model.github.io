"""Pack RoboDojo plans and synchronized execution views into one playback clock."""
import os
import subprocess
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
SOURCE = SITE.parent / 'src' / 'page_video' / 'diverse_grasp'
OUTPUT = SITE / 'assets' / 'method' / 'basket'
FFMPEG = os.environ.get('VTA_FFMPEG', 'ffmpeg')
# Source seconds for the lead-in, approach, contact, lift, and end of useful motion.
# Each execution triple uses its ego-view landmarks unchanged for the wrist views.
CASES = (
    ('双臂合作提框', (0.83, 1.14, 2.12, 2.57, 3.02), (0.37, 0.66, 2.20, 3.20, 4.18)),
    ('左臂夹提手下段_低位', (0.72, 1.02, 1.62, 2.28, 3.02), (0.12, 0.43, 1.38, 3.12, 4.47)),
    ('右臂夹提手侧弧段', (1.39, 1.73, 2.37, 2.68, 3.02), (1.62, 1.98, 2.91, 3.43, 4.55)),
    ('右臂抓右沿_提手根部', (0.67, 0.98, 1.57, 2.01, 2.31), (0.26, 0.57, 1.53, 2.45, 3.11)),
)
TRACKS = ('plan.mp4', 'simulation_ego.mp4', 'simulation_left_wrist.mp4', 'simulation_right_wrist.mp4')
FPS, CHUNK, WIDTH, HEIGHT = 25, 10, 320, 240
FRAMES = 110
TARGET_TIMES = (0.0, 0.68, 1.78, 2.82, 4.28)


def align_timestamps(source_times):
    # Normalize to the first decoded frame of the trim. Frame-level source timing
    # is only approximate, so this avoids a different blank lead-in per camera.
    relative_time = '(PTS-STARTPTS)*TB'
    offsets = [time - source_times[0] for time in source_times]
    segments = [
        f'({target:.6f}+(({relative_time})-{start:.6f})*{(next_target-target)/(end-start):.8f})'
        for start, end, target, next_target in zip(offsets, offsets[1:], TARGET_TIMES, TARGET_TIMES[1:])
    ]
    expression = segments[-1]
    for end, segment in reversed(list(zip(offsets[1:-1], segments[:-1]))):
        expression = f'if(lt({relative_time},{end:.6f}),{segment},{expression})'
    return f"trim=start={source_times[0]}:end={source_times[-1]},settb=AVTB,setpts='{expression}/TB'"


def ffmpeg(args):
    subprocess.run([FFMPEG, '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def build():
    observations = OUTPUT / 'observations'
    observations.mkdir(parents=True, exist_ok=True)
    inputs, filters, labels, positions = [], [], [], []
    for col, (directory, plan_times, execution_times) in enumerate(CASES):
        for row, filename in enumerate(TRACKS):
            index = col * len(TRACKS) + row
            inputs += ['-threads', '1', '-i', str(SOURCE / directory / filename)]
            timing = align_timestamps(plan_times if row == 0 else execution_times)
            label = f'[v{index}]'
            filters.append(
                f'[{index}:v]{timing},scale={WIDTH}:{HEIGHT}:flags=lanczos,setsar=1,'
                f'tpad=stop_mode=clone:stop_duration=0.40,'
                f'minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:search_param=12,'
                f'trim=end_frame={FRAMES},setpts=N/({FPS}*TB){label}'
            )
            labels.append(label)
            positions.append(f'{col * WIDTH}_{row * HEIGHT}')
    filters.append(f'{"".join(labels)}xstack=inputs={len(labels)}:layout={"|".join(positions)}[packed]')
    video = OUTPUT / 'sequence.mp4'
    ffmpeg([
        *inputs, '-filter_complex_threads', '4', '-filter_complex', ';'.join(filters), '-map', '[packed]',
        '-frames:v', str(FRAMES), '-an', '-c:v', 'libx264', '-threads', '4', '-crf', '19',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(video)
    ])
    ffmpeg([
        '-i', str(video), '-vf', f'select=not(mod(n\\,{CHUNK}))', '-fps_mode', 'vfr',
        '-start_number', '0', '-c:v', 'libwebp', '-quality', '83', str(observations / '%02d.webp')
    ])
    ffmpeg(['-i', str(video), '-vf', f'crop={WIDTH}:{HEIGHT}:0:0', '-frames:v', '1', str(OUTPUT / 'first-frame.webp')])
    print(f'{len(CASES)} branch plans, {len(CASES) * 3} synchronized views and {FRAMES//CHUNK} observation boundaries.')


if __name__ == '__main__':
    build()
