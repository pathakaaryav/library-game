// Library Survivor - Game Configuration & Balancing Data

export const GAME_DURATIONS = {
  SHORT: { label: "Quick Shift (5 mins)", seconds: 300, factor: 6 },     // 30 mins timeline compressed to 5 real mins
  STANDARD: { label: "Standard Shift (10 mins)", seconds: 600, factor: 3 }, // 30 mins timeline compressed to 10 real mins
  HARDCORE: { label: "Full Shift (30 mins)", seconds: 1800, factor: 1 }   // 30 mins timeline is 30 real mins
};

export const CHARACTERS = {
  mabel: {
    id: "mabel",
    name: "Mabel, The Tenured Archivist",
    title: "Tenured Archivist",
    startingWeapon: "encyclopedia",
    baseSpeed: 108, // -10% from standard 120
    basePatience: 100, // health
    baseRadius: 60, // pickup/return radius
    chaosReduction: 0.15, // builds 15% slower
    repelFactor: 1.0,
    xpMultiplier: 1.0,
    cooldownReduction: 0,
    description: "Chaos Meter builds 15% slower from loose floor books, though her base movement speed is reduced by 10%."
  },
  greg: {
    id: "greg",
    name: "Greg, The Media Specialist",
    title: "Media Specialist",
    startingWeapon: "laser",
    baseSpeed: 120,
    basePatience: 100,
    baseRadius: 72, // +20% from standard 60
    chaosReduction: 0,
    repelFactor: 1.0,
    xpMultiplier: 1.0,
    cooldownReduction: 0.10, // -10% cooldown
    description: "All weapon cooldowns are permanently reduced by 10%. Starts with +20% base Pickup/Return Radius."
  },
  timmy: {
    id: "timmy",
    name: "Timmy, The Unpaid Volunteer",
    title: "Unpaid Volunteer",
    startingWeapon: "cart",
    baseSpeed: 125, // slightly speedier kid
    basePatience: 85, // -15% health
    baseRadius: 60,
    chaosReduction: 0,
    repelFactor: 1.0,
    xpMultiplier: 1.25, // +25% XP
    cooldownReduction: 0,
    description: "Earns 25% more XP per book returned, but starts with 15% lower Base Patience (Max Health)."
  },
  ramona: {
    id: "ramona",
    name: "Dr. Ramona, Head of Research",
    title: "Head of Research",
    startingWeapon: "shhh",
    baseSpeed: 120,
    basePatience: 100,
    baseRadius: 60,
    chaosReduction: 0,
    repelFactor: 1.40, // +40% repel range
    xpMultiplier: 1.0,
    cooldownReduction: 0,
    description: "Increases the 'Repel Factor' distance by 40%, sending children running away much sooner and much faster."
  }
};

