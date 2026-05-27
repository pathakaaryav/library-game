// Library Survivor - Entity System (Librarian, Kid AI, Bookshelf, Book, Projectile, Spill, Particle)
import { MAP_SIZE, CHARACTERS } from "./config.js";
import { state } from "./state.js";
import { audio } from "./audio.js";

// Helper: Calculate distance
function getDist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

// 1. LIBRARIAN (PLAYER)
export class Librarian {
  constructor(charId) {
    this.charId = charId;
    this.charConfig = CHARACTERS[charId];

    this.x = MAP_SIZE.width / 2;
    this.y = MAP_SIZE.height / 2;
    
    // Base Stats modified by shop upgrades
    const extraPatience = state.getShopStatMultiplier("patience");

    this.radius = 18; // Physical size

    this.maxPatience = this.charConfig.basePatience + extraPatience;
    this.patience = this.maxPatience;
    
    this.invulnTimer = 0; // Flash when damaged
    this.isDead = false;
  }

  get speed() {
    const speedMult = state.getShopStatMultiplier("speed");
    let baseSpeed = this.charConfig.baseSpeed * speedMult;

    // Apply Comfortable Orthotics passive if owned
    const orthoticsLvl = state.currentRun.passives["orthotics"];
    if (orthoticsLvl) {
      const orthoticsUpgrades = [0, 0.10, 0.18, 0.25, 0.32, 0.40];
      baseSpeed *= (1 + (orthoticsUpgrades[orthoticsLvl] || 0));
    }
    return baseSpeed;
  }

  get pickupRadius() {
    const radiusMult = state.getShopStatMultiplier("radius");
    let baseRadius = this.charConfig.baseRadius * radiusMult;

    // Apply Cardigan Sweater passive if owned
    const cardiganLvl = state.currentRun.passives["cardigan"];
    if (cardiganLvl) {
      const cardiganUpgrades = [0, 0.15, 0.30, 0.45, 0.60, 0.75];
      baseRadius *= (1 + (cardiganUpgrades[cardiganLvl] || 0));
    }
    return baseRadius;
  }

  update(dt, inputVector, isSlowed) {
    if (this.isDead) return;

    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
    }

    // Apply speed modifiers
    let currentSpeed = this.speed;
    if (isSlowed) {
      currentSpeed *= 0.5; // Spills slow by 50%
    }

    // Update position
    this.x += inputVector.x * currentSpeed * (dt / 1000);
    this.y += inputVector.y * currentSpeed * (dt / 1000);

    // Boundary check
    this.x = Math.max(this.radius, Math.min(MAP_SIZE.width - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(MAP_SIZE.height - this.radius, this.y));
  }

  takeDamage(amount) {
    if (this.invulnTimer > 0 || this.isDead) return;
    this.patience = Math.max(0, this.patience - amount);
    this.invulnTimer = 800; // 0.8s invuln
    audio.playBookDrop(); // Retro damage impact sound

    if (this.patience <= 0) {
      this.isDead = true;
      state.triggerGameOver();
    }
  }

  heal(amount) {
    this.patience = Math.min(this.maxPatience, this.patience + amount);
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    // Radius check-in indicator (Cardigan Sweater radius)
    ctx.beginPath();
    ctx.arc(rx, ry, this.pickupRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(14, 165, 233, 0.15)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Invuln flashing
    if (this.invulnTimer > 0 && Math.floor(Date.now() / 100) % 2 === 0) {
      return;
    }

    // Draw Librarian body
    ctx.beginPath();
    ctx.arc(rx, ry, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b"; // Slate dark
    ctx.strokeStyle = "#38bdf8"; // Cyan border
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();

    // Draw Hair/Clothing details
    ctx.beginPath();
    ctx.arc(rx, ry - 3, this.radius - 4, Math.PI, 0); // Hair
    ctx.fillStyle = this.charId === "mabel" ? "#cbd5e1" : (this.charId === "timmy" ? "#f59e0b" : "#475569");
    ctx.fill();

    // Glasses
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx - 5, ry - 1, 4, 0, Math.PI * 2); // Left lens
    ctx.arc(rx + 5, ry - 1, 4, 0, Math.PI * 2); // Right lens
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - 1, ry - 1);
    ctx.lineTo(rx + 1, ry - 1); // Bridge
    ctx.stroke();

    // Name abbreviation
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 9px var(--font-display)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.charConfig.name.split(",")[0], rx, ry + 9);
  }
}

