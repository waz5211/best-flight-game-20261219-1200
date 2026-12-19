// Keyboard and mouse controls. Held keys live in a Set; one-shot actions
// (gear, flaps, parcel, camera...) are delivered through callbacks.

export class Controls {
  constructor(canvas, actions) {
    this.keys = new Set();
    this.actions = actions;
    this.mouseSteer = false;
    this.mouseX = 0.5;
    this.mouseY = 0.5;

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.keys.add(code);
      actions.onAnyInput();
      if (code === 'Enter') actions.onStart();
      if (code === 'KeyR') actions.onRestart();
      if (code === 'KeyP') actions.onPause();
      if (code === 'KeyM') actions.onMute();
      if (code === 'KeyC') actions.onCamera();
      if (code === 'KeyG') actions.onGear();
      if (code === 'KeyF') actions.onFlaps();
      if (code === 'Space') actions.onDrop();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left) / rect.width;
      this.mouseY = (event.clientY - rect.top) / rect.height;
    });
    canvas.addEventListener('pointerdown', () => {
      actions.onAnyInput();
      actions.onStart();
      this.mouseSteer = true;
    });
    window.addEventListener('pointerup', () => { this.mouseSteer = false; });
  }

  has(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  // -1..1 control deflections for this frame.
  read() {
    let pitch = 0;
    let roll = 0;
    let yaw = 0;
    let throttle = 0;
    // Flight-stick convention: Down arrow / pull back = nose up.
    if (this.has('ArrowDown')) pitch += 1;
    if (this.has('ArrowUp')) pitch -= 1;
    if (this.has('KeyA', 'ArrowLeft')) roll -= 1;
    if (this.has('KeyD', 'ArrowRight')) roll += 1;
    if (this.has('KeyQ')) yaw -= 1;
    if (this.has('KeyE')) yaw += 1;
    if (this.has('KeyW')) throttle += 1;
    if (this.has('KeyS')) throttle -= 1;
    if (this.mouseSteer) {
      roll += (this.mouseX - 0.5) * 2.2;
      pitch += (this.mouseY - 0.5) * 2.0;
    }
    const clampUnit = (v) => Math.max(-1, Math.min(1, v));
    return {
      pitch: clampUnit(pitch),
      roll: clampUnit(roll),
      yaw,
      throttle,
      brake: this.has('KeyB'),
    };
  }
}
