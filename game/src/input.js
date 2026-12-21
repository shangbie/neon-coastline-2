// Pilot input: keyboard stick and throttle, mouse drag to steer, wheel for
// throttle, touch drag on small screens. Produces one plain control sample
// per frame: { bank, pitch, throttleDelta } each in -1..1 (throttle is a rate).

export function createInput(canvas, hooks) {
  const keys = new Set();
  let pointer = null;      // {x, y} while dragging, in CSS pixels
  let wheelThrottle = 0;   // accumulated wheel notches since the last sample

  addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (key === ' ') hooks.onPauseKey();
    if (key === 'm') hooks.onMuteKey();
    if (key === 'r') hooks.onRestartKey();
    keys.add(key);
  });
  addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer) pointer = { x: event.clientX, y: event.clientY };
  });
  const release = () => { pointer = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheelThrottle += event.deltaY < 0 ? 0.08 : -0.08;
  }, { passive: false });

  const held = (...names) => names.some((name) => keys.has(name));

  return {
    /** Read the stick for this frame. `view` is {width, height} in CSS pixels. */
    sample(view) {
      let bank = (held('arrowright', 'd') ? 1 : 0) - (held('arrowleft', 'a') ? 1 : 0);
      let pitch = (held('arrowup', 'w') ? 1 : 0) - (held('arrowdown', 's') ? 1 : 0);
      if (pointer) {
        // Drag away from screen centre to bank and climb toward the pointer.
        bank += clamp((pointer.x - view.width / 2) / (view.width * 0.32), -1, 1);
        pitch += clamp((view.height * 0.55 - pointer.y) / (view.height * 0.32), -1, 1);
      }
      let throttleDelta = (held('shift', 'e', '=') ? 1 : 0) - (held('control', 'q', '-') ? 1 : 0);
      throttleDelta += wheelThrottle * 4;
      wheelThrottle = 0;
      return {
        bank: clamp(bank, -1, 1),
        pitch: clamp(pitch, -1, 1),
        throttleDelta: clamp(throttleDelta, -1.4, 1.4),
      };
    },
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
