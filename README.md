# Phenotype

**Your photo decides the controls.** Upload a photo and the app reads it: main colors, areas, light, haze, texture, lines, repeats, symmetry, horizon and subject. Each thing it finds becomes a variable you can move, animate, or push far past normal. A sunset and a brick wall get different panels.

Everything runs in your browser. Photos are never uploaded.

## Using it

- **Simple** (first visit): choose a photo, move its five strongest traits, **Surprise me**, **Push it further**, Save.
- **My setup**: starts as a copy of Simple. *Add or remove* ticks the settings you want.
- **Full**: everything.

Drag on the photo to change the color under the pointer: sideways turns the hue, up and down changes the brightness. Tap to see where a color is. Wheel or pinch zooms; right-drag or two fingers move the photo. Hold **O** or *Hold for original* to compare.

| Section | What it holds |
|---|---|
| This photo | What was found, the five strongest traits, and *Push it further*, which multiplies every change |
| Colors | Up to 8 main colors: hue, vividness, brightness, and *reach* (how much of the photo it takes over) |
| Areas | Up to 6 areas: hue, vividness, brightness, detail, melt, ripple |
| Light | Turn or strengthen the photo's own light, relief, contrast, haze |
| Texture | Four sizes of detail, from grain to big masses |
| Structure | Brush along edges, drag, and, when found: swirl / pull / echo the subject, bend the lines, strengthen or break the pattern, mirror, reflect at the horizon |
| Second photo | Give this photo another one's colors, light, texture, lines or picture |
| Animate | Up to three traits moving in a seamless loop; export as MP4 or WebM |

A trait that isn't in the photo isn't offered, and the panel says which ones were left out. **Save traits** keeps your changes as a file you can load onto another photo.

It doesn't use an AI model, so it can't tell a face from a wall. It names what it sees by color, texture and place ("Pale blue, smooth, top").

## How it reads a photo

On a copy about 360 px long, in OKLab color:

1. **Colors**: k-means++ clusters, near twins merged.
2. **Areas**: superpixels (SLIC) merged by color, texture and position. Their edges are then fitted to the full-size photo's own edges.
3. **Light**: a least-squares light plane over the lightness. Offered only when it explains enough of the photo. Haze uses the dark channel.
4. **Lines**: the structure tensor, which also gives the brush its direction at every point.
5. **Repeats and mirror**: peaks of the autocorrelation, and the best mirror axis.
6. **Horizon**: the row where most columns change the same way at once.
7. **Subject**: where the photo differs most from its own average.

WebGL1 shaders apply the changes. With nothing changed, the result matches the photo to within 1/255.

## Files

| File | |
|---|---|
| `index.html`, `phenotype.css` | page and styles |
| `main.js` | panels, history, dragging, animation, export |
| `engine/analyze.js` | reads the photo |
| `engine/params.js` | every variable, which ones a photo gets, values to shader numbers |
| `engine/renderer.js` | shaders and drawing |
| `engine/looks.js` | presets and the sample picture |
| `engine/video.js` | MP4 / WebM writer |
| `snicker-kit.js/.css` | own copy of the shared kit, with Simple / My setup / Full (same as Pinax) |
| `snicker-ui.js` | shared themes and export file names |
| `test/` | `npm test` (needs Chrome, playwright, glslangValidator, ffprobe) |

No build step and no libraries. It opens from disk by double-clicking `index.html`; themes and the shelf need it to be on a website or local server.

## Changelog

- **1.0.1** — **Simple** now has the theme picker, shelf, fullscreen and help buttons too.
- **1.0.0** — First release: your photo decides which controls you get, from its colors and light to its patterns and horizon.

## License

MIT © 2026 Brad Stefanov (snicker02)

Created with help from Claude AI
