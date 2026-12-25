# Lamplighter

Run the wet rooftops of a blacked-out city, throw your flame ahead to light its lamps, and catch it again before the dark catches you.

## Play

**[Play it in your browser](https://lance6x5.github.io/lamplighter/)**

To run your own copy, there is nothing to install or build. From this folder:

```powershell
python -m http.server 8000 --protocol HTTP/1.1
```

Then open http://localhost:8000. It needs a browser with WebGL 2.

- **Steer:** A and D or the arrow keys; on touch, drag on the left side
- **Jump and glide:** Space, held; on touch, tap and hold the right side
- **Throw your flame:** click or E; on touch, the flame button
- **Pause:** Esc or P. **Start again:** R

## Licenses

- Three.js 0.186.1: MIT, in `vendor/three/LICENSE`
- Almendra and Alegreya Sans: SIL Open Font License 1.1, in `assets/fonts/`
- All models, textures and sounds are made by the code in this repo
