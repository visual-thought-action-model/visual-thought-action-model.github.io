# Project site media

The original footage stays in `../../src/page_video/`. This folder contains only the web-sized material used by the site and earlier web exports kept for reference.

| Directory | Contents |
| --- | --- |
| `brand/`, `fonts/` | ByteDance Seed branding and local fonts |
| `hero/` | Homepage backgrounds, previous hero edits, and the 84-tile generated and execution globe video and posters in `hero/globe/` |
| `story/` | World-knowledge video wall and robot illustration in the research introduction |
| `method/basket/` | Four RoboDojo basket plans and their synchronized simulation camera views, packed into one MP4. The images in `observations/` are sampled every ten frames. |
| `method/architecture/` | Full paper pipeline figure |
| `method/reward-reference/` | Source frames from the previous method illustration |
| `demos/` | Instruction-following and multimodal in-context demonstrations |
| `results/` | Real-robot examples and video backbone comparisons |
| `learning/` | Dense video reward examples and synthetic demonstrations |
| `research/` | Paper teaser |

The Gallery reuses clips from `demos/`, `results/`, and `learning/`. Its generated plans are in `sphere/`. Shared file IDs and directories are declared in `../data.js`. The homepage globe includes 64 generated plans and 20 execution clips.

The learning replay keeps the time-aligned ego plan and all three RoboDojo views on one video timeline.

The methods replay is built from `src/page_video/diverse_grasp` using `python3 scripts/build-basket-demo.py`. Plans and execution views are trimmed and aligned at approach, grasp, and lift before motion-compensated interpolation to 25 fps. Its 5-step row is a visual approximation made from the corresponding plan. All three execution cameras are the matching RoboDojo simulation views.

The three looping strips in `story/world-gallery/` use 15 short, silent, reframed excerpts from public third-party sources. They do not use VTA experiment footage. The homepage lists source credits.

| Source | Footage used |
| --- | --- |
| [Blender Studio / Foundation](https://studio.blender.org/films/) | *Coffee Run*, *WING IT!*, and *Caminandes: Llamigos*. The first two are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); *Llamigos* is [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). |
| [DataDensity](https://d3pa0ejgq7l6oj.cloudfront.net/) and [SignIQ Lab](https://signiq-lab.ai/samples/signiq-egocentric-pickpack) | First-person food preparation and pick-and-pack footage from their public video galleries |
| [UMI](https://umi-gripper.github.io/) | Handheld gripper demonstrations from the cup and dish data collection videos |
| [DROID](https://droid-dataset.github.io/) | Real-robot cooking, cleaning, and apple-pickup policy demos |

The adjacent robot is an editorial illustration created with ImageGen.
