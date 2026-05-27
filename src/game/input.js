// Library Survivor - Input Handler (Keyboard, Mouse, Mobile Touch Joystick)

class InputHandler {
  constructor() {
    this.keys = {};
    this.vector = { x: 0, y: 0 };
    this.facing = { x: 1, y: 0 }; // Default facing right
    this.mouse = { x: 0, y: 0 };
    
    // Virtual joystick settings
    this.joystickActive = false;
    this.joystickCenter = { x: 0, y: 0 };
    this.joystickCurrent = { x: 0, y: 0 };
    this.joystickMaxDist = 50; // max pixel drag radius

    this.bindEvents();
  }

  bindEvents() {
    // Keyboard
    window.addEventListener("keydown", (e) => {
      this.keys[e.key.toLowerCase()] = true;
      this.updateKeyboardVector();
    });

    window.addEventListener("keyup", (e) => {
      this.keys[e.key.toLowerCase()] = false;
      this.updateKeyboardVector();
    });

    // Mouse coordinates (relative to game screen/canvas container)
    const gameContainer = document.getElementById("game-container");
    if (gameContainer) {
      gameContainer.addEventListener("mousemove", (e) => {
        const rect = gameContainer.getBoundingClientRect();
        this.mouse.x = e.clientX - rect.left;
        this.mouse.y = e.clientY - rect.top;
      });

      // Mobile Touch Joystick Events
      gameContainer.addEventListener("touchstart", (e) => {
        if (e.cancelable) e.preventDefault();
        const touch = e.touches[0];
        const rect = gameContainer.getBoundingClientRect();
        const touchX = touch.clientX - rect.left;
        const touchY = touch.clientY - rect.top;

        // Joystick triggers on the left side of screen
        if (touchX < rect.width / 2) {
          this.joystickActive = true;
          this.joystickCenter = { x: touchX, y: touchY };
          this.joystickCurrent = { x: touchX, y: touchY };
          
          const zone = document.getElementById("joystick-zone");
          const knob = document.getElementById("joystick-knob");
          if (zone && knob) {
            zone.style.display = "block";
            zone.style.left = `${touchX - 60}px`;
            zone.style.top = `${touchY - 60}px`;
            knob.style.left = "50%";
            knob.style.top = "50%";
          }
        }
      }, { passive: false });

      gameContainer.addEventListener("touchmove", (e) => {
        if (!this.joystickActive) return;
        if (e.cancelable) e.preventDefault();
        const touch = e.touches[0];
        const rect = gameContainer.getBoundingClientRect();
        const touchX = touch.clientX - rect.left;
        const touchY = touch.clientY - rect.top;

        this.joystickCurrent = { x: touchX, y: touchY };
        this.updateJoystickVector();
      }, { passive: false });

      gameContainer.addEventListener("touchend", (e) => {
        if (!this.joystickActive) return;
        if (e.cancelable) e.preventDefault();
        this.joystickActive = false;
        this.vector = { x: 0, y: 0 };
        
        const zone = document.getElementById("joystick-zone");
        if (zone) zone.style.display = "none";
      }, { passive: false });

      gameContainer.addEventListener("touchcancel", (e) => {
        this.reset();
      }, { passive: false });
    }
  }

  updateKeyboardVector() {
    if (this.joystickActive) return; // joystick overrides keyboard

    let vx = 0;
    let vy = 0;

    if (this.keys["w"] || this.keys["arrowup"]) vy -= 1;
    if (this.keys["s"] || this.keys["arrowdown"]) vy += 1;
    if (this.keys["a"] || this.keys["arrowleft"]) vx -= 1;
    if (this.keys["d"] || this.keys["arrowright"]) vx += 1;

    // Normalize
    const length = Math.sqrt(vx * vx + vy * vy);
    if (length > 0) {
      this.vector.x = vx / length;
      this.vector.y = vy / length;
      // Update facing vector
      this.facing.x = this.vector.x;
      this.facing.y = this.vector.y;
    } else {
      this.vector.x = 0;
      this.vector.y = 0;
    }
  }

  updateJoystickVector() {
    let dx = this.joystickCurrent.x - this.joystickCenter.x;
    let dy = this.joystickCurrent.y - this.joystickCenter.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance === 0) {
      this.vector = { x: 0, y: 0 };
      return;
    }

    // Move knob visually
    const knob = document.getElementById("joystick-knob");
    if (knob) {
      const clampDist = Math.min(distance, this.joystickMaxDist);
      const angle = Math.atan2(dy, dx);
      const kx = 60 + Math.cos(angle) * clampDist;
      const ky = 60 + Math.sin(angle) * clampDist;
      knob.style.left = `${kx}px`;
      knob.style.top = `${ky}px`;
    }

    // Normalize and set input vector
    this.vector.x = dx / distance;
    this.vector.y = dy / distance;
    
    // Set facing direction
    this.facing.x = this.vector.x;
    this.facing.y = this.vector.y;
  }

  reset() {
    this.keys = {};
    this.vector = { x: 0, y: 0 };
    this.facing = { x: 1, y: 0 };
    this.joystickActive = false;
    const zone = document.getElementById("joystick-zone");
    if (zone) zone.style.display = "none";
  }
}

export const input = new InputHandler();
export default input;
