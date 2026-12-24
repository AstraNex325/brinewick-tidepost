// input.js — keyboard and mouse for the courier. WASD/arrows move, SHIFT
// sprints or poles hard, E interacts (sled, workshops, errands, delivery),
// M opens the map, ENTER advances screens, and a mouse click drops a
// waypoint the route line then points at.

export function createInput(canvas, logicalWidth, logicalHeight) {
  const input = {
    keys: new Set(),
    pressed: new Set(),       // edge-triggered, cleared each frame by main
    click: null,              // { x, y } in logical canvas coordinates
    waypoint: null,           // world coordinates set by clicking the world
    mouse: { x: 0, y: 0 },
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * logicalWidth,
      y: ((event.clientY - rect.top) / rect.height) * logicalHeight,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener('mousemove', (event) => {
    input.mouse = toLogical(event);
  });
  canvas.addEventListener('mousedown', (event) => {
    input.click = toLogical(event);
  });

  input.moveVector = function moveVector() {
    let x = 0, y = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
    if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
  };

  input.sprinting = function sprinting() {
    return input.keys.has('shift');
  };

  input.wasPressed = function wasPressed(key) {
    return input.pressed.has(key);
  };

  input.endFrame = function endFrame() {
    input.pressed.clear();
    input.click = null;
  };

  return input;
}

export const CONTROLS_LINE = 'WASD/arrows move · SHIFT sprint/pole · E interact · M map · click sets waypoint · ENTER confirm';
