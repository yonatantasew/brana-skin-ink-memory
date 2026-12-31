# BRANA — Skin, Ink & Memory

A standalone, scroll-driven live 3D exhibition of an Ethiopian manuscript folio. Explore seven cinematic focal points and inspect the original archival pixels. No rendered camera, audio or external website sections.

The archival folio is [Walters W.850, fol. 97r](https://art.thewalters.org/object/W.850.97R/) (CC0). The wooden mount, lacing and relief are an interpretive reconstruction, not documentation of the original artifact. Materials: [Poly Haven Rough Wood](https://polyhaven.com/a/rough_wood), [Brown Leather](https://polyhaven.com/a/brown_leather), and [ambientCG](https://ambientcg.com/) (CC0). Three.js is MIT-licensed; see assets/three/LICENSE.

## Live Three.js edition

Blender supplies the detailed artifact geometry. The browser calculates the seven-shot continuous camera choreography and lighting (see `camera-rig.mjs`). Explore mode includes viewer-controlled raking light, and the portrait camera adjusts to the model bounds.

The initial 3D model and material payload uses meshopt compression and small material maps. Full-resolution surfaces and archival crops progressively load; original geometry is retained as a fallback. No pre-rendered camera sequence.

Serve this directory using any static web server. WebGL 2 is required for the live camera; archival close-ups remain available without it.