export const WEAPONS = {
  shhh: {
    id: "shhh",
    name: "Aggressive \"SHHH!\"",
    description: "Emits a directional, cone-shaped sonic shockwave that stuns kids and forces them to retreat.",
    icon: "🗣️",
    levels: [
      { level: 1, cooldown: 1800, range: 120, angle: 45, pushback: 100, stunTime: 800 },
      { level: 2, cooldown: 1650, range: 140, angle: 50, pushback: 120, stunTime: 1000 },
      { level: 3, cooldown: 1500, range: 160, angle: 55, pushback: 140, stunTime: 1200 },
      { level: 4, cooldown: 1400, range: 180, angle: 60, pushback: 160, stunTime: 1400 },
      { level: 5, cooldown: 1300, range: 200, angle: 65, pushback: 180, stunTime: 1600 },
      { level: 6, cooldown: 1200, range: 220, angle: 70, pushback: 200, stunTime: 1800 },
      { level: 7, cooldown: 1100, range: 240, angle: 75, pushback: 220, stunTime: 2000 },
      { level: 8, cooldown: 1000, range: 260, angle: 80, pushback: 250, stunTime: 2200 }
    ]
  },
  cart: {
    id: "cart",
    name: "Rolling Book Cart",
    description: "Automatically paths across the screen, collecting floor books and knocking kids out of the way.",
    icon: "🛒",
    levels: [
      { level: 1, cooldown: 4500, speed: 180, size: 30, duration: 3000, count: 1 },
      { level: 2, cooldown: 4200, speed: 200, size: 33, duration: 3200, count: 1 },
      { level: 3, cooldown: 4000, speed: 220, size: 36, duration: 3400, count: 1 },
      { level: 4, cooldown: 3800, speed: 240, size: 39, duration: 3600, count: 2 },
      { level: 5, cooldown: 3600, speed: 260, size: 42, duration: 3800, count: 2 },
      { level: 6, cooldown: 3400, speed: 280, size: 45, duration: 4000, count: 2 },
      { level: 7, cooldown: 3200, speed: 300, size: 48, duration: 4200, count: 3 },
      { level: 8, cooldown: 3000, speed: 320, size: 50, duration: 4500, count: 3 }
    ]
  },
  encyclopedia: {
    id: "encyclopedia",
    name: "Heavy Encyclopedias",
    description: "High-mass volumes that orbit the Librarian, knocking back kids trying to get too close.",
    icon: "📚",
    levels: [
      { level: 1, speed: 2.0, count: 1, size: 16, radius: 55 },
      { level: 2, speed: 2.2, count: 2, size: 17, radius: 60 },
      { level: 3, speed: 2.4, count: 2, size: 18, radius: 65 },
      { level: 4, speed: 2.6, count: 3, size: 19, radius: 70 },
      { level: 5, speed: 2.8, count: 3, size: 20, radius: 75 },
      { level: 6, speed: 3.0, count: 4, size: 21, radius: 80 },
      { level: 7, speed: 3.2, count: 4, size: 22, radius: 85 },
      { level: 8, speed: 3.5, count: 5, size: 24, radius: 90 }
    ]
  },
  laser: {
    id: "laser",
    name: "Barcode Laser",
    description: "A target-seeking beam that tags the fastest kid, forcing them to drop their book and path backward.",
    icon: "🔦",
    levels: [
      { level: 1, cooldown: 2500, range: 250, damage: 30, count: 1 },
      { level: 2, cooldown: 2300, range: 275, damage: 35, count: 1 },
      { level: 3, cooldown: 2100, range: 300, damage: 40, count: 2 },
      { level: 4, cooldown: 1900, range: 325, damage: 45, count: 2 },
      { level: 5, cooldown: 1700, range: 350, damage: 50, count: 3 },
      { level: 6, cooldown: 1550, range: 375, damage: 55, count: 3 },
      { level: 7, cooldown: 1400, range: 400, damage: 60, count: 4 },
      { level: 8, cooldown: 1200, range: 450, damage: 70, count: 4 }
    ]
  }
};

export const PASSIVES = {
  cardigan: {
    id: "cardigan",
    name: "Cardigan Sweater",
    description: "Increases your book pickup/return radius.",
    icon: "🧥",
    levels: [
      { level: 1, bonusRadius: 0.15 },
      { level: 2, bonusRadius: 0.30 },
      { level: 3, bonusRadius: 0.45 },
      { level: 4, bonusRadius: 0.60 },
      { level: 5, bonusRadius: 0.75 }
    ]
  },
  orthotics: {
    id: "orthotics",
    name: "Comfortable Orthotics",
    description: "Increases your base movement speed, allowing you to chase book-thieves.",
    icon: "👟",
    levels: [
      { level: 1, bonusSpeed: 0.10 },
      { level: 2, bonusSpeed: 0.18 },
      { level: 3, bonusSpeed: 0.25 },
      { level: 4, bonusSpeed: 0.32 },
      { level: 5, bonusSpeed: 0.40 }
    ]
  },
  coffee: {
    id: "coffee",
    name: "Hot Coffee",
    description: "Decreases activation cooldown of all active weapons.",
    icon: "☕",
    levels: [
      { level: 1, cooldownReduction: 0.08 },
      { level: 2, cooldownReduction: 0.15 },
      { level: 3, cooldownReduction: 0.22 },
      { level: 4, cooldownReduction: 0.28 },
      { level: 5, cooldownReduction: 0.35 }
    ]
  },
  ledger: {
    id: "ledger",
    name: "Late Fee Ledger",
    description: "Amplifies experience points (XP) gained from all returned books.",
    icon: "📒",
    levels: [
      { level: 1, bonusXP: 0.15 },
      { level: 2, bonusXP: 0.30 },
      { level: 3, bonusXP: 0.45 },
      { level: 4, bonusXP: 0.60 },
      { level: 5, bonusXP: 0.75 }
    ]
  }
};

