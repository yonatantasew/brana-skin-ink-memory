# BRANA — Skin, Ink & Memory
Live Three.js exhibition based on the exact seven camera stops and 57 mesh artifact of the original standalone Brana exhibition. The real archival folio is [Walters W.850 fol.97r](https://art.thewalters.org/object/W.850.97R/) (CC0); the wooden mount is interpretive.

Blender remains the source of detailed mesh geometry, not an animation playback system. The browser calculates continuous camera paths from seven authored anchors and four mathematically expressed modest arcs, with time-based easing; chapter lighting and the viewer-controlled raking light run in Three.js. A fitted portrait camera adapts to the actual model bounds. No rendered camera or extra heritage sections.

The first-frame 3D payload is a meshopt/gzip model and eleven small material maps. Original geometry and full materials are retained as fallbacks or progressive upgrades. Six archival crops offer immediate smaller previews and the same original-resolution source inspection; no camera metadata request is needed. The model-download progress bar reports real downloaded bytes when content length is available. Separate renderer vs. asset errors preserve access to archival details.

camera-rig.mjs is the editable runtime camera and light choreography. tools/prepare.py generates image previews, camera anchors and crop metadata; tools/compress.mjs uses glTF-Transform and Meshoptimizer to compress model geometry. The old camera JSON is retained as a reference/test fixture. Three.js and meshoptimizer license files are in assets/three. Material maps: Poly Haven and ambientCG, CC0; credits inside exhibition.

## Camera-aware loading and tiled archival inspection

The opening frame uses a lightweight live mesh and material maps; the exact detailed model follows. Idle work now fetches medium-resolution wide-view colors (0.66 MB rather than 7.02 MB of full-color maps), and the camera requests full-resolution materials only when relevant close-ups approach. The next chapter warms its relevant medium maps; obsolete queued full-resolution requests are dropped.

Archival inspection displays a preview immediately, adds a medium preview on intermediate zoom, and requests just the visible 256px lossless WebP tiles near or beyond native pixel scale. A preview remains underneath while each tile loads. Original source crops are retained for fallback where a full-image transfer is smaller or a tile fails. All 1,488 tiles were compared pixel-by-pixel with the decoded original source crops. `tools/build-archive-tiles.py` regenerates the tile atlas, per-tile cost manifest and medium previews. The 99 MB of tile data is deployment storage, never an upfront page download.

## First live frame

A small opening-only live mesh derived from Blender geometry is progressively replaced by the *original* full model, without moving the camera. Opening material maps are smaller and the hidden preloaded folio is reused on the mesh. The full model is prioritized ahead of optional upgrades. `tools/build-opening-model.mjs` and `tools/build-opening-textures.py` reproduce the opening assets. See `PERFORMANCE.md` for cold-cache test results.
