// Library Survivor - Weapon & Item Attack System
import { WEAPONS, PASSIVES, EVOLUTIONS } from "./config.js";
import { state } from "./state.js";
import { audio } from "./audio.js";
import { Projectile, Particle } from "./entities.js";
import { input } from "./input.js";

function getDist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export class WeaponManager {
  constructor() {
    this.cooldowns = {};
    this.orbitingBooks = []; // track active encyclopedias
    
    // Timer to update continuous orbit objects
    this.orbitAngle = 0;
  }

  reset() {
    this.cooldowns = {};
    this.orbitingBooks = [];
    this.orbitAngle = 0;
  }

  update(dt, player, kids, books, projectiles, bookshelves, spawnParticle) {
    const run = state.currentRun;
    if (!run.active || run.paused || run.isGameOver || run.isVictory) return;

    // Calculate Cooldown Reduction
    let cooldownReduction = player.charConfig.cooldownReduction; // e.g. Greg has 10%
    const coffeeLvl = run.passives["coffee"];
    if (coffeeLvl) {
      const coffeeUpgrades = [0, 0.08, 0.15, 0.22, 0.28, 0.35];
      cooldownReduction += coffeeUpgrades[coffeeLvl] || 0;
    }
    const shopRank = state.upgrades["cooldown"] || 0;
    cooldownReduction += shopRank * 0.04;
    const cooldownMultiplier = Math.max(0.4, 1.0 - cooldownReduction); // floor at 60% reduction

    // Process all active weapons
    Object.keys(run.weapons).forEach(weaponId => {
      const isEvolved = run.evolutions[weaponId];
      
      // Orbiting Encyclopedias and Codex Gigas are updated continuously, not on intervals
      if ((weaponId === "encyclopedia" && !isEvolved) || (weaponId === "codexGigas")) {
        this.updateOrbitingBooks(dt, player, projectiles, isEvolved);
        return;
      }

      // Initialize cooldown
      if (this.cooldowns[weaponId] === undefined) {
        this.cooldowns[weaponId] = 100;
      }

      this.cooldowns[weaponId] -= dt;

      if (this.cooldowns[weaponId] <= 0) {
        // Fire weapon!
        this.fireWeapon(weaponId, player, kids, books, projectiles, bookshelves, spawnParticle, isEvolved);
        
        // Reset cooldown
        const lvl = run.weapons[weaponId];
        const config = WEAPONS[isEvolved ? EVOLUTIONS[weaponId].weapon : weaponId];
        const levelConfig = config.levels[lvl - 1] || config.levels[0];
        
        this.cooldowns[weaponId] = levelConfig.cooldown * cooldownMultiplier;
      }
    });
  }

  // Handle continuous orbit update
  updateOrbitingBooks(dt, player, projectiles, isEvolved) {
    const run = state.currentRun;
    const level = run.weapons[isEvolved ? "codexGigas" : "encyclopedia"];
    const config = WEAPONS["encyclopedia"];
    const levelConfig = config.levels[level - 1] || config.levels[0];

    // Clear old ones from projectiles list
    for (let i = projectiles.length - 1; i >= 0; i--) {
      if (projectiles[i].type === "encyclopedia" || projectiles[i].type === "codexGigas") {
        projectiles.splice(i, 1);
      }
    }

    // Update base rotation angle
    const orbitSpeed = levelConfig.speed * (isEvolved ? 1.6 : 1.0);
    this.orbitAngle += orbitSpeed * (dt / 1000);

    const count = levelConfig.count + (isEvolved ? 2 : 0);
    const radius = levelConfig.radius + (isEvolved ? 15 : 0);
    const size = levelConfig.size + (isEvolved ? 8 : 0);

    // Spawn current positions as active projectiles
    for (let i = 0; i < count; i++) {
      const angle = this.orbitAngle + (i * (Math.PI * 2) / count);
      const px = player.x + Math.cos(angle) * radius;
      const py = player.y + Math.sin(angle) * radius;

      const proj = new Projectile(px, py, orbitSpeed, 0, isEvolved ? "codexGigas" : "encyclopedia", {
        angle,
        radius,
        size,
        duration: 100, // regenerated next tick
        damage: isEvolved ? 45 : 20,
        pushback: isEvolved ? 120 : 60
      });
      projectiles.push(proj);
    }
  }

  fireWeapon(weaponId, player, kids, books, projectiles, bookshelves, spawnParticle, isEvolved) {
    const run = state.currentRun;
    const level = run.weapons[weaponId];
    
    if (weaponId === "laser" && !isEvolved) {
      this.fireLaser(level, player, kids, projectiles, spawnParticle);
    } 
    else if (weaponId === "shhh" && !isEvolved) {
      this.fireShhh(level, player, projectiles);
    }
    else if (weaponId === "cart" && !isEvolved) {
      this.fireCart(level, player, projectiles);
    }
    // Evolutions
    else if (weaponId === "sonicScreamer") {
      this.fireSonicScreamer(player, projectiles);
    }
    else if (weaponId === "bookmobile") {
      this.fireBookmobile(player, books, projectiles);
    }
    else if (weaponId === "fiberOpticNet") {
      this.fireFiberOpticNet(player, books, kids, projectiles, bookshelves, spawnParticle);
    }
  }

  // 1. BASE BARCODE LASER
  fireLaser(level, player, kids, projectiles, spawnParticle) {
    const config = WEAPONS.laser.levels[level - 1] || WEAPONS.laser.levels[0];
    const count = config.count;
    
    // Find fastest children in range
    const kidsInRange = kids.filter(k => {
      const dx = k.x - player.x;
      const dy = k.y - player.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      return dist <= config.range && k.stunTimer <= 0;
    });

    // Sort by speed descending
    kidsInRange.sort((a, b) => b.speed - a.speed);

    const targets = kidsInRange.slice(0, count);
    if (targets.length === 0) return;

    audio.playLaser();

    targets.forEach(target => {
      // Spawn laser path visual
      const proj = new Projectile(target.x, target.y, player.x, player.y, "laser", {
        duration: 150, // transient flash
        damage: config.damage,
        pushback: 15
      });
      projectiles.push(proj);

      // Hit kid immediately
      target.patience = Math.max(0, target.patience - config.damage);
      // Force drop book if carrying
      if (target.carryingBook && Math.random() < 0.6) {
        target.carryingBook = false;
        // drops in place
        spawnParticle(target.x, target.y, "text", { text: "Dropped!", color: "#ef4444" });
      }
      
      // laser pushes back slightly and stuns for 0.4s
      const angle = Math.atan2(target.y - player.y, target.x - player.x);
      target.applyKnockback(Math.cos(angle) * 150, Math.sin(angle) * 150, 200);
      target.applyStun(400);

      // sparks
      for (let i = 0; i < 4; i++) {
        spawnParticle(target.x, target.y, "spark", {
          color: "#0ea5e9",
          size: 4 + Math.random() * 3,
          vx: (Math.random() - 0.5) * 80,
          vy: (Math.random() - 0.5) * 80
        });
      }
    });
  }

  // 2. BASE SHHH CONE
  fireShhh(level, player, projectiles) {
    const config = WEAPONS.shhh.levels[level - 1] || WEAPONS.shhh.levels[0];
    const angle = Math.atan2(input.facing.y, input.facing.x);

    audio.playSonic();

    // Cone projectile
    const proj = new Projectile(player.x, player.y, 0, 0, "shhhCone", {
      angle,
      radius: config.range,
      size: config.angle, // angle width in degrees
      duration: 350,
      damage: 10,
      pushback: config.pushback,
      stunTime: config.stunTime
    });
    projectiles.push(proj);
  }

  // 3. BASE BOOK CART
  fireCart(level, player, projectiles) {
    const config = WEAPONS.cart.levels[level - 1] || WEAPONS.cart.levels[0];
    const count = config.count;

    // Spawn carts traveling horizontally across screen
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const startX = player.x - side * 400; // spawn slightly off screen relative to player
      const startY = player.y + (i - (count - 1) / 2) * 50; // offset vertically
      
      const vx = side * config.speed;
      const vy = 0;
      
      const proj = new Projectile(startX, startY, vx, vy, "cart", {
        angle: side > 0 ? 0 : Math.PI,
        size: config.size,
        duration: config.duration,
        damage: 25,
        pushback: 100
      });
      projectiles.push(proj);
    }
  }

  // 4. EVOLVED SONIC SCREAMER
  fireSonicScreamer(player, projectiles) {
    audio.playSonic();
    
    const proj = new Projectile(player.x, player.y, 0, 0, "sonicScreamer", {
      radius: 180, // wide 360 ring
      duration: 600,
      damage: 20,
      pushback: 180,
      stunTime: 2000 // 2 seconds freeze
    });
    projectiles.push(proj);
  }

  // 5. EVOLVED BOOKMOBILE
  fireBookmobile(player, books, projectiles) {
    // Find largest cluster of books on map
    let targetX = player.x + (Math.random() - 0.5) * 300;
    let targetY = player.y + (Math.random() - 0.5) * 300;

    if (books.length > 0) {
      // Simple grid density calculation
      let bestBook = books[0];
      let maxNearby = 0;
      books.forEach(b1 => {
        let nearby = 0;
        books.forEach(b2 => {
          if (getDist(b1.x, b1.y, b2.x, b2.y) < 120) nearby++;
        });
        if (nearby > maxNearby) {
          maxNearby = nearby;
          bestBook = b1;
        }
      });
      targetX = bestBook.x;
      targetY = bestBook.y;
    }

    // Spawn a smart cart traveling towards the dense cluster
    const angle = Math.atan2(targetY - player.y, targetX - player.x);
    const speed = 360;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;

    const proj = new Projectile(player.x, player.y, vx, vy, "bookmobile", {
      angle,
      size: 55,
      duration: 4000,
      damage: 45,
      pushback: 140
    });
    projectiles.push(proj);
  }

  // 6. EVOLVED FIBER-OPTIC NET
  fireFiberOpticNet(player, books, kids, projectiles, bookshelves, spawnParticle) {
    audio.playLaser();

    // Spawns a grid network box centered on the player
    const size = 320;
    const proj = new Projectile(player.x, player.y, 0, 0, "netGrid", {
      size,
      duration: 1000,
      damage: 30
    });
    projectiles.push(proj);

    // Instant return of any books within the grid!
    for (let i = books.length - 1; i >= 0; i--) {
      const b = books[i];
      const dx = Math.abs(b.x - player.x);
      const dy = Math.abs(b.y - player.y);
      if (dx <= size / 2 && dy <= size / 2) {
        // Returned immediately!
        books.splice(i, 1);
        state.decreaseChaos(3.0);
        state.currentRun.booksReturned++;
        const leveledUp = state.addXp(20);
        state.addCoins(1);

        audio.playBookCheckin(false);

        // Find nearest bookshelf to restock
        let nearestShelf = null;
        let minDist = Infinity;
        bookshelves.forEach(shelf => {
          if (shelf.booksCount < 5) {
            const d = getDist(shelf.x + shelf.width / 2, shelf.y + shelf.height / 2, b.x, b.y);
            if (d < minDist) {
              minDist = d;
              nearestShelf = shelf;
            }
          }
        });
        if (nearestShelf) {
          nearestShelf.booksCount++;
        }

        // Particle
        spawnParticle(b.x, b.y, "text", { text: "Checked In!", color: "#10b981", size: 10 });
        for (let j = 0; j < 5; j++) {
          spawnParticle(b.x, b.y, "spark", {
            color: "#10b981",
            size: 3,
            vx: (Math.random() - 0.5) * 60,
            vy: (Math.random() - 0.5) * 60
          });
        }
      }
    }

    // Intercept books directly from children within the grid
    kids.forEach(k => {
      const dx = Math.abs(k.x - player.x);
      const dy = Math.abs(k.y - player.y);
      if (dx <= size / 2 && dy <= size / 2 && k.carryingBook) {
        // Perfect intercept!
        k.carryingBook = false;
        state.decreaseChaos(4.0);
        state.currentRun.booksReturned++;
        state.currentRun.perfectIntercepts++;
        const leveledUp = state.addXp(40); // Perfect intercept bonus
        state.addCoins(3);

        audio.playBookCheckin(true);

        // Find nearest bookshelf to restock
        let nearestShelf = null;
        let minDist = Infinity;
        bookshelves.forEach(shelf => {
          if (shelf.booksCount < 5) {
            const d = getDist(shelf.x + shelf.width / 2, shelf.y + shelf.height / 2, k.x, k.y);
            if (d < minDist) {
              minDist = d;
              nearestShelf = shelf;
            }
          }
        });
        if (nearestShelf) {
          nearestShelf.booksCount++;
        }

        spawnParticle(k.x, k.y, "text", { text: "Perfect Intercept!", color: "#f59e0b", size: 12 });
        for (let j = 0; j < 8; j++) {
          spawnParticle(k.x, k.y, "spark", {
            color: "#f59e0b",
            size: 4,
            vx: (Math.random() - 0.5) * 100,
            vy: (Math.random() - 0.5) * 100
          });
        }
      }
    });
  }
}
