# Portfolio

The personal site of Pradeep G, a DevOps engineer in Chennai.

Live at https://portfolio-mauve-two-o77v1s9l4d.vercel.app

216 cubes, one for each container I looked after, float behind the pages. They move away from the cursor and change shape as you scroll. Halfway down the home page they build a ship, which can run a rolling, blue/green or canary release.

## Run it locally

There is no build step.

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Files

| File | What it is |
|---|---|
| `index.html`, `work.html`, `projects.html`, `about.html` | The pages |
| `ship.html`, `sea.js` | The full 3D ship |
| `app.css`, `app.js` | Shared styles, interactions and demos |
| `hire.js` | The email panel behind the Hire me button |
| `scene.js` | The 216 cubes |
| `sea.jpg` | Shown on the ship page when a device cannot run WebGL |
| `pradeep.webp`, `pradeep.jpg` | The photo, with a JPEG for older browsers |
| `Pradeep_G_Resume.pdf` | The resume behind the Download resume buttons |
| `chatbot.webp` | A screenshot of the live chatbot |
| `social.jpg` | The preview image shown when a page is shared |
| `three.min.js` | Three.js r149, MIT licence |
| `sora.woff2`, `geist.woff2` | Sora and Geist fonts, SIL Open Font License |

## Deploy

Any static host works. On Vercel, import this repository, choose the "Other" preset and leave the build settings empty.
