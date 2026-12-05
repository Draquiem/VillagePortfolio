// One update per displayed frame, so motion is as smooth as the monitor's refresh
// rate (60, 120, 144 Hz...) instead of snapping to a fixed 60 Hz grid. Long frames
// (a slow device, a background tab) are split into small sub-steps so movement
// stays correct, and anything past MAX_FRAME is dropped rather than replayed.
const MAX_STEP = 1 / 30;
const MAX_FRAME = 0.25;

export function start(update, render) {
  let last = performance.now();
  let raf = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    let dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (dt > 0) {
      const step = Math.min(dt, MAX_STEP);
      update(step);
      dt -= step;
    }
    render();
  }

  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
