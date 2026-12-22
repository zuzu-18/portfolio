# Portfolio

The personal site of Pradeep G, a DevOps engineer in Chennai.

The opening scene is a 3D container ship built with Three.js. Visitors can send a storm, shake a container, or run a rolling, blue/green or canary release across all 216 containers.

## Run it locally

There is no build step.

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Files

| File | What it is |
|---|---|
| `index.html` | The page, its styles and the smaller demos |
| `sea.js` | The 3D scene |
| `sea.jpg` | Shown instead when a device cannot run WebGL |
| `pradeep.webp`, `pradeep.jpg` | The photo, with a JPEG for older browsers |
| `social.jpg` | The preview image shown when the page is shared |
| `three.min.js` | Three.js r149, MIT licence |
| `archivo.woff2` | Archivo font, SIL Open Font License |

## Deploy

Any static host works. On Vercel, import this repository, choose the "Other" preset and leave the build settings empty.
