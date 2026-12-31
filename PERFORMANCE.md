# Brana validation — December 31, 2026

## GPU-enabled Mac browser, cold-cache A/B

Local no-cache HTTP server with an aggregate cap of 1.6 Mb/s and 150 ms request delay, raw assets (no server-side compression). Baseline matches the public Three.js commit dbbdb56; candidate adds camera-aware texture tiers, tiled archival view, responsive fixes. Three real WebGL runs in the same Mac browser. Timings include browser execution and are measurements in this controlled setup, not promises of CDN/mobile timings. The portrait run uses a resized Mac browser; it is not physical-device data.

| Metric | Current desktop 1280×720 | Optimized desktop 1280×720 | Optimized portrait 390×844 |
|---|---:|---:|---:|
| First render submission | 12.251 s | 11.658 s | 11.679 s |
| Approximate live paint (two RAFs after initial render) | 12.257 s | 11.662 s | 11.683 s |
| Opening priority textures transferred | 49.541 s | 16.863 s | 16.899 s |
| Median frame callback interval, 9s scroll sweep | 8.3 ms | 8.3 ms | 8.3 ms |
| 95th percentile frame callback interval | 9.1 ms | 9.1 ms | 9.0 ms |
| Render submissions during sweep | 1079 | 1078 | 1077 |
| Resource bytes at first render (including JS/CSS) | 2,224,613 | 2,234,226 | 2,234,226 |
| Resource bytes by end of sweep | 9,830,689 | 3,854,240 | 3,854,240 |

The opening priority texture set uses medium-wide-view maps in the candidate rather than full detail, by design. Subsequent close-up assets continue loading only when relevant. The callback intervals are measured on a 120 Hz Mac and are not GPU-completion timings or phone FPS. Original mesh (118,714 vertices) is unchanged. The tests do not establish a bottleneck requiring geometry decimation; retain craftsman detail.

On the published private preview, the Mac GPU showed the wide scene and live close-ups; observed asset inventory contained only first/medium assets at opening, then full leather/wood materials on scroll. A 390×844 viewport showed the native-pixel magnifier loading six tiles, retaining the preview beneath, without fetching the entire ornament crop.

## Responsive changes
- Word separation preserved when planned desktop line breaks are hidden.
- Portrait wide camera gives the artifact more side clearance.
- Archive picker is a fixed three-column, two-row grid on phone widths, using observed controls/picker heights to reserve space above them. Tested at 390×844 and 320×568 on the Mac; both 8px gaps remain clear and all six buttons are visible and reachable.
- No rendered sequence introduced.

## First-frame optimization (follow-up)

The previous experiment deferred background details but required 803,883-byte mesh plus 307,482-byte initial materials before showing the first frame. The new opening loads a 105,603-byte live LOD (10,679 triangles, all 57 artifact nodes and all five materials) and 114,806-byte opening textures. This is 220,409 bytes (80.2% less geometry + material payload). The exact compressed full artifact is unchanged: 231,384 triangles, 118,714 vertices. The calculation of the camera's portrait framing uses the full model's canonical bounds so switching the mesh does not recalculate framing. The opening folio image is reused as the parchment texture; module fetches begin in parallel. Full geometry is prioritized ahead of optional textures immediately after first paint (Save-Data waits until exploration).

Controlled cold GPU-browser tests on the same Mac, local 1.6 Mb/s, 150 ms delay, no cache:

| Test | Prior optimized | First-frame build |
|---|---:|---:|
| Desktop first render (uncompressed scripts) | 11.658 s | 6.676 s |
| Portrait first render (uncompressed scripts) | 11.679 s | 6.642 s |
| Desktop first render (gzip scripts/CSS) | 8.315 s | 3.006 s |
| Desktop transfer before first render (gzip) | 1,544,076 bytes | 456,814 bytes |
| Desktop original full geometry rendered (gzip) | 8.315 s | 7.550 s |

The displayed opening LOD was inspected at desktop and portrait dimensions; the full mesh restored 231,384 triangles and the visual framing stayed stable. Source pixel tiles and the seven original shots remain in place. Gzip timing is a network-shaped localhost test, not a claim about actual remote/mobile speeds.
