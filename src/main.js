// Library Survivor - Game Orchestration & Main Application UI
import { CHARACTERS, WEAPONS, PASSIVES, SHOP_UPGRADES, GAME_DURATIONS } from "./game/config.js";
import { state } from "./game/state.js";
import { audio } from "./game/audio.js";
import { engine } from "./game/engine.js";

class ApplicationManager {
  constructor() {
    this.currentScreen = "title-screen";
    this.selectedCharId = null;
    this.bgCanvas = null;
    this.bgCtx = null;
    this.bgParticles = [];
    this.bgAnimationId = null;
  }

  start() {
    this.initUI();
    this.initMenuBg();
    this.showScreen("title-screen");
  }

  showScreen(screenId) {
    // Hide all screens
    document.querySelectorAll(".screen").forEach(s => {
      s.classList.remove("active");
    });

    // Show target
    const target = document.getElementById(screenId);
    if (target) {
      target.classList.add("active");
      this.currentScreen = screenId;
    }

    // Toggle menu animations
    if (screenId === "title-screen" || screenId === "char-select-screen" || screenId === "shop-screen" || screenId === "info-screen") {
      this.startMenuBg();
    } else {
      this.stopMenuBg();
    }

    // Refresh dynamic shops & cheats
    if (screenId === "shop-screen") {
      this.renderShop();
    } else if (screenId === "title-screen") {
      this.renderCheatBadges();
    }
  }

