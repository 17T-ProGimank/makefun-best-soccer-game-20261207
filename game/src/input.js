// Keyboard and mouse input for EMBER CUP. One clear job: turn raw DOM events
// into a small state object the game loop reads, plus edge-triggered actions
// (pass, shot release, tackle, formation keys, pause, mute, restart).
import { VIEW_W, VIEW_H } from './config.js';

export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    sprint: false,
    mouseX: VIEW_W / 2, mouseY: VIEW_H / 2,
    mouseDown: false,
    // Edge queues, consumed once by the game loop each frame.
    passPressed: false,
    shotPressed: false, // key went down (start charging)
    shotReleased: false, // key came up (release the shot)
    tacklePressed: false,
    clickPass: null, // {x, y} in canvas pixels, or null
    clickPoint: null, // a plain click (restart button, title screen)
    formationKey: null, // 'balanced' | 'attacking' | 'defensive'
    pausePressed: false,
    mutePressed: false,
    enterPressed: false,
    shotHeld: false,
    keys: {},
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; input.keys[e.code] = true; }
    if (e.code === 'KeyJ') input.passPressed = true;
    if (e.code === 'KeyK') { input.shotPressed = true; input.shotHeld = true; }
    if (e.code === 'Space') {
      // Space taps pass; holding Space charges a shot. The loop decides by
      // how long it was held — see consumeShot in main.js.
      input.shotHeld = true;
      input.shotPressed = true;
      e.preventDefault();
    }
    if (e.code === 'KeyL' || e.code === 'KeyX') input.tacklePressed = true;
    if (e.code === 'Digit1') input.formationKey = 'balanced';
    if (e.code === 'Digit2') input.formationKey = 'attacking';
    if (e.code === 'Digit3') input.formationKey = 'defensive';
    if (e.code === 'KeyP') input.pausePressed = true;
    if (e.code === 'KeyM') input.mutePressed = true;
    if (e.code === 'Enter') input.enterPressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  }

  function onKeyUp(e) {
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = false; delete input.keys[e.code]; }
    if (e.code === 'KeyK' || e.code === 'Space') {
      input.shotHeld = false;
      input.shotReleased = true;
    }
  }

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  function onMouseMove(e) {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  }

  function onMouseDown(e) {
    const p = canvasPos(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.clickPass = { x: p.x, y: p.y };
    input.clickPoint = { x: p.x, y: p.y };
  }

  function onMouseUp() {
    input.mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return input;
}

// Drain the one-shot queues after the loop has read them.
export function consumeEdges(input) {
  input.passPressed = false;
  input.shotPressed = false;
  input.shotReleased = false;
  input.tacklePressed = false;
  input.clickPass = null;
  input.clickPoint = null;
  input.formationKey = null;
  input.pausePressed = false;
  input.mutePressed = false;
  input.enterPressed = false;
}
