# Performance notes

## Changes in this build

- Normal-enemy spawns stop at `CFG.enemy.cap`; the director also avoids building spawn positions and selecting types when no normal-enemy slots remain. Bosses retain their existing cap-exempt behavior.
- A reusable enemy spatial grid narrows local melee, area-of-effect, and projectile collision/target searches. Candidate order remains the enemy-array order, and the original exact hit tests still decide collisions.
- Pickup collection marks grabbed items and compacts the array once per update instead of repeatedly splicing it. Pickup artwork is cached per kind and drawn as sprites while bobbing, coin flips, pulses, and magnet trails remain dynamic. Pickup limits, rewards, and draw ordering are unchanged.

Run the focused checks from `kowloon-chaos/`:

```text
node test/performance-harness.mjs
node test/renderer-smoke.mjs
```

## Multithreading

This game currently runs its simulation and Canvas 2D rendering on the main thread. A Web Worker is most useful for independent, CPU-heavy calculations; it cannot access the DOM, and worker messages copy data unless transferable buffers are used. Sending hundreds of mutable enemy objects back and forth every frame can cost more than the work it saves.

Recommended order:

1. Profile the game at its normal and maximum enemy/pickup caps, including high-projectile builds. Keep the simulation, hit resolution, and UI on one thread until profiling identifies a remaining bottleneck.
2. If simulation time is still dominant, move a self-contained calculation (for example, enemy steering or broad-phase construction) into a dedicated worker. Send compact typed-array snapshots and return compact results; keep damage, drops, audio, and other gameplay side effects on the main thread.
3. Consider moving rendering to a worker using `OffscreenCanvas` only if draw submission remains the bottleneck. Transfer the canvas once and keep frame-to-frame messages small; retain a main-thread fallback for unsupported or failed transfers.

Sources: [Web Workers API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API), [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas).

## GPU rendering

The current renderer uses Canvas 2D, so its JavaScript simulation, collision checks, and draw-call setup are not automatically moved to the GPU. WebGL/WebGPU can accelerate rendering when the game is redesigned around batched sprites/geometry, but porting the existing immediate-mode drawing one call at a time would add complexity without guaranteeing a speedup.

For this game, first profile and batch repeated effects, reuse sprite atlases/cached layers, and reduce overdraw. If rendering is still the measured limit, prototype a separate GPU renderer for high-count visual-only particles/sprites while retaining the current Canvas 2D path as fallback. Keep gameplay collision and authoritative hit decisions on the CPU. WebGPU offers compute and rendering capabilities, but browser availability is not universal and requires feature detection; WebGL has broader availability and hardware acceleration on compatible systems.

Sources: [WebGL API](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API), [WebGPU API](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API).