// 2. BOOKSHELF
export class Bookshelf {
  constructor(x, y, id) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.width = 120;
    this.height = 40;
    
    // Books currently on shelf (max 5)
    this.booksCount = 5;
    
    // Shaking physics
    this.isShaking = false;
    this.shakeTimer = 0;
    this.shakeAmount = 0;
    
    // Structural decay over game-run
    this.volatility = 0.0; // scales 0 -> 1 based on clock
    this.restockTimer = 0; // passive regeneration of books
  }

  shake(dt) {
    this.isShaking = true;
    this.shakeTimer = 150; // shake active duration
  }

  update(dt, gameProgressFraction) {
    // Escalate volatility as timeline progresses
    this.volatility = gameProgressFraction;

    // Passive Restocking: add 1 book every 25 seconds if not full (max 5)
    if (this.booksCount < 5) {
      this.restockTimer += dt;
      if (this.restockTimer >= 25000) {
        this.restockTimer = 0;
        this.booksCount++;
      }
    } else {
      this.restockTimer = 0;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      this.shakeAmount = Math.sin(Date.now() * 0.05) * 3;
    } else {
      this.isShaking = false;
      this.shakeAmount = 0;
    }
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x + this.shakeAmount;
    const ry = this.y - camera.y;

    // Draw main shelf cabinet
    ctx.fillStyle = "#78350f"; // Rich brown mahogany wood
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(rx, ry, this.width, this.height, 4);
    ctx.fill();
    ctx.stroke();

    // Internal Shelves
    ctx.fillStyle = "#451a03";
    ctx.fillRect(rx + 4, ry + 12, this.width - 8, 4);
    ctx.fillRect(rx + 4, ry + 26, this.width - 8, 4);

    // Render little colorful book boxes inside based on inventory
    const colors = ["#f87171", "#38bdf8", "#34d399", "#fbbf24", "#c084fc"];
    for (let i = 0; i < this.booksCount; i++) {
      ctx.fillStyle = colors[i % colors.length];
      const bx = rx + 8 + i * 20;
      // Top row
      ctx.fillRect(bx, ry + 4, 12, 8);
      // Bottom row
      ctx.fillStyle = colors[(i + 2) % colors.length];
      ctx.fillRect(bx + 2, ry + 16, 12, 10);
    }

    // Draw volatile glowing warning lines late game
    if (this.volatility > 0.6) {
      ctx.strokeStyle = `rgba(244, 63, 94, ${(this.volatility - 0.5) * Math.sin(Date.now() * 0.005)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rx - 2, ry - 2, this.width + 4, this.height + 4, 6);
      ctx.stroke();
    }
  }
}

// 3. BOOK (ITEM ON FLOOR)
export class Book {
  constructor(x, y, type = "STANDARD") {
    this.x = x;
    this.y = y;
    this.type = type; // STANDARD or HEAVY (high school group drops)
    
    this.radius = type === "HEAVY" ? 14 : 10;
    this.color = type === "HEAVY" ? "#a855f7" : "#0ea5e9"; // heavy purple, standard cyan
    
    // Channel return settings
    this.channelTimeNeeded = type === "HEAVY" ? 2200 : 1200; // heavy takes longer to check-in
    this.currentChannel = 0;
    
    // Visual spawn bounce
    this.bounceY = -15;
    this.bounceSpeed = 4;
  }

  update(dt, player, radiusBonus) {
    // Spawn bounce animation
    if (this.bounceY < 0) {
      this.bounceY += this.bounceSpeed;
      if (this.bounceY > 0) this.bounceY = 0;
    }

    const dist = getDist(this.x, this.y, player.x, player.y);
    const pickupRadius = player.pickupRadius;

    let charging = false;
    if (dist <= pickupRadius) {
      charging = true;
      // Cardigan sweater & orthotics reduce check-in times by improving return efficiency
      this.currentChannel += dt;
    } else {
      // Decay return channel if player steps away
      this.currentChannel = Math.max(0, this.currentChannel - dt * 0.5);
    }

    return { completed: this.currentChannel >= this.channelTimeNeeded, charging };
  }

  draw(ctx, camera, isCharging) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y + this.bounceY;

    // Draw channel progress arc around the book
    if (this.currentChannel > 0) {
      ctx.beginPath();
      ctx.arc(rx, ry, this.radius + 6, -Math.PI / 2, (-Math.PI / 2) + (Math.PI * 2 * (this.currentChannel / this.channelTimeNeeded)));
      ctx.strokeStyle = isCharging ? "#f59e0b" : "#4b5563"; // gold when standing near, grey decay
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Draw Book Icon / Sprite
    ctx.save();
    ctx.translate(rx, ry);
    
    // Draw tilted book rectangle
    ctx.rotate(0.3);
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.radius, -this.radius * 0.7, this.radius * 2, this.radius * 1.4);
    
    // Draw book pages (white side strip)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(this.radius - 3, -this.radius * 0.6, 3, this.radius * 1.2);

    // Draw cover stripe decoration
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-this.radius + 3, -this.radius * 0.3, 5, 2);

    ctx.restore();
  }
}

// 4. ROWDY KID (ENEMY)
export class Kid {
  constructor(x, y, type = "toddler") {
    this.x = x;
    this.y = y;
    this.type = type; // toddler, elementary, teen, chaperone, boss (entitled parent)

    this.radius = 14;
    this.isKnockedBack = false;
    this.kbVector = { x: 0, y: 0 };
    this.kbTimer = 0;

    // State Machine
    this.state = "WANDERING"; // WANDERING, SEEKING_SHELF, SHAKING_SHELF, RUNNING_AWAY, ESCAPING
    this.carryingBook = false;
    
    // Status Timers
    this.stunTimer = 0;
    this.repelTimer = 0;
    this.shakeShelfTimer = 0;
    
    this.targetShelf = null;

    // Configure properties based on subclassing
    this.setupStats();
  }

  setupStats() {
    switch (this.type) {
      case "toddler":
        this.speed = 45;
        this.patienceDamage = 5;
        this.patience = 30;
        this.color = "#10b981"; // Green
        this.label = "👶";
        this.shakingSpeed = 2500; // takes 2.5s to drop a book early game
        break;
      case "elementary":
        this.speed = 85;
        this.patienceDamage = 8;
        this.patience = 40;
        this.color = "#f59e0b"; // Orange
        this.label = "🧒";
        this.shakingSpeed = 1800;
        break;
      case "teen":
        this.speed = 105;
        this.patienceDamage = 12;
        this.patience = 65;
        this.color = "#a855f7"; // Purple
        this.label = "🎒";
        this.shakingSpeed = 3000;
        break;
      case "chaperone":
        this.speed = 60;
        this.patienceDamage = 15;
        this.patience = 180;
        this.color = "#ef4444"; // Red
        this.label = "👩‍🏫";
        this.radius = 18;
        break;
      case "boss": // Entitled Parent
        this.speed = 70;
        this.patienceDamage = 30;
        this.patience = 1500;
        this.color = "#f43f5e"; // Pink Coral
        this.label = "🦖";
        this.radius = 22;
        break;
    }
    this.maxPatience = this.patience;
    this.vx = (Math.random() - 0.5) * this.speed;
    this.vy = (Math.random() - 0.5) * this.speed;
  }

  applyKnockback(vx, vy, duration) {
    this.isKnockedBack = true;
    this.kbVector = { x: vx, y: vy };
    this.kbTimer = duration;
  }

  applyStun(duration) {
    this.stunTimer = Math.max(this.stunTimer, duration);
  }

  update(dt, player, bookshelves, spawnBookCallback) {
    // 1. Decrement timers
    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      return;
    }

    if (this.kbTimer > 0) {
      this.kbTimer -= dt;
      this.x += this.kbVector.x * (dt / 1000);
      this.y += this.kbVector.y * (dt / 1000);
      this.x = Math.max(this.radius, Math.min(MAP_SIZE.width - this.radius, this.x));
      this.y = Math.max(this.radius, Math.min(MAP_SIZE.height - this.radius, this.y));
      if (this.kbTimer <= 0) this.isKnockedBack = false;
      return;
    }

    if (this.repelTimer > 0) {
      this.repelTimer -= dt;
    }

    // 2. Repel Force (Steering from Librarian)
    const distToPlayer = getDist(this.x, this.y, player.x, player.y);
    const repelRadius = 130 * player.charConfig.repelFactor; // Authoritarian Aura increases this

    if (distToPlayer < repelRadius && this.type !== "chaperone" && this.type !== "boss") {
      // Kid runs in opposite direction
      this.state = "RUNNING_AWAY";
      this.repelTimer = 1200; // keep running for 1.2s

      const angle = Math.atan2(this.y - player.y, this.x - player.x);
      this.vx = Math.cos(angle) * this.speed * 1.5; // sprint!
      this.vy = Math.sin(angle) * this.speed * 1.5;

      // Drop shelf target
      this.targetShelf = null;
    }

    // 3. State Processing
    if (this.state === "RUNNING_AWAY" && this.repelTimer <= 0) {
      this.state = "WANDERING";
    }

    // Loot & Scoot behaviors for Elementary Kids
    if (this.carryingBook && this.state !== "RUNNING_AWAY") {
      this.state = "ESCAPING";
      // Head to map edges to dump the book
      let tx = this.x < MAP_SIZE.width / 2 ? 50 : MAP_SIZE.width - 50;
      let ty = this.y < MAP_SIZE.height / 2 ? 50 : MAP_SIZE.height - 50;
      const distToDest = getDist(this.x, this.y, tx, ty);
      
      if (distToDest < 60) {
        // Drop it!
        spawnBookCallback(this.x, this.y, "STANDARD");
        this.carryingBook = false;
        this.state = "WANDERING";
      } else {
        const angle = Math.atan2(ty - this.y, tx - this.x);
        this.vx = Math.cos(angle) * this.speed * 1.2;
        this.vy = Math.sin(angle) * this.speed * 1.2;
      }
    }

    // Normal kids (non-carrying or non-fleeing) find bookshelves
    if (!this.carryingBook && this.state === "WANDERING") {
      // Find nearest shelf that has books
      let nearest = null;
      let minDist = Infinity;
      bookshelves.forEach(shelf => {
        if (shelf.booksCount > 0) {
          const d = getDist(this.x, this.y, shelf.x + shelf.width / 2, shelf.y + shelf.height / 2);
          if (d < minDist) {
            minDist = d;
            nearest = shelf;
          }
        }
      });

      if (nearest && minDist < 350) {
        this.targetShelf = nearest;
        this.state = "SEEKING_SHELF";
      } else {
        // random drift
        if (Math.random() < 0.02) {
          const angle = Math.random() * Math.PI * 2;
          this.vx = Math.cos(angle) * this.speed;
          this.vy = Math.sin(angle) * this.speed;
        }
      }
    }

    if (this.state === "SEEKING_SHELF" && this.targetShelf) {
      // If shelf became empty, look again
      if (this.targetShelf.booksCount <= 0) {
        this.targetShelf = null;
        this.state = "WANDERING";
      } else {
        const sx = this.targetShelf.x + this.targetShelf.width / 2;
        const sy = this.targetShelf.y + this.targetShelf.height / 2;
        const d = getDist(this.x, this.y, sx, sy);

        if (d < 45) {
          this.state = "SHAKING_SHELF";
          this.shakeShelfTimer = 0;
          this.vx = 0;
          this.vy = 0;
        } else {
          const angle = Math.atan2(sy - this.y, sx - this.x);
          this.vx = Math.cos(angle) * this.speed;
          this.vy = Math.sin(angle) * this.speed;
        }
      }
    }

    if (this.state === "SHAKING_SHELF" && this.targetShelf) {
      if (this.targetShelf.booksCount <= 0) {
        this.targetShelf = null;
        this.state = "WANDERING";
      } else {
        this.targetShelf.shake(dt);
        this.shakeShelfTimer += dt;
        
        // Shelf volatility speeds up shaking drops
        const timeNeeded = this.shakingSpeed * (1 - this.targetShelf.volatility * 0.85); // up to 85% faster drop

        if (this.shakeShelfTimer >= Math.max(300, timeNeeded)) {
          // Dislodge book!
          this.targetShelf.booksCount--;
          
          if (this.type === "elementary" && Math.random() < 0.7) {
            // Loot and Scoot: Grabs it and runs
            this.carryingBook = true;
            this.state = "ESCAPING";
          } else {
            // Drop in place
            const bookType = this.type === "teen" ? "HEAVY" : "STANDARD";
            spawnBookCallback(this.x + (Math.random() - 0.5) * 10, this.y + 15, bookType);
            this.state = "WANDERING";
          }
          this.targetShelf = null;
        }
      }
    }

    // Apply movement
    this.x += this.vx * (dt / 1000);
    this.y += this.vy * (dt / 1000);

    // Keep within maps
    this.x = Math.max(this.radius, Math.min(MAP_SIZE.width - this.radius, this.x));
    this.y = Math.max(this.radius, Math.min(MAP_SIZE.height - this.radius, this.y));
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    // Draw main circle body
    ctx.beginPath();
    ctx.arc(rx, ry, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    // Emoji Face indicator
    ctx.font = `${this.radius * 1.1}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.label, rx, ry);

    // If carrying a book, draw floating red alert book icon above
    if (this.carryingBook) {
      const pulseY = Math.sin(Date.now() * 0.01) * 3;
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(rx, ry - this.radius - 14 + pulseY, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 9px var(--font-display)";
      ctx.fillText("📖", rx, ry - this.radius - 14 + pulseY);
      
      // Halo pulse
      ctx.beginPath();
      ctx.arc(rx, ry - this.radius - 14 + pulseY, 11, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.4)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Draw Patience (health) bar for elites/bosses
    if (this.type === "chaperone" || this.type === "boss") {
      const pct = this.patience / this.maxPatience;
      const barW = this.radius * 2.5;
      const barH = 5;
      const bx = rx - barW / 2;
      const by = ry - this.radius - 8;

      ctx.fillStyle = "#1e293b";
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = this.type === "boss" ? "#f43f5e" : "#eab308";
      ctx.fillRect(bx, by, barW * pct, barH);
    }
  }
}

// 5. PROJECTILE / WEAPON ATTACKS
export class Projectile {
  constructor(x, y, vx, vy, type, options = {}) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.type = type; // laser, shhhCone, cart, encyclopedia, netGrid, bookmobile
    
    this.angle = options.angle || 0;
    this.radius = options.radius || 8;
    this.size = options.size || 20;
    this.duration = options.duration || 1000;
    this.damage = options.damage || 10;
    this.pushback = options.pushback || 50;
    this.stunTime = options.stunTime || 0;

    // Track targets hit to avoid double triggers
    this.hits = new Set();
  }

  update(dt, player) {
    this.duration -= dt;

    if (this.type === "encyclopedia" || this.type === "codexGigas") {
      // Orbits the player
      this.angle += this.vx * (dt / 1000); // vx is rotation speed here
      this.x = player.x + Math.cos(this.angle) * this.radius;
      this.y = player.y + Math.sin(this.angle) * this.radius;
    } else {
      // Normal linear travel
      this.x += this.vx * (dt / 1000);
      this.y += this.vy * (dt / 1000);
    }

    return this.duration <= 0;
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    ctx.save();
    ctx.translate(rx, ry);

    if (this.type === "laser") {
      // Draws a glowing line segment back to player
      ctx.restore(); // Exit relative context
      ctx.beginPath();
      ctx.moveTo(this.vx - camera.x, this.vy - camera.y); // vx, vy holds start position
      ctx.lineTo(rx, ry);
      ctx.strokeStyle = "rgba(14, 165, 233, 0.85)";
      ctx.lineWidth = 3;
      ctx.shadowBlur = 8;
      ctx.shadowColor = "#0ea5e9";
      ctx.stroke();
      ctx.shadowBlur = 0; // reset
      ctx.save();
      return;
    }

    if (this.type === "shhhCone") {
      ctx.rotate(this.angle);
      
      const width = Math.tan(this.size * Math.PI / 180) * this.radius;
      const gradient = ctx.createLinearGradient(0, 0, this.radius, 0);
      gradient.addColorStop(0, "rgba(245, 158, 11, 0.4)");
      gradient.addColorStop(1, "rgba(245, 158, 11, 0.0)");

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(this.radius, -width);
      ctx.lineTo(this.radius, width);
      ctx.closePath();
      ctx.fill();
    } 
    else if (this.type === "sonicScreamer") {
      // 360 degree pulsing shockwave
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.x - camera.x, this.y - camera.y, this.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(168, 85, 247, ${this.duration / 800})`; // fading purple
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = `rgba(168, 85, 247, ${this.duration / 2500})`;
      ctx.fill();
    }
    else if (this.type === "cart" || this.type === "bookmobile") {
      ctx.rotate(this.angle);
      ctx.fillStyle = this.type === "bookmobile" ? "#10b981" : "#4b5563"; // green motor vs dark grey
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      
      ctx.beginPath();
      ctx.roundRect(-this.size, -this.size / 2, this.size * 2, this.size, 4);
      ctx.fill();
      ctx.stroke();

      // wheels
      ctx.fillStyle = "#000";
      ctx.fillRect(-this.size + 4, -this.size / 2 - 2, 6, 2);
      ctx.fillRect(this.size - 10, -this.size / 2 - 2, 6, 2);
      ctx.fillRect(-this.size + 4, this.size / 2, 6, 2);
      ctx.fillRect(this.size - 10, this.size / 2, 6, 2);

      // Book stack icon
      ctx.fillStyle = "#f59e0b";
      ctx.font = "bold 12px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("📚", 0, 0);
    } 
    else if (this.type === "encyclopedia" || this.type === "codexGigas") {
      ctx.rotate(this.angle * 2);
      ctx.fillStyle = this.type === "codexGigas" ? "#7e22ce" : "#1e40af"; // ancient deep purple vs book blue
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.roundRect(-this.size / 2, -this.size / 2, this.size, this.size, 2);
      ctx.fill();
      ctx.stroke();

      // Pages strip
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(this.size / 2 - 2, -this.size / 2 + 1, 2, this.size - 2);

      ctx.fillStyle = "#ffffff";
      ctx.font = "8px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("A-Z", 0, 0);
    }
    else if (this.type === "netGrid") {
      ctx.restore();
      ctx.save();
      // Sweeping barcode grid lines on screen
      ctx.strokeStyle = `rgba(14, 165, 233, ${this.duration / 1200})`;
      ctx.lineWidth = 2;
      const count = 5;
      const bounds = this.size; // radius box width
      const spacing = bounds / count;
      
      for (let i = 0; i <= count; i++) {
        const lX = this.x - camera.x - bounds / 2 + i * spacing;
        const lY = this.y - camera.y - bounds / 2 + i * spacing;
        // Verticals
        ctx.beginPath();
        ctx.moveTo(lX, this.y - camera.y - bounds / 2);
        ctx.lineTo(lX, this.y - camera.y + bounds / 2);
        ctx.stroke();
        // Horizontals
        ctx.beginPath();
        ctx.moveTo(this.x - camera.x - bounds / 2, lY);
        ctx.lineTo(this.x - camera.x + bounds / 2, lY);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

// 6. SPILL (PUDDLE HAZARD)
export class Spill {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 32;
    this.opacity = 0.5;
    this.pulseTimer = 0;
  }

  update(dt, player) {
    this.pulseTimer += dt;
    this.opacity = 0.4 + Math.sin(this.pulseTimer * 0.003) * 0.1;

    // Check player overlap
    const dist = getDist(this.x, this.y, player.x, player.y);
    return dist < (this.radius + player.radius - 4);
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;

    const grad = ctx.createRadialGradient(rx, ry, 5, rx, ry, this.radius);
    grad.addColorStop(0, `rgba(250, 204, 21, ${this.opacity})`); // Yellow coffee puddle
    grad.addColorStop(0.8, `rgba(120, 53, 4, ${this.opacity * 0.8})`);
    grad.addColorStop(1, "rgba(120, 53, 4, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(rx, ry, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Small splats
    ctx.fillStyle = `rgba(120, 53, 4, ${this.opacity * 0.5})`;
    ctx.beginPath();
    ctx.arc(rx - 15, ry + 10, 6, 0, Math.PI * 2);
    ctx.arc(rx + 18, ry - 12, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 7. PARTICLE
export class Particle {
  constructor(x, y, type = "text", options = {}) {
    this.x = x;
    this.y = y;
    this.type = type; // text, spark, coin, dust

    this.vx = options.vx || (Math.random() - 0.5) * 50;
    this.vy = options.vy || (Math.random() - 0.5) * 50 - 40; // float upwards
    this.duration = options.duration || 1000;
    this.maxDuration = this.duration;

    this.color = options.color || "#ffffff";
    this.text = options.text || "";
    this.size = options.size || 12;
    this.font = options.font || "bold 12px var(--font-display)";
  }

  update(dt) {
    this.duration -= dt;
    this.x += this.vx * (dt / 1000);
    this.y += this.vy * (dt / 1000);
    
    // Slow down speed
    this.vx *= 0.96;
    this.vy *= 0.96;

    return this.duration <= 0;
  }

  draw(ctx, camera) {
    const rx = this.x - camera.x;
    const ry = this.y - camera.y;
    const pct = this.duration / this.maxDuration;

    ctx.save();
    ctx.globalAlpha = pct;

    if (this.type === "text") {
      ctx.fillStyle = this.color;
      ctx.font = this.font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      
      // Drop shadow
      ctx.fillStyle = "#000";
      ctx.fillText(this.text, rx + 1, ry + 1);
      ctx.fillStyle = this.color;
      ctx.fillText(this.text, rx, ry);
    } 
    else if (this.type === "spark") {
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(rx, ry, this.size * pct, 0, Math.PI * 2);
      ctx.fill();
    }
    else if (this.type === "coin") {
      ctx.fillStyle = varColor("--color-coin", "#eab308");
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rx, ry, this.size * pct, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.font = `${Math.floor(this.size * pct * 1.2)}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("$", rx, ry);
    }
    else if (this.type === "chaos-smoke") {
      ctx.fillStyle = `rgba(239, 68, 68, ${pct * 0.2})`; // Fading chaos clouds
      ctx.beginPath();
      ctx.arc(rx, ry, this.size * (2 - pct), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// Utility function to fetch theme css value if needed
function varColor(cssName, fallback) {
  return fallback;
}