  initUI() {
    // Enable AudioContext on first body click
    document.body.addEventListener("click", () => {
      audio.init();
    }, { once: true });

    // --- TITLE SCREEN ACTIONS ---
    document.getElementById("btn-to-char-select").onclick = () => {
      this.renderCharacterRoster();
      this.showScreen("char-select-screen");
    };

    document.getElementById("btn-to-shop").onclick = () => {
      this.showScreen("shop-screen");
    };

    document.getElementById("btn-to-info").onclick = () => {
      this.showScreen("info-screen");
    };

    // --- CHARACTER SELECT ACTIONS ---
    document.getElementById("btn-char-back").onclick = () => {
      this.showScreen("title-screen");
    };

    document.getElementById("btn-char-confirm").onclick = () => {
      if (!this.selectedCharId) return;

      const durationKey = document.getElementById("select-duration").value;
      const durationConfig = GAME_DURATIONS[durationKey];

      // Clock In
      state.currentRun.character = CHARACTERS[this.selectedCharId];
      this.showScreen("game-screen");

      // Start gameplay
      const canvas = document.getElementById("game-canvas");
      engine.init(
        canvas,
        () => this.handleLevelUp(),
        () => this.handleGameOver(),
        () => this.handleVictory()
      );
      engine.start(this.selectedCharId, durationConfig);
    };

    // --- SHOP & CHEATCODE ACTIONS ---
    document.getElementById("btn-shop-back").onclick = () => {
      this.showScreen("title-screen");
    };

    const submitCheat = () => {
      const inputField = document.getElementById("input-cheatcode");
      const feedback = document.getElementById("cheat-feedback");
      if (!inputField || !feedback) return;

      const codeRaw = inputField.value.trim();
      const codeClean = codeRaw.toLowerCase().replace(/['\s-]/g, "");

      if (codeClean === "powergiver") {
        state.cheats.powerGiver = !state.cheats.powerGiver;
        inputField.value = "";
        
        if (state.cheats.powerGiver) {
          feedback.style.color = "var(--color-success)";
          feedback.innerText = "⚡ Power Giver override activated! Max superpower next shift.";
          audio.playLevelUp();

          // Apply immediately if active in a running game
          if (state.currentRun.active && engine.player) {
            const startWep = state.currentRun.character.startingWeapon;
            const allSuperpowers = [];

            // 1. Existing weapons that are not maxed
            Object.keys(state.currentRun.weapons).forEach(wKey => {
              if (state.currentRun.weapons[wKey] < 8 && !state.currentRun.evolutions[wKey]) {
                allSuperpowers.push({ type: "weapon", id: wKey, maxLevel: 8 });
              }
            });

            // 2. Existing passives that are not maxed
            Object.keys(state.currentRun.passives).forEach(pKey => {
              if (state.currentRun.passives[pKey] < 5) {
                allSuperpowers.push({ type: "passive", id: pKey, maxLevel: 5 });
              }
            });

            // 3. New weapons if slots available
            if (Object.keys(state.currentRun.weapons).length < 6) {
              Object.keys(WEAPONS).forEach(wKey => {
                if (state.currentRun.weapons[wKey] === undefined) {
                  allSuperpowers.push({ type: "new_weapon", id: wKey, maxLevel: 8 });
                }
              });
            }

            // 4. New passives if slots available
            if (Object.keys(state.currentRun.passives).length < 6) {
              Object.keys(PASSIVES).forEach(pKey => {
                if (state.currentRun.passives[pKey] === undefined) {
                  allSuperpowers.push({ type: "new_passive", id: pKey, maxLevel: 5 });
                }
              });
            }

            if (allSuperpowers.length > 0) {
              const rolled = allSuperpowers[Math.floor(Math.random() * allSuperpowers.length)];
              let titleLabel = "";
              if (rolled.type === "weapon" || rolled.type === "new_weapon") {
                state.currentRun.weapons[rolled.id] = rolled.maxLevel;
                titleLabel = WEAPONS[rolled.id].name;
              } else {
                state.currentRun.passives[rolled.id] = rolled.maxLevel;
                titleLabel = PASSIVES[rolled.id].name;
              }

              engine.spawnParticle(engine.player.x, engine.player.y - 30, "text", {
                text: `Granted Max ${titleLabel}! ⚡`,
                color: "#0ea5e9",
                size: 14,
                duration: 3500
              });
            }
          }
        } else {
          feedback.style.color = "var(--text-secondary)";
          feedback.innerText = "Power Giver deactivated.";
          audio.playBookDrop();
        }
      } 
      else if (codeClean === "antichaos") {
        state.cheats.antiChaos = !state.cheats.antiChaos;
        inputField.value = "";
        
        if (state.cheats.antiChaos) {
          feedback.style.color = "var(--color-success)";
          feedback.innerText = "🛡️ Anti-Chaos override activated! Chaos capped at 50%.";
          audio.playLevelUp();

          // Apply immediately if active in a running game
          if (state.currentRun.active) {
            state.currentRun.chaosMeter = Math.min(50, state.currentRun.chaosMeter);
            if (engine.player) {
              engine.spawnParticle(engine.player.x, engine.player.y - 30, "text", {
                text: "Anti-Chaos Active! Capped at 50% 🛡️",
                color: "var(--color-success)",
                size: 14,
                duration: 3000
              });
            }
          }
        } else {
          feedback.style.color = "var(--text-secondary)";
          feedback.innerText = "Anti-Chaos deactivated.";
          audio.playBookDrop();
        }
      } 
      else if (codeClean === "") {
        feedback.innerText = "";
      }
      else {
        feedback.style.color = "var(--color-danger)";
        feedback.innerText = "❌ Invalid Administrative Override Code.";
        audio.playBookDrop();
      }

      this.renderCheatBadges();
    };

    document.getElementById("btn-apply-cheat").onclick = submitCheat;
    
    const mobileCheatBtn = document.getElementById("btn-mobile-cheat");
    if (mobileCheatBtn) {
      mobileCheatBtn.onclick = () => {
        const code = prompt("Enter Administrative Override Code:");
        if (code !== null) {
          const inputField = document.getElementById("input-cheatcode");
          if (inputField) {
            inputField.value = code;
            submitCheat();
          }
        }
      };
    }

    document.getElementById("input-cheatcode").onkeydown = (e) => {
      if (e.key === "Enter") {
        submitCheat();
      }
    };

    // --- RULES ACTIONS ---
    document.getElementById("btn-info-back").onclick = () => {
      this.showScreen("title-screen");
    };

    // --- IN-GAME OVERLAY BINDINGS ---
    document.getElementById("btn-pause-toggle").onclick = () => {
      engine.pause();
      document.getElementById("pause-overlay").classList.add("active");
      
      // Reset inputs & feedback and refresh badges inside pause menu
      const inputField = document.getElementById("input-cheatcode");
      const feedback = document.getElementById("cheat-feedback");
      if (inputField) inputField.value = "";
      if (feedback) feedback.innerText = "";
      this.renderCheatBadges();
    };

    document.getElementById("btn-resume").onclick = () => {
      document.getElementById("pause-overlay").classList.remove("active");
      engine.resume();
    };

    document.getElementById("btn-mute").onclick = () => {
      const btn = document.getElementById("btn-mute");
      const isMuted = !audio.isMuted;
      audio.setMute(isMuted);
      btn.innerText = isMuted ? "🔊 Unmute" : "🔇 Mute";
    };

    document.getElementById("btn-quit").onclick = () => {
      if (confirm("Are you sure you want to abandon your shift? You will lose any coins earned this run.")) {
        document.getElementById("pause-overlay").classList.remove("active");
        engine.quit();
        this.showScreen("title-screen");
      }
    };

    // --- RETRY & CLOSE ACTIONS ---
    document.getElementById("btn-go-menu").onclick = () => {
      document.getElementById("gameover-overlay").classList.remove("active");
      this.showScreen("title-screen");
    };

    // Global keyboard listener for live gameplay cheats
    let typedBuffer = "";
    window.addEventListener("keydown", (e) => {
      // Don't capture cheats if typing in the cheat input box!
      if (document.activeElement && document.activeElement.id === "input-cheatcode") return;
      
      if (e.key.length === 1) {
        typedBuffer += e.key.toLowerCase();
        if (typedBuffer.length > 20) {
          typedBuffer = typedBuffer.slice(-20);
        }

        if (typedBuffer.endsWith("powergiver")) {
          typedBuffer = "";
          state.cheats.powerGiver = !state.cheats.powerGiver;
          audio.playLevelUp();
          
          if (state.cheats.powerGiver) {
            if (state.currentRun.active && engine.player) {
              const startWep = state.currentRun.character.startingWeapon;
              const allSuperpowers = [];

              Object.keys(state.currentRun.weapons).forEach(wKey => {
                if (state.currentRun.weapons[wKey] < 8 && !state.currentRun.evolutions[wKey]) {
                  allSuperpowers.push({ type: "weapon", id: wKey, maxLevel: 8 });
                }
              });

              Object.keys(state.currentRun.passives).forEach(pKey => {
                if (state.currentRun.passives[pKey] < 5) {
                  allSuperpowers.push({ type: "passive", id: pKey, maxLevel: 5 });
                }
              });

              if (Object.keys(state.currentRun.weapons).length < 6) {
                Object.keys(WEAPONS).forEach(wKey => {
                  if (state.currentRun.weapons[wKey] === undefined) {
                    allSuperpowers.push({ type: "new_weapon", id: wKey, maxLevel: 8 });
                  }
                });
              }

              if (Object.keys(state.currentRun.passives).length < 6) {
                Object.keys(PASSIVES).forEach(pKey => {
                  if (state.currentRun.passives[pKey] === undefined) {
                    allSuperpowers.push({ type: "new_passive", id: pKey, maxLevel: 5 });
                  }
                });
              }

              if (allSuperpowers.length > 0) {
                const rolled = allSuperpowers[Math.floor(Math.random() * allSuperpowers.length)];
                let titleLabel = "";
                if (rolled.type === "weapon" || rolled.type === "new_weapon") {
                  state.currentRun.weapons[rolled.id] = rolled.maxLevel;
                  titleLabel = WEAPONS[rolled.id].name;
                } else {
                  state.currentRun.passives[rolled.id] = rolled.maxLevel;
                  titleLabel = PASSIVES[rolled.id].name;
                }

                engine.spawnParticle(engine.player.x, engine.player.y - 30, "text", {
                  text: `Live Cheat: Max ${titleLabel}! ⚡`,
                  color: "#0ea5e9",
                  size: 14,
                  duration: 3500
                });
              }
            }
          } else {
            if (state.currentRun.active && engine.player) {
              engine.spawnParticle(engine.player.x, engine.player.y - 30, "text", {
                text: "Power Giver Deactivated.",
                color: "var(--text-secondary)",
                size: 12,
                duration: 2000
              });
            }
          }
          this.renderCheatBadges();
        } 
        else if (typedBuffer.endsWith("antichaos")) {
          typedBuffer = "";
          state.cheats.antiChaos = !state.cheats.antiChaos;
          audio.playLevelUp();

          if (state.cheats.antiChaos) {
            if (state.currentRun.active) {
              state.currentRun.chaosMeter = Math.min(50, state.currentRun.chaosMeter);
              if (engine.player) {
                engine.spawnParticle(engine.player.x, engine.player.y - 30, "text", {
                  text: "Live Cheat: Anti-Chaos Active! 🛡️",
                  color: "var(--color-success)",
                  size: 14,
                  duration: 3000
                });
              }
            }
          } else {
            if (state.currentRun.active && engine.player) {
              engine.spawnParticle(engine.player.x, engine.player.y - 30, "text", {
                text: "Anti-Chaos Deactivated.",
                color: "var(--text-secondary)",
                size: 12,
                duration: 2000
              });
            }
          }
          this.renderCheatBadges();
        }
      }
    });

    document.getElementById("btn-go-retry").onclick = () => {
      document.getElementById("gameover-overlay").classList.remove("active");
      const durationKey = document.getElementById("select-duration").value;
      const durationConfig = GAME_DURATIONS[durationKey];
      
      this.showScreen("game-screen");
      engine.start(this.selectedCharId, durationConfig);
    };

    document.getElementById("btn-vic-continue").onclick = () => {
      document.getElementById("victory-overlay").classList.remove("active");
      this.showScreen("title-screen");
    };

    // Prevent gameplay input interference from UI overlay clicks and touches
    document.querySelectorAll(".overlay-panel, .hud-layer").forEach(el => {
      ["touchstart", "touchmove", "touchend", "mousedown", "mousemove", "mouseup", "click"].forEach(evtType => {
        el.addEventListener(evtType, (e) => {
          e.stopPropagation();
        }, { passive: true });
      });
    });
  }

  // --- FLOATING MENU CANVAS DECORATIONS ---
  initMenuBg() {
    this.bgCanvas = document.getElementById("menu-bg-canvas");
    this.bgCtx = this.bgCanvas.getContext("2d");

    const resize = () => {
      this.bgCanvas.width = window.innerWidth;
      this.bgCanvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    // Initial books pool
    for (let i = 0; i < 25; i++) {
      this.bgParticles.push({
        x: Math.random() * this.bgCanvas.width,
        y: Math.random() * this.bgCanvas.height,
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20 - 15,
        rot: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 0.02,
        color: ["#ef4444", "#0ea5e9", "#10b981", "#eab308", "#a855f7"][Math.floor(Math.random() * 5)],
        size: 15 + Math.random() * 15
      });
    }
  }

  startMenuBg() {
    if (this.bgAnimationId) return;
    const loop = () => {
      this.bgCtx.clearRect(0, 0, this.bgCanvas.width, this.bgCanvas.height);
      
      this.bgParticles.forEach(p => {
        p.x += p.vx * (16 / 1000);
        p.y += p.vy * (16 / 1000);
        p.rot += p.rotSpd;

        // Wrap boundaries
        if (p.x < -p.size) p.x = this.bgCanvas.width + p.size;
        if (p.x > this.bgCanvas.width + p.size) p.x = -p.size;
        if (p.y < -p.size) p.y = this.bgCanvas.height + p.size;
        if (p.y > this.bgCanvas.height + p.size) p.y = -p.size;

        // Render book particles
        this.bgCtx.save();
        this.bgCtx.translate(p.x, p.y);
        this.bgCtx.rotate(p.rot);
        
        this.bgCtx.fillStyle = p.color;
        this.bgCtx.fillRect(-p.size, -p.size * 0.7, p.size * 2, p.size * 1.4);
        
        this.bgCtx.fillStyle = "#ffffff";
        this.bgCtx.fillRect(p.size - 4, -p.size * 0.6, 4, p.size * 1.2);
        this.bgCtx.restore();
      });

      this.bgAnimationId = requestAnimationFrame(loop);
    };
    loop();
  }

  stopMenuBg() {
    if (this.bgAnimationId) {
      cancelAnimationFrame(this.bgAnimationId);
      this.bgAnimationId = null;
    }
  }

  // --- RENDER CHARACTER ROSTER ---
  renderCharacterRoster() {
    const grid = document.getElementById("char-cards-grid");
    if (!grid) return;

    grid.innerHTML = "";
    Object.keys(CHARACTERS).forEach(id => {
      const c = CHARACTERS[id];
      const startingWeaponName = WEAPONS[c.startingWeapon].name;
      const startingWeaponIcon = WEAPONS[c.startingWeapon].icon;

      const card = document.createElement("div");
      card.className = `char-card glass ${this.selectedCharId === id ? "selected" : ""}`;
      card.onclick = () => {
        // Unselect others
        document.querySelectorAll(".char-card").forEach(node => node.classList.remove("selected"));
        card.classList.add("selected");
        this.selectedCharId = id;
        document.getElementById("btn-char-confirm").removeAttribute("disabled");
      };

      const baseSpeedMult = state.getShopStatMultiplier("speed");
      const baseRadiusMult = state.getShopStatMultiplier("radius");
      const extraPatience = state.getShopStatMultiplier("patience");

      const speedVal = Math.floor(c.baseSpeed * baseSpeedMult);
      const radiusVal = Math.floor(c.baseRadius * baseRadiusMult);
      const patienceVal = c.basePatience + extraPatience;

      card.innerHTML = `
        <div class="char-icon">${startingWeaponIcon}</div>
        <div class="char-name">${c.name.split(",")[0]}</div>
        <div class="char-title">${c.title}</div>
        <div class="char-desc">${c.description}</div>
        
        <div class="char-stat-list">
          <div class="char-stat">
            <span>Starting Tool:</span>
            <span class="char-stat-val">${startingWeaponName}</span>
          </div>
          <div class="char-stat">
            <span>Max Patience (Health):</span>
            <span class="char-stat-val">${patienceVal}</span>
          </div>
          <div class="char-stat">
            <span>Return Radius:</span>
            <span class="char-stat-val">${radiusVal}px</span>
          </div>
          <div class="char-stat">
            <span>Movement Speed:</span>
            <span class="char-stat-val">${speedVal}px/s</span>
          </div>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  // --- RENDER PERMANENT UPGRADES SHOP ---
  renderShop() {
    const grid = document.getElementById("shop-items-grid");
    const coinsDisplay = document.getElementById("shop-coins-val");
    if (!grid || !coinsDisplay) return;

    coinsDisplay.innerText = state.coins;
    this.renderCheatBadges();
    grid.innerHTML = "";

    SHOP_UPGRADES.forEach(u => {
      const currentRank = state.upgrades[u.id] || 0;
      const isMax = currentRank >= u.maxRank;
      const cost = isMax ? 0 : Math.floor(u.baseCost * Math.pow(u.costMultiplier, currentRank));

      const card = document.createElement("div");
      card.className = "shop-card glass";

      // Build Rank Dots
      let dotsHtml = "";
      for (let i = 1; i <= u.maxRank; i++) {
        dotsHtml += `<div class="rank-dot ${i <= currentRank ? "active" : ""}"></div>`;
      }

      card.innerHTML = `
        <div class="shop-item-left">
          <div class="shop-item-icon">${u.icon}</div>
          <div class="shop-item-details">
            <h3>${u.name}</h3>
            <p>${u.description}</p>
          </div>
        </div>
        
        <div class="shop-item-middle">
          <span style="font-size: 0.65rem; text-transform: uppercase; color: var(--text-muted);">Level</span>
          <div class="rank-indicator">${dotsHtml}</div>
        </div>
        
        <div class="shop-item-right">
          <button class="btn-buy" ${isMax || state.coins < cost ? "disabled" : ""} data-id="${u.id}">
            ${isMax ? "MAXED" : `🪙 ${cost}`}
          </button>
        </div>
      `;

      // Buy action
      const buyBtn = card.querySelector(".btn-buy");
      if (buyBtn && !isMax) {
        buyBtn.onclick = () => {
          const success = state.purchaseUpgrade(u.id);
          if (success) {
            audio.playCoin();
            this.renderShop(); // Refresh shop page
          }
        };
      }

      grid.appendChild(card);
    });
  }

  renderCheatBadges() {
    const listContainer = document.getElementById("active-cheats-list");
    const titleContainer = document.getElementById("title-active-cheats");

    if (listContainer) listContainer.innerHTML = "";
    if (titleContainer) titleContainer.innerHTML = "";

    const createBadge = (type) => {
      const badge = document.createElement("div");
      if (type === "powergiver") {
        badge.style.cssText = "background: rgba(14, 165, 233, 0.15); border: 1px solid var(--color-accent); color: #fff; padding: 0.25rem 0.6rem; border-radius: 4px; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 0.35rem; font-weight: 500; transition: background 0.2s;";
        badge.innerHTML = "⚡ Power Giver <span style='color: var(--color-danger); margin-left: 0.25rem; font-weight: 700;'>×</span>";
        badge.onclick = () => {
          state.cheats.powerGiver = false;
          audio.playBookDrop();
          this.renderCheatBadges();
          const fb = document.getElementById("cheat-feedback");
          if (fb) fb.innerText = "Power Giver deactivated.";
        };
        badge.onmouseenter = () => { badge.style.background = "rgba(244, 63, 94, 0.15)"; };
        badge.onmouseleave = () => { badge.style.background = "rgba(14, 165, 233, 0.15)"; };
      } else {
        badge.style.cssText = "background: rgba(16, 185, 129, 0.15); border: 1px solid var(--color-success); color: #fff; padding: 0.25rem 0.6rem; border-radius: 4px; font-size: 0.75rem; cursor: pointer; display: flex; align-items: center; gap: 0.35rem; font-weight: 500; transition: background 0.2s;";
        badge.innerHTML = "🛡️ Anti-Chaos <span style='color: var(--color-danger); margin-left: 0.25rem; font-weight: 700;'>×</span>";
        badge.onclick = () => {
          state.cheats.antiChaos = false;
          audio.playBookDrop();
          this.renderCheatBadges();
          const fb = document.getElementById("cheat-feedback");
          if (fb) fb.innerText = "Anti-Chaos deactivated.";
        };
        badge.onmouseenter = () => { badge.style.background = "rgba(244, 63, 94, 0.15)"; };
        badge.onmouseleave = () => { badge.style.background = "rgba(16, 185, 129, 0.15)"; };
      }
      return badge;
    };

    if (state.cheats.powerGiver) {
      if (listContainer) listContainer.appendChild(createBadge("powergiver"));
      if (titleContainer) titleContainer.appendChild(createBadge("powergiver"));
    }

    if (state.cheats.antiChaos) {
      if (listContainer) listContainer.appendChild(createBadge("antichaos"));
      if (titleContainer) titleContainer.appendChild(createBadge("antichaos"));
    }
  }

  // --- LEVEL UP HANDLER & RANDOMIZER ---
  handleLevelUp() {
    const run = state.currentRun;
    const overlay = document.getElementById("levelup-overlay");
    const choicesContainer = document.getElementById("levelup-choices");

    if (!overlay || !choicesContainer) return;

    choicesContainer.innerHTML = "";

    // Assemble eligible upgrades pool
    const eligibleChoices = [];

    // 1. Weapon upgrades
    Object.keys(WEAPONS).forEach(weaponId => {
      const currentLvl = run.weapons[weaponId];
      const isEvolved = run.evolutions[weaponId];
      if (isEvolved) return; // Evolved weapons can't be further leveled from shop

      if (currentLvl !== undefined && currentLvl < 8) {
        // Upgrade existing
        eligibleChoices.push({
          type: "weapon_upgrade",
          id: weaponId,
          level: currentLvl + 1,
          name: WEAPONS[weaponId].name,
          icon: WEAPONS[weaponId].icon,
          desc: WEAPONS[weaponId].levels[currentLvl].description || `Upgrade weapon to Level ${currentLvl + 1}`
        });
      } else if (currentLvl === undefined && Object.keys(run.weapons).length < 6) {
        // Add new weapon
        eligibleChoices.push({
          type: "weapon_new",
          id: weaponId,
          level: 1,
          name: WEAPONS[weaponId].name,
          icon: WEAPONS[weaponId].icon,
          desc: WEAPONS[weaponId].description
        });
      }
    });

    // 2. Passive upgrades
    Object.keys(PASSIVES).forEach(passiveId => {
      const currentLvl = run.passives[passiveId];
      if (currentLvl !== undefined && currentLvl < 5) {
        // Upgrade existing
        eligibleChoices.push({
          type: "passive_upgrade",
          id: passiveId,
          level: currentLvl + 1,
          name: PASSIVES[passiveId].name,
          icon: PASSIVES[passiveId].icon,
          desc: `Increase efficiency to Level ${currentLvl + 1}`
        });
      } else if (currentLvl === undefined && Object.keys(run.passives).length < 6) {
        // Add new passive
        eligibleChoices.push({
          type: "passive_new",
          id: passiveId,
          level: 1,
          name: PASSIVES[passiveId].name,
          icon: PASSIVES[passiveId].icon,
          desc: PASSIVES[passiveId].description
        });
      }
    });

    // 3. Fallbacks if no upgrades are possible
    if (eligibleChoices.length === 0) {
      eligibleChoices.push({
        type: "heal",
        id: "heal",
        name: "Deep Breathing Exercise",
        icon: "🧘",
        desc: "Take a stress break. Restores 35 Patience."
      });
      eligibleChoices.push({
        type: "coins",
        id: "coins",
        name: "Budget Recovery",
        icon: "🪙",
        desc: "Instantly awards 50 Late-Fee Coins."
      });
    }

    // Shuffle and pick top 3
    const shuffled = eligibleChoices.sort(() => 0.5 - Math.random());
    const selections = shuffled.slice(0, 3);

    selections.forEach(choice => {
      const card = document.createElement("div");
      card.className = "levelup-card glass";

      let typeLabel = "NEW WEAPON";
      if (choice.type === "weapon_upgrade") typeLabel = "WEAPON UPGRADE";
      else if (choice.type === "passive_new") typeLabel = "NEW PASSIVE";
      else if (choice.type === "passive_upgrade") typeLabel = "PASSIVE UPGRADE";
      else if (choice.type === "heal" || choice.type === "coins") typeLabel = "ADMIN CONCESSION";

      card.innerHTML = `
        <div class="levelup-card-icon">${choice.icon}</div>
        <div class="levelup-card-name">${choice.name}</div>
        <div class="levelup-card-type">${typeLabel}</div>
        <div class="levelup-card-desc">${choice.desc}</div>
        ${choice.level ? `<div class="levelup-card-level">Level ${choice.level}</div>` : ""}
      `;

      card.onclick = () => {
        // Apply Upgrade
        this.applyUpgrade(choice);
        
        overlay.classList.remove("active");
        engine.resume();
      };

      choicesContainer.appendChild(card);
    });

    overlay.classList.add("active");
  }

  applyUpgrade(choice) {
    const run = state.currentRun;
    if (choice.type === "weapon_new" || choice.type === "weapon_upgrade") {
      run.weapons[choice.id] = choice.level;
    } 
    else if (choice.type === "passive_new" || choice.type === "passive_upgrade") {
      run.passives[choice.id] = choice.level;
    } 
    else if (choice.type === "heal") {
      engine.player.heal(35);
    } 
    else if (choice.type === "coins") {
      state.addCoins(50);
      run.coinsEarned += 50;
    }
  }

  // --- GAME OVER ENDINGS ---
  handleGameOver() {
    const run = state.currentRun;
    const overlay = document.getElementById("gameover-overlay");
    
    // Fill stats
    document.getElementById("go-char-name").innerText = run.character.name.split(",")[0];
    
    const elapsed = Math.floor(run.timeSurvived);
    const m = Math.floor(elapsed / 60).toString().padStart(2, "0");
    const s = (elapsed % 60).toString().padStart(2, "0");
    document.getElementById("go-time-survived").innerText = `${m}:${s}`;
    
    document.getElementById("go-books-returned").innerText = run.booksReturned;
    document.getElementById("go-perfect").innerText = run.perfectIntercepts;
    document.getElementById("go-level").innerText = run.level;
    document.getElementById("go-coins-earned").innerText = `🪙 ${run.coinsEarned}`;

    if (overlay) overlay.classList.add("active");
  }

  // --- VICTORY SHIFT ENDINGS ---
  handleVictory() {
    const run = state.currentRun;
    const overlay = document.getElementById("victory-overlay");
    
    // Fill stats
    document.getElementById("vic-char-name").innerText = run.character.name.split(",")[0];
    
    const elapsed = Math.floor(run.timeSurvived);
    const m = Math.floor(elapsed / 60).toString().padStart(2, "0");
    const s = (elapsed % 60).toString().padStart(2, "0");
    document.getElementById("vic-time-survived").innerText = `${m}:${s}`;
    
    document.getElementById("vic-books-returned").innerText = run.booksReturned;
    document.getElementById("vic-perfect").innerText = run.perfectIntercepts;
    document.getElementById("vic-level").innerText = run.level;
    document.getElementById("vic-coins-earned").innerText = `🪙 ${run.coinsEarned}`;

    if (overlay) overlay.classList.add("active");
  }
}

// Start app
const app = new ApplicationManager();
app.start();
export default app;
