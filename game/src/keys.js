// Keyboard and mouse, kept as plain sets the loop reads each frame.
// Clicks are queued and consumed once, so a click never fires twice.
export function makeInput(canvas) {
  const keys = new Set();
  const pressed = []; // single-press codes, consumed by the loop
  const clicks = []; // {x, y} in canvas pixels, consumed by the loop
  const mouse = { x: 640, y: 360, down: false };

  function canvasPoint(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * canvas.width,
      y: ((clientY - r.top) / r.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    pressed.push(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPoint(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPoint(e.clientX, e.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    clicks.push(p);
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  return {
    keys,
    pressed,
    clicks,
    mouse,
    consumePressed() {
      const out = pressed.splice(0, pressed.length);
      return out;
    },
    consumeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
