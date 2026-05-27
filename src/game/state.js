// Library Survivor - Game State Management
import { SHOP_UPGRADES } from "./config.js";

const SAVE_KEY = "library_survivor_save";

class GameState {
  constructor() {
    // Persistent stats across runs
    this.coins = 0;
    this.highScore = 0;
    this.upgrades = {}; // upgradeId -> rank (0 to maxRank)

    // Current run stats
    this.resetRun();

    // Load saved data
    this.load();

    // Cheat codes
    this.cheats = {
      powerGiver: false,
      antiChaos: false
    };
  }

  resetRun() {
    this.currentRun = {
      active: false,
      character: null,
      level: 1,
      xp: 0,
      xpNeeded: 100,
      coinsEarned: 0,
      chaosMeter: 0,
      timeSurvived: 0, // In game-seconds (0 to 1800)
      realTimeElapsed: 0, // In actual wall clock seconds
      durationConfig: null, // set on start
      weapons: {}, // id -> level
      passives: {}, // id -> level
      evolutions: {}, // id -> boolean
      booksReturned: 0,
      perfectIntercepts: 0,
      overdueCoinsCollected: 0,
      chaperonesRepelled: 0,
      isGameOver: false,
      isVictory: false,
      paused: false
    };
  }

  // Formula: XP = 100 * (Level)^1.8
  calculateXpNeeded(level) {
    return Math.floor(100 * Math.pow(level, 1.8));
  }

  addXp(amount) {
    if (this.currentRun.isGameOver || this.currentRun.isVictory) return false;

    // Apply ledger/character boosts
    let multiplier = this.currentRun.character.xpMultiplier;
    
    // Add ledger passive bonus
    const ledgerLvl = this.currentRun.passives["ledger"];
    if (ledgerLvl) {
      const ledgerUpgrades = [0, 0.15, 0.30, 0.45, 0.60, 0.75];
      multiplier += ledgerUpgrades[ledgerLvl] || 0;
    }

    // Add permanent shop upgrade bonus
    const shopRank = this.upgrades["xp"] || 0;
    multiplier += shopRank * 0.08;

    this.currentRun.xp += amount * multiplier;

    let leveledUp = false;
    while (this.currentRun.xp >= this.currentRun.xpNeeded) {
      this.currentRun.xp -= this.currentRun.xpNeeded;
      this.currentRun.level++;
      this.currentRun.xpNeeded = this.calculateXpNeeded(this.currentRun.level);
      leveledUp = true;
    }
    return leveledUp;
  }

  addCoins(amount) {
    this.currentRun.coinsEarned += amount;
    this.coins += amount;
    this.save();
  }

  increaseChaos(amount) {
    if (this.currentRun.isGameOver || this.currentRun.isVictory) return;
    
    // Mabel has thick skin - chaos builds 15% slower
    let reduction = 0;
    if (this.currentRun.character.id === "mabel") {
      reduction += 0.15;
    }

    let nextChaos = this.currentRun.chaosMeter + amount * (1 - reduction);

    // Anti-chaos cheat code: chaos meter capped at 50%
    if (this.cheats.antiChaos) {
      nextChaos = Math.min(50, nextChaos);
    }

    this.currentRun.chaosMeter = Math.min(100, nextChaos);
    if (this.currentRun.chaosMeter >= 100) {
      this.triggerGameOver();
    }
  }

  decreaseChaos(amount) {
    if (this.currentRun.isGameOver || this.currentRun.isVictory) return;
    this.currentRun.chaosMeter = Math.max(0, this.currentRun.chaosMeter - amount);
  }

  triggerGameOver() {
    this.currentRun.isGameOver = true;
    this.currentRun.active = false;
    if (this.currentRun.timeSurvived > this.highScore) {
      this.highScore = Math.floor(this.currentRun.timeSurvived);
    }
    this.save();
  }

  triggerVictory() {
    this.currentRun.isVictory = true;
    this.currentRun.active = false;
    // Award a large victory bonus of coins
    this.addCoins(250);
    if (this.currentRun.timeSurvived > this.highScore) {
      this.highScore = Math.floor(this.currentRun.timeSurvived);
    }
    this.save();
  }

  // Get active stat modifiers from shop upgrades
  getShopStatMultiplier(upgradeId) {
    const rank = this.upgrades[upgradeId] || 0;
    const upgradeObj = SHOP_UPGRADES.find(u => u.id === upgradeId);
    if (!upgradeObj) return 1.0;
    
    if (upgradeId === "patience") {
      return rank * upgradeObj.valuePerRank; // Flat additions
    }
    return 1.0 + (rank * upgradeObj.valuePerRank); // Percentage multipliers
  }

  load() {
    try {
      const data = localStorage.getItem(SAVE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        this.coins = parsed.coins || 0;
        this.highScore = parsed.highScore || 0;
        this.upgrades = parsed.upgrades || {};
      } else {
        this.upgrades = {};
        SHOP_UPGRADES.forEach(u => {
          this.upgrades[u.id] = 0;
        });
      }
    } catch (e) {
      console.error("Failed to load save game state:", e);
    }
  }

  save() {
    try {
      const data = {
        coins: this.coins,
        highScore: this.highScore,
        upgrades: this.upgrades
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error("Failed to save game state:", e);
    }
  }

  purchaseUpgrade(upgradeId) {
    const upgrade = SHOP_UPGRADES.find(u => u.id === upgradeId);
    if (!upgrade) return false;

    const currentRank = this.upgrades[upgradeId] || 0;
    if (currentRank >= upgrade.maxRank) return false;

    const cost = Math.floor(upgrade.baseCost * Math.pow(upgrade.costMultiplier, currentRank));
    if (this.coins >= cost) {
      this.coins -= cost;
      this.upgrades[upgradeId] = currentRank + 1;
      this.save();
      return true;
    }
    return false;
  }
}

export const state = new GameState();
export default state;