export const EVOLUTIONS = {
  sonicScreamer: {
    name: "The Sonic Screamer",
    weapon: "shhh",
    passive: "coffee",
    description: "Creates a permanent, pulsing 360-degree acoustic barrier pushing children back and freezing them for 2s.",
    icon: "🔊"
  },
  bookmobile: {
    name: "The Bookmobile",
    weapon: "cart",
    passive: "orthotics",
    description: "A motorized library cart that seeks out the largest book piles, clearing kids and vacuuming books.",
    icon: "🚌"
  },
  codexGigas: {
    name: "The Codex Gigas",
    weapon: "encyclopedia",
    passive: "ledger",
    description: "Ancient massive books orbit at high speed, marking kids as 'OVERDUE' and spawning coins.",
    icon: "🕮"
  },
  fiberOpticNet: {
    name: "The Fiber-Optic Net",
    weapon: "laser",
    passive: "cardigan",
    description: "Laser transforms into a sweeping grid that checks in books instantly without proximity.",
    icon: "🕸️"
  }
};

export const SHOP_UPGRADES = [
  {
    id: "speed",
    name: "Ergonomic Footwear",
    description: "Increases movement speed (+5% per rank).",
    icon: "👟",
    maxRank: 5,
    baseCost: 150,
    costMultiplier: 1.5,
    valuePerRank: 0.05
  },
  {
    id: "radius",
    name: "Magnetic Badge",
    description: "Increases book pickup and check-in radius (+10% per rank).",
    icon: "🧲",
    maxRank: 5,
    baseCost: 100,
    costMultiplier: 1.6,
    valuePerRank: 0.10
  },
  {
    id: "cooldown",
    name: "Office Espresso Machine",
    description: "Reduces all weapon cooldowns (+4% speed per rank).",
    icon: "☕",
    maxRank: 5,
    baseCost: 200,
    costMultiplier: 1.7,
    valuePerRank: 0.04
  },
  {
    id: "xp",
    name: "Publicity Drive",
    description: "Increases XP gained from checking in books (+8% per rank).",
    icon: "✨",
    maxRank: 5,
    baseCost: 150,
    costMultiplier: 1.5,
    valuePerRank: 0.08
  },
  {
    id: "patience",
    name: "Stress Relief Balls",
    description: "Increases maximum librarian patience / health (+10 per rank).",
    icon: "🟣",
    maxRank: 5,
    baseCost: 100,
    costMultiplier: 1.5,
    valuePerRank: 10
  }
];

export const TIMELINE = [
  { start: 0, end: 300, name: "Opening Time (The Toddler Influx)", spawnRates: { toddler: 2.5 }, description: "Slow toddlers wander in. Occasionally tipping bookshelves." },
  { start: 300, end: 900, name: "After-School Rush", spawnRates: { toddler: 1.5, elementary: 1.2 }, description: "Elementary kids arrive. They grab books off shelves and sprint!" },
  { start: 900, end: 1500, name: "High School Study Group", spawnRates: { elementary: 1.5, teen: 1.0 }, description: "High schoolers swarm the deep reference archive leaving heavy books." },
  { start: 1500, end: 1740, name: "Field Trip Disaster", spawnRates: { elementary: 2.0, teen: 1.2, chaperone: 0.1 }, description: "Elite Chaperones block movement. Mass chaos rises." },
  { start: 1740, end: 1800, name: "Closing Time (The Final Boss)", spawnRates: { toddler: 0.5, elementary: 0.5, chaperone: 0.05, boss: 0.01 }, description: "The Entitled Parent arrives! Keep books clean before the shift ends." }
];

export const MAP_SIZE = {
  width: 1600,
  height: 1200
};
