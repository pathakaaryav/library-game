// Library Survivor - Main Physics & Canvas Rendering Engine
import { MAP_SIZE, TIMELINE, WEAPONS, PASSIVES, EVOLUTIONS, CHARACTERS } from "./config.js";
import { state } from "./state.js";
import { audio } from "./audio.js";
import { Librarian, Bookshelf, Book, Kid, Projectile, Spill, Particle } from "./entities.js";
import { WeaponManager } from "./weapons.js";
import { input } from "./input.js";

class GameEngine {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.animationId = null;
    this.lastTime = 0;
    this.isRunning = false;

    // Entities lists
    this.player = null;
    this.bookshelves = [];
    this.books = [];
    this.kids = [];
    this.projectiles = [];
    this.spills = [];
    this.particles = [];

    // Weapon/Item systems
    this.weaponManager = new WeaponManager();

    // Spawning timers
    this.spawnTimer = 0;
    this.spillTimer = 0;
    this.bossSpawned = false;

    // Camera
    this.camera = { x: 0, y: 0, width: 800, height: 600 };
    
    // UI callbacks
    this.onLevelUpCallback = null;
    this.onGameOverCallback = null;
    this.onVictoryCallback = null;
  }

  init(canvas, onLevelUp, onGameOver, onVictory) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onLevelUpCallback = onLevelUp;
    this.onGameOverCallback = onGameOver;
    this.onVictoryCallback = onVictory;

    this.resizeCanvas();
    window.addEventListener("resize", () => this.resizeCanvas());
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const container = document.getElementById("game-container");
    if (container) {
      this.canvas.width = container.clientWidth;
      this.canvas.height = container.clientHeight;
      this.camera.width = this.canvas.width;
      this.camera.height = this.canvas.height;
    }
  }

  start(charId, durationKey) {
    this.isRunning = true;
    input.reset();
    state.resetRun();
    
    state.currentRun.active = true;
    state.currentRun.character = CHARACTERS[charId];
    
    // Set starting inventory
    const charSelectData = state.currentRun.character;
    state.currentRun.weapons[charSelectData.startingWeapon] = 1;

    // Power Giver cheat code: gives a random max level superpower (weapon or passive)
    if (state.cheats.powerGiver) {
      const startWep = charSelectData.startingWeapon;
      const allSuperpowers = [];
      
      Object.keys(WEAPONS).forEach(wKey => {
        if (wKey !== startWep) {
          allSuperpowers.push({ type: "weapon", id: wKey, maxLevel: 8 });
        }
      });
      Object.keys(PASSIVES).forEach(pKey => {
        allSuperpowers.push({ type: "passive", id: pKey, maxLevel: 5 });
      });

      const rolled = allSuperpowers[Math.floor(Math.random() * allSuperpowers.length)];
      if (rolled.type === "weapon") {
        state.currentRun.weapons[rolled.id] = rolled.maxLevel;
      } else {
        state.currentRun.passives[rolled.id] = rolled.maxLevel;
      }
      
      setTimeout(() => {
        if (!this.player) return;
        const titleLabel = rolled.type === "weapon" ? WEAPONS[rolled.id].name : PASSIVES[rolled.id].name;
        this.spawnParticle(this.player.x, this.player.y - 30, "text", {
          text: `Power Giver Active: Max ${titleLabel}! ⚡`,
          color: "#0ea5e9",
          size: 13,
          duration: 3500
        });
        audio.playLevelUp();
      }, 500);
    }

    state.currentRun.durationConfig = durationKey;
    this.weaponManager.reset();

    // Spawn player
    this.player = new Librarian(charSelectData.id);

    // Initialize list states
    this.books = [];
    this.kids = [];
    this.projectiles = [];
    this.spills = [];
    this.particles = [];
    this.bossSpawned = false;
    this.spawnTimer = 0;
    this.spillTimer = 0;

    // Build static bookshelves grid layout
    this.bookshelves = [];
    const cols = [250, 550, 850, 1150, 1400];
    const rows = [150, 380, 610, 840, 1070];
    let id = 0;
    cols.forEach(x => {
      rows.forEach(y => {
        // Leave central starting area clear of shelves
        const distToCenter = Math.sqrt(Math.pow(x - MAP_SIZE.width / 2, 2) + Math.pow(y - MAP_SIZE.height / 2, 2));
        if (distToCenter > 150) {
          this.bookshelves.push(new Bookshelf(x, y, id++));
        }
      });
    });

    this.lastTime = performance.now();
    audio.stopDangerAlarm();
    
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    this.loop(this.lastTime);
  }

  pause() {
    state.currentRun.paused = true;
    audio.stopDangerAlarm();
    input.reset();
  }

  resume() {
    state.currentRun.paused = false;
    input.reset();
    this.lastTime = performance.now();
    if (this.isRunning) {
      this.loop(this.lastTime);
    }
  }

  quit() {
    this.isRunning = false;
    state.currentRun.active = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    audio.stopDangerAlarm();
    input.reset();
  }

  // Emitters
  spawnBook = (x, y, type = "STANDARD") => {
    this.books.push(new Book(x, y, type));
    audio.playBookDrop();
  };

  spawnParticle = (x, y, type, options = {}) => {
    this.particles.push(new Particle(x, y, type, options));
  };

  reshelveReturnedBook = (x, y) => {
    let nearestShelf = null;
    let minDist = Infinity;
    this.bookshelves.forEach(shelf => {
      if (shelf.booksCount < 5) {
        const d = Math.sqrt(Math.pow((shelf.x + shelf.width / 2) - x, 2) + Math.pow((shelf.y + shelf.height / 2) - y, 2));
        if (d < minDist) {
          minDist = d;
          nearestShelf = shelf;
        }
      }
    });
    if (nearestShelf) {
      nearestShelf.booksCount++;
    }
  };

  loop = (time) => {
    if (!this.isRunning) return;
    
    const dt = time - this.lastTime;
    this.lastTime = time;

    if (!state.currentRun.paused && !state.currentRun.isGameOver && !state.currentRun.isVictory) {
      this.update(dt);
    }

    this.draw();

    if (state.currentRun.isGameOver) {
      audio.playGameOver();
      if (this.onGameOverCallback) this.onGameOverCallback();
      return;
    }

    if (state.currentRun.isVictory) {
      audio.playVictory();
      if (this.onVictoryCallback) this.onVictoryCallback();
      return;
    }

    if (!state.currentRun.paused) {
      this.animationId = requestAnimationFrame(this.loop);
    }
  };

  update(dt) {
    const run = state.currentRun;
    
    // 1. Time progression scaling
    const duration = run.durationConfig; // e.g. { seconds: 300, factor: 6 }
    run.realTimeElapsed += dt / 1000;
    
    // Scale timeline seconds (0 to 1800) based on config factor
    run.timeSurvived = Math.min(1800, run.realTimeElapsed * duration.factor);
    
    // Check Victory
    if (run.timeSurvived >= 1800) {
      state.triggerVictory();
      return;
    }

    // 2. Fetch current timeline event
    let currentEvent = TIMELINE[0];
    TIMELINE.forEach(e => {
      if (run.timeSurvived >= e.start && run.timeSurvived < e.end) {
        currentEvent = e;
      }
    });

    // 3. Spawners
    this.handleSpawns(dt, currentEvent);

    // 4. Update Spills (Player slowness check)
    let playerSlowed = false;
    for (let i = this.spills.length - 1; i >= 0; i--) {
      const isOverPlayer = this.spills[i].update(dt, this.player);
      if (isOverPlayer) playerSlowed = true;
    }

    // 5. Update Player (Librarian)
    this.player.update(dt, input.vector, playerSlowed);

    // 6. Camera tracking (smooth follow clamped inside MAP_SIZE)
    this.camera.x = this.player.x - this.camera.width / 2;
    this.camera.y = this.player.y - this.camera.height / 2;
    this.camera.x = Math.max(0, Math.min(MAP_SIZE.width - this.camera.width, this.camera.x));
    this.camera.y = Math.max(0, Math.min(MAP_SIZE.height - this.camera.height, this.camera.y));

    // 7. Update Bookshelves
    const fraction = run.timeSurvived / 1800; // Game progression progress
    this.bookshelves.forEach(shelf => shelf.update(dt, fraction));

    // 8. Update Books Floor check-in return zones
    for (let i = this.books.length - 1; i >= 0; i--) {
      const book = this.books[i];
      const result = book.update(dt, this.player);

      if (result.completed) {
        // Complete checkout!
        this.books.splice(i, 1);
        state.decreaseChaos(run.character.id === "mabel" ? 3.5 : 3.0); // Mabel returns restore extra
        run.booksReturned++;
        
        // XP gained from book check-in
        const xpAmount = book.type === "HEAVY" ? 35 : 20;
        const leveledUp = state.addXp(xpAmount);
        state.addCoins(1);

        audio.playBookCheckin(false);
        this.reshelveReturnedBook(book.x, book.y);

        // Particle floating indicator
        this.spawnParticle(book.x, book.y, "text", { text: "+XP", color: "#fbbf24" });
        for (let j = 0; j < 5; j++) {
          this.spawnParticle(book.x, book.y, "spark", {
            color: "#34d399",
            size: 3,
            vx: (Math.random() - 0.5) * 60,
            vy: (Math.random() - 0.5) * 60
          });
        }

        if (leveledUp) {
          audio.playLevelUp();
          this.triggerLevelUp();
        }
      }
    }

    // Passive Chaos buildup: each loose book on ground adds +0.06% Chaos per second
    const chaosBps = 0.06 * this.books.length;
    state.increaseChaos(chaosBps * (dt / 1000));

    // Sound danger alarm trigger
    if (run.chaosMeter >= 80) {
      audio.startDangerAlarm();
    } else {
      audio.stopDangerAlarm();
    }

    // 9. Update Weapons & Projectiles
    this.weaponManager.update(dt, this.player, this.kids, this.books, this.projectiles, this.bookshelves, this.spawnParticle);



    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const expired = proj.update(dt, this.player);

      if (expired) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Vacuums books on floor if cart / bookmobile touches them
      if (proj.type === "cart" || proj.type === "bookmobile") {
        for (let j = this.books.length - 1; j >= 0; j--) {
          const b = this.books[j];
          const distToCart = Math.sqrt(Math.pow(b.x - proj.x, 2) + Math.pow(b.y - proj.y, 2));
          if (distToCart < (proj.size + 10)) {
            // Cart checks book in!
            this.books.splice(j, 1);
            state.decreaseChaos(2.0);
            run.booksReturned++;
            const leveledUp = state.addXp(15);
            state.addCoins(1);

            audio.playBookCheckin(false);
            this.reshelveReturnedBook(b.x, b.y);

            this.spawnParticle(b.x, b.y, "text", { text: "Collected!", color: "#10b981", size: 9 });
            if (leveledUp) {
              audio.playLevelUp();
              this.triggerLevelUp();
            }
          }
        }
      }
    }

    // 10. Update Kids AI
    for (let i = this.kids.length - 1; i >= 0; i--) {
      const kid = this.kids[i];
      
      kid.update(dt, this.player, this.bookshelves, this.spawnBook);

      // Collide with Librarian (Take damage / Block movement)
      const distToPlayer = Math.sqrt(Math.pow(kid.x - this.player.x, 2) + Math.pow(kid.y - this.player.y, 2));
      const touchDist = kid.radius + this.player.radius;

      if (distToPlayer < touchDist) {
        if (kid.type === "chaperone") {
          // Check Evolve Weapon Conditions
          const evolvedSomething = this.checkEvolutions();
          if (evolvedSomething) {
            // Remove chaperone on evolution check
            this.kids.splice(i, 1);
            run.chaperonesRepelled++;
            continue;
          }
        }

        // Deal damage
        this.player.takeDamage(kid.patienceDamage);
        
        // Pushback player slightly
        const angle = Math.atan2(this.player.y - kid.y, this.player.x - kid.x);
        this.player.x += Math.cos(angle) * 20;
        this.player.y += Math.sin(angle) * 20;

        // Check if player bumped into Loot & Scoot kid -> Perfect Intercept!
        if (kid.carryingBook) {
          kid.carryingBook = false;
          state.decreaseChaos(4.0);
          run.booksReturned++;
          run.perfectIntercepts++;
          
          const leveledUp = state.addXp(40); // high bonus
          state.addCoins(3);

          audio.playBookCheckin(true); // Triumphant checkin
          this.reshelveReturnedBook(kid.x, kid.y);

          this.spawnParticle(kid.x, kid.y, "text", { text: "Perfect Intercept!", color: "#f59e0b", size: 13 });
          for (let j = 0; j < 8; j++) {
            this.spawnParticle(kid.x, kid.y, "spark", {
              color: "#fbbf24",
              size: 4,
              vx: (Math.random() - 0.5) * 80,
              vy: (Math.random() - 0.5) * 80
            });
          }

          if (leveledUp) {
            audio.playLevelUp();
            this.triggerLevelUp();
          }
        }
      }

      // Check Projectiles hits on Kids
      this.projectiles.forEach(proj => {
        if (proj.hits.has(kid.id || kid)) return; // already hit this projectile tick

        // Collision shapes
        let hit = false;
        if (proj.type === "shhhCone") {
          // Circular arc sector check
          const dist = Math.sqrt(Math.pow(kid.x - proj.x, 2) + Math.pow(kid.y - proj.y, 2));
          if (dist <= proj.radius) {
            const angleToKid = Math.atan2(kid.y - proj.y, kid.x - proj.x);
            // Difference in angles
            let diff = angleToKid - proj.angle;
            // normalize to -PI to PI
            diff = Math.atan2(Math.sin(diff), Math.cos(diff));
            const angleHalfWidth = (proj.size * Math.PI) / 360; // size is angle degrees
            if (Math.abs(diff) <= angleHalfWidth) {
              hit = true;
            }
          }
        } 
        else if (proj.type === "sonicScreamer" || proj.type === "netGrid") {
          // Simple circular radial hit
          const dist = Math.sqrt(Math.pow(kid.x - proj.x, 2) + Math.pow(kid.y - proj.y, 2));
          if (dist <= proj.radius || dist <= proj.size / 2) {
            hit = true;
          }
        }
        else {
          // Standard circle-circle hit
          const dist = Math.sqrt(Math.pow(kid.x - proj.x, 2) + Math.pow(kid.y - proj.y, 2));
          const hitDist = kid.radius + (proj.size ? proj.size / 2 : proj.radius);
          if (dist < hitDist) {
            hit = true;
          }
        }

        if (hit) {
          proj.hits.add(kid.id || kid);
          
          // Apply damage
          kid.patience = Math.max(0, kid.patience - proj.damage);
          
          // Apply knockback
          const kbAngle = Math.atan2(kid.y - proj.y, kid.x - proj.x);
          kid.applyKnockback(Math.cos(kbAngle) * proj.pushback * 1.5, Math.sin(kbAngle) * proj.pushback * 1.5, 300);
          
          // Stun
          if (proj.stunTime > 0) {
            kid.applyStun(proj.stunTime);
          }

          // Sparks
          this.spawnParticle(kid.x, kid.y, "spark", {
            color: proj.type === "sonicScreamer" ? "#a855f7" : "#ef4444",
            size: 3,
            vx: Math.cos(kbAngle) * 50 + (Math.random() - 0.5) * 30,
            vy: Math.sin(kbAngle) * 50 + (Math.random() - 0.5) * 30
          });

          // Codex Gigas coin marking: Overdue stamps!
          if (proj.type === "codexGigas" && !kid.overdueCoinSpawns) {
            kid.overdueCoinSpawns = true;
            // Spawn overdue late fee coin particle
            state.addCoins(2);
            audio.playCoin();
            run.overdueCoinsCollected += 2;
            this.spawnParticle(kid.x, kid.y - 10, "text", { text: "Late Fee! 🪙", color: "#eab308", size: 9 });
          }

          // Drop books immediately if carrying
          if (kid.carryingBook && Math.random() < 0.5) {
            kid.carryingBook = false;
            this.spawnBook(kid.x, kid.y, "STANDARD");
            this.spawnParticle(kid.x, kid.y, "text", { text: "Recovered!", color: "#10b981", size: 9 });
          }
        }
      });

      // Death / Pacified Check
      if (kid.patience <= 0) {
        this.kids.splice(i, 1);
        
        // Award XP
        const baseXP = kid.type === "boss" ? 500 : (kid.type === "chaperone" ? 100 : (kid.type === "teen" ? 40 : 15));
        const leveledUp = state.addXp(baseXP);
        
        // Spawn coin
        const coinVal = kid.type === "boss" ? 100 : (kid.type === "chaperone" ? 10 : 1);
        state.addCoins(coinVal);
        
        audio.playCoin();

        this.spawnParticle(kid.x, kid.y, "text", { text: `+${coinVal} Coins!`, color: "#eab308" });

        // Smoke particles
        for (let j = 0; j < 8; j++) {
          this.spawnParticle(kid.x, kid.y, "chaos-smoke", {
            size: 10 + Math.random() * 8,
            vx: (Math.random() - 0.5) * 70,
            vy: (Math.random() - 0.5) * 70,
            duration: 600
          });
        }

        if (kid.type === "boss") {
          run.isVictory = true;
        }

        if (kid.type === "chaperone") {
          run.chaperonesRepelled++;
        }

        if (leveledUp) {
          audio.playLevelUp();
          this.triggerLevelUp();
        }
      }
    }

    // 11. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const expired = this.particles[i].update(dt);
      if (expired) {
        this.particles.splice(i, 1);
      }
    }
  }

  // Spawning logic details
  handleSpawns(dt, currentEvent) {
    const run = state.currentRun;
    
    // Kid spawn clock: scales based on event rules
    this.spawnTimer += dt;
    
    // Basic interval calculation (e.g. spawns every 1.8 seconds, compressed by timeline speed)
    const baseSpawnRate = 2200; // spawn every 2.2s
    let activeSpawnInterval = baseSpawnRate;
    
    // Sum spawnRates configurations
    let spawnWeight = 0;
    Object.keys(currentEvent.spawnRates).forEach(type => {
      spawnWeight += currentEvent.spawnRates[type];
    });
    
    activeSpawnInterval = baseSpawnRate / Math.max(0.5, spawnWeight);

    if (this.spawnTimer >= activeSpawnInterval && this.kids.length < 200) {
      this.spawnTimer = 0;

      // Select kid type by rolling weight
      let rolled = Math.random() * spawnWeight;
      let selectedType = "toddler";
      let runningSum = 0;
      
      const rates = currentEvent.spawnRates;
      for (const [type, weight] of Object.entries(rates)) {
        runningSum += weight;
        if (rolled <= runningSum) {
          selectedType = type;
          break;
        }
      }

      // Spawn on edges relative to camera/player
      if (selectedType === "boss") {
        if (!this.bossSpawned) {
          this.bossSpawned = true;
          this.spawnKidAtBoundary("boss");
          this.spawnParticle(this.player.x, this.player.y - 40, "text", { text: "⚠️ Entitled Parent Approaching! ⚠️", color: "#f43f5e", size: 14 });
        }
      } else {
        this.spawnKidAtBoundary(selectedType);
      }
    }

    // Puddle spawn timer
    this.spillTimer += dt;
    if (this.spillTimer >= 9000 && this.spills.length < 15) {
      this.spillTimer = 0;
      
      // Spawns a coffee puddle under a random Elementary kid or near player
      let sx = this.player.x + (Math.random() - 0.5) * 500;
      let sy = this.player.y + (Math.random() - 0.5) * 500;
      
      if (this.kids.length > 0) {
        const rkid = this.kids[Math.floor(Math.random() * this.kids.length)];
        sx = rkid.x;
        sy = rkid.y;
      }
      
      this.spills.push(new Spill(sx, sy));
      audio.playBookDrop();
    }
  }

  spawnKidAtBoundary(type) {
    const angle = Math.random() * Math.PI * 2;
    // Spawn just outside camera viewport
    const spawnDist = Math.max(this.camera.width, this.camera.height) * 0.6;
    let kx = this.player.x + Math.cos(angle) * spawnDist;
    let ky = this.player.y + Math.sin(angle) * spawnDist;

    // Clamp within map bounds
    kx = Math.max(30, Math.min(MAP_SIZE.width - 30, kx));
    ky = Math.max(30, Math.min(MAP_SIZE.height - 30, ky));

    const kid = new Kid(kx, ky, type);
    kid.id = Math.random().toString(36).substr(2, 9);
    this.kids.push(kid);
  }

  // Evolution trigger check
  checkEvolutions() {
    const run = state.currentRun;
    let evolved = false;

    Object.keys(run.weapons).forEach(weaponId => {
      const isEvolved = run.evolutions[weaponId];
      if (isEvolved) return; // already evolved

      const lvl = run.weapons[weaponId];
      if (lvl === 8) {
        // Find matching passive
        let matchingPair = null;
        Object.keys(EVOLUTIONS).forEach(evoKey => {
          const evo = EVOLUTIONS[evoKey];
          if (evo.weapon === weaponId) {
            matchingPair = evo;
          }
        });

        if (matchingPair) {
          const passiveLvl = run.passives[matchingPair.passive];
          if (passiveLvl !== undefined && passiveLvl > 0) {
            // Evolve!
            delete run.weapons[weaponId];
            
            // Map weapon evolutions
            let evolvedId = "sonicScreamer";
            if (weaponId === "cart") evolvedId = "bookmobile";
            if (weaponId === "encyclopedia") evolvedId = "codexGigas";
            if (weaponId === "laser") evolvedId = "fiberOpticNet";

            run.weapons[evolvedId] = 1; // set evolved
            run.evolutions[evolvedId] = true;
            
            audio.playLevelUp(); // fanfares

            // Trigger beautiful overlay chest-opening alert
            this.triggerEvolutionOverlay(evolvedId);
            evolved = true;
          }
        }
      }
    });
    return evolved;
  }

  triggerLevelUp() {
    this.pause();
    if (this.onLevelUpCallback) {
      this.onLevelUpCallback();
    }
  }

  triggerEvolutionOverlay(evolvedId) {
    this.pause();
    // Render beautiful popup showing evolution text
    const overlay = document.getElementById("levelup-overlay");
    const container = document.getElementById("levelup-choices");
    const title = document.querySelector(".levelup-title");
    
    if (overlay && container) {
      title.innerText = "Administrative Evolution! 🌟";
      title.style.color = "#a855f7"; // purple glow

      const evoData = EVOLUTIONS[evolvedId];
      container.innerHTML = `
        <div class="levelup-card glass" style="grid-column: 1 / -1; max-width: 400px; margin: 0 auto; border-color: #a855f7; box-shadow: 0 0 25px rgba(168, 85, 247, 0.45);">
          <div class="levelup-card-icon">${evoData.icon}</div>
          <div class="levelup-card-name" style="font-size: 1.4rem; color: #fff;">${evoData.name}</div>
          <div class="levelup-card-type evolution">Masterpiece Evolution</div>
          <div class="levelup-card-desc" style="font-size: 0.9rem; margin-top: 0.5rem; color: var(--text-primary);">${evoData.description}</div>
          <button id="btn-confirm-evo" class="btn btn-primary" style="margin-top: 1.5rem; width: 100%; background: #a855f7; border: none; box-shadow: 0 4px 10px rgba(168, 85, 247, 0.45);">Resume Duty</button>
        </div>
      `;
      overlay.classList.add("active");

      document.getElementById("btn-confirm-evo").onclick = () => {
        overlay.classList.remove("active");
        title.innerText = "Administrative Upgrade";
        title.style.color = "var(--color-xp)";
        this.resume();
      };
    }
  }

  // Draw loop canvas rendering
  draw() {
    if (!this.ctx) return;
    
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 1. Draw floor carpet patterns
    const gridSpacing = 64;
    const offsetX = -this.camera.x % gridSpacing;
    const offsetY = -this.camera.y % gridSpacing;
    
    this.ctx.strokeStyle = "rgba(255, 255, 255, 0.015)";
    this.ctx.lineWidth = 1.0;
    
    // Draw vertical lines
    for (let x = offsetX; x < this.canvas.width; x += gridSpacing) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.canvas.height);
      this.ctx.stroke();
    }
    // Draw horizontal lines
    for (let y = offsetY; y < this.canvas.height; y += gridSpacing) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.canvas.width, y);
      this.ctx.stroke();
    }

    // Render floor boundary guides
    this.ctx.strokeStyle = "rgba(239, 68, 68, 0.08)";
    this.ctx.lineWidth = 4;
    this.ctx.strokeRect(-this.camera.x, -this.camera.y, MAP_SIZE.width, MAP_SIZE.height);

    // 2. Draw Spills
    this.spills.forEach(spill => spill.draw(this.ctx, this.camera));

    // 3. Draw Bookshelves
    this.bookshelves.forEach(shelf => shelf.draw(this.ctx, this.camera));

    // 4. Draw Floor Books
    const run = state.currentRun;
    this.books.forEach(book => {
      // check if player is in range of returns
      const dist = Math.sqrt(Math.pow(book.x - this.player.x, 2) + Math.pow(book.y - this.player.y, 2));
      const inRange = dist <= this.player.pickupRadius;
      book.draw(this.ctx, this.camera, inRange);
    });

    // 5. Draw Projectiles
    this.projectiles.forEach(proj => proj.draw(this.ctx, this.camera));

    // 6. Draw Kids
    this.kids.forEach(kid => kid.draw(this.ctx, this.camera));

    // 7. Draw Player (Librarian)
    this.player.draw(this.ctx, this.camera);

    // 8. Draw Particles
    this.particles.forEach(p => p.draw(this.ctx, this.camera));

    // Sync HUD displays
    this.syncHUD();
  }

  syncHUD() {
    const run = state.currentRun;
    
    // XP
    const pctXP = run.xp / run.xpNeeded;
    const hudXpFill = document.getElementById("hud-xp-fill");
    if (hudXpFill) hudXpFill.style.width = `${pctXP * 100}%`;
    
    const hudLvl = document.getElementById("hud-lvl");
    if (hudLvl) hudLvl.innerText = `LV ${run.level}`;

    // Timer
    const totalTimeline = 1800; // 30 mins
    const elapsed = Math.floor(run.timeSurvived);
    const m = Math.floor(elapsed / 60).toString().padStart(2, "0");
    const s = (elapsed % 60).toString().padStart(2, "0");
    
    const hudTimer = document.getElementById("hud-timer");
    if (hudTimer) hudTimer.innerText = `${m}:${s}`;

    // Coins Collected
    const hudCoins = document.getElementById("hud-coins-collected");
    if (hudCoins) hudCoins.innerText = run.coinsEarned;

    // Active Cheats HUD Indicators
    const hudCheats = document.getElementById("hud-active-cheats");
    if (hudCheats) {
      let cheatsHtml = "";
      if (state.cheats.powerGiver) {
        cheatsHtml += `<div class="hud-stat-box" style="border-color: var(--color-accent); color: var(--color-accent); font-size: 0.9rem; padding: 0.15rem 0.4rem;" title="Power Giver Active">⚡</div>`;
      }
      if (state.cheats.antiChaos) {
        cheatsHtml += `<div class="hud-stat-box" style="border-color: var(--color-success); color: var(--color-success); font-size: 0.9rem; padding: 0.15rem 0.4rem;" title="Anti-Chaos Active (Chaos capped at 50%)">🛡️</div>`;
      }
      hudCheats.innerHTML = cheatsHtml;
    }

    // Chaos Meter Thermometer
    const hudChaosFill = document.getElementById("hud-chaos-fill");
    const hudChaosVal = document.getElementById("hud-chaos-val");
    if (hudChaosFill && hudChaosVal) {
      const chaosPct = run.chaosMeter;
      hudChaosFill.style.height = `${chaosPct}%`;
      hudChaosVal.innerText = `${Math.floor(chaosPct)}%`;

      if (chaosPct >= 80) {
        hudChaosFill.classList.add("danger-pulse");
        hudChaosVal.classList.add("danger-pulse");
      } else {
        hudChaosFill.classList.remove("danger-pulse");
        hudChaosVal.classList.remove("danger-pulse");
      }
    }

    // Update inventory slots HUD
    this.updateInventoryHUD();
  }

  updateInventoryHUD() {
    const run = state.currentRun;
    
    // Weapons HUD (max 6)
    const activeWeaponsList = Object.keys(run.weapons);
    for (let i = 0; i < 6; i++) {
      const slot = document.getElementById(`weapon-slot-${i}`);
      if (!slot) continue;
      
      const weaponId = activeWeaponsList[i];
      if (weaponId) {
        slot.classList.remove("empty");
        
        // Fetch weapon data representation
        const isEvolved = run.evolutions[weaponId];
        const wData = isEvolved ? EVOLUTIONS[weaponId] : WEAPONS[weaponId];
        const level = run.weapons[weaponId];

        slot.innerHTML = `
          <span>${wData.icon}</span>
          <span class="slot-level ${isEvolved ? "evolved" : ""}">${isEvolved ? "EVO" : `L${level}`}</span>
        `;
      } else {
        slot.classList.add("empty");
        slot.innerHTML = "";
      }
    }

    // Passives HUD (max 6)
    const activePassivesList = Object.keys(run.passives);
    for (let i = 0; i < 6; i++) {
      const slot = document.getElementById(`passive-slot-${i}`);
      if (!slot) continue;
      
      const passiveId = activePassivesList[i];
      if (passiveId) {
        slot.classList.remove("empty");
        const pData = PASSIVES[passiveId];
        const level = run.passives[passiveId];
        
        slot.innerHTML = `
          <span>${pData.icon}</span>
          <span class="slot-level">L${level}</span>
        `;
      } else {
        slot.classList.add("empty");
        slot.innerHTML = "";
      }
    }
  }
}

export const engine = new GameEngine();
export default engine;
