// ASHFALL ISLE — The Cursed Village. Game logic: player + Naila controllers,
// quests, gathering/crafting/building, creature AI, day/night haunting, HUD,
// dialogue, procedural audio and localStorage saves. Built with the router's
// game-loop route + rpg (damage/XP) + survival-crafting (atomic crafting).
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import {
  buildWorld, heightAt, palette, clamp, lerp,
  VILLAGE, WRECK, SPAWN, NAILA_SPOT, SHRINE,
} from "./world.js";
import { makeHumanoid, makeWeapon, makeBoar, makeShade, makeCrab, makeHealthBar } from "./characters.js";

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
function angleLerp(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * clamp(t, 0, 1);
}
const ITEM_ICON = { wood: "🪵", stone: "🪨", cloth: "🧶", food: "🍖", herbs: "🌿", scrap: "🔩", bandage: "🩹" };
const SAVE_KEY = "ashfall-isle-save-v1";
const DAY_LENGTH = 300; // seconds per full day

export function startGame(scene, camera, canvas, opts = {}) {
  const W = buildWorld(scene, opts);
  const P = palette(scene);
  const torchLight = scene.getLightByName("torchLight");
  const shrineLight = scene.getLightByName("shrineLight");

  // ---------- characters ----------
  const playerParts = makeHumanoid(scene, { skin: "#c9976f", torso: "#7a5a36", legs: "#4f4234", hair: "#2e1f12", scale: 0.98 });
  playerParts.root.position.set(SPAWN.x, heightAt(SPAWN.x, SPAWN.z), SPAWN.z);
  playerParts.root.rotation.y = 0.55;
  const nailaParts = makeHumanoid(scene, { skin: "#d9a87e", torso: "#2e6b66", legs: "#7a4a5a", hair: "#17130f", longHair: true, scale: 0.94 });
  nailaParts.root.position.set(NAILA_SPOT.x - 1.6, heightAt(NAILA_SPOT.x - 1.6, NAILA_SPOT.z + 2.1) + 0.12, NAILA_SPOT.z + 2.1);
  nailaParts.root.rotation.y = -0.8;

  // quest marker over Naila
  const marker = new TransformNode("nailaMarker", scene);
  const markerMat = new StandardMaterial("markerMat", scene);
  markerMat.diffuseColor = Color3.FromHexString("#ffd166");
  markerMat.emissiveColor = Color3.FromHexString("#aa7a10");
  markerMat.disableLighting = true;
  const mBall = MeshBuilder.CreateSphere("markerBall", { diameter: 0.34, segments: 10 }, scene);
  mBall.parent = marker; mBall.material = markerMat; mBall.isPickable = false;
  const mCone = MeshBuilder.CreateCylinder("markerCone", { diameterTop: 0.34, diameterBottom: 0.02, height: 0.55, tessellation: 8 }, scene);
  mCone.parent = marker; mCone.position.y = -0.45; mCone.rotation.x = Math.PI; mCone.material = markerMat; mCone.isPickable = false;
  marker.position.set(nailaParts.root.position.x, nailaParts.root.position.y + 3.9, nailaParts.root.position.z);

  // ---------- state ----------
  function freshState() {
    return {
      hp: 90, xp: 0, level: 1,
      inv: { wood: 0, stone: 0, cloth: 0, food: 0, herbs: 0, scrap: 0, bandage: 0 },
      weapon: "club", hasSpear: false, craftedBandage: false,
      salvage: 0, quest: 0, kills: 0, day: 1, hour: 8,
      recruited: false, nailaFound: false, bellRepaired: false,
      hauntedSeen: false, nightsSurvived: 0,
      enteredVillageAlone: false, arrivalDone: false,
    };
  }
  let G = freshState();
  let started = false, dead = false, loadedSave = false;
  let animTime = 0, prevHour = G.hour, env = null;
  let nightActive = false, hauntedNightActive = false, playerInVillageAtNight = false;
  let bellRingT = 0, whisperTimer = 22, gardenTimer = 0, saveTimer = 0, hudTimer = 0, mapTimer = 0;
  let spawnBoarT = 8, spawnCrabT = 12, spawnShadeT = 5, birdTimer = 6;
  let rainAmt = 0, squallT = 40, squallDur = 0, cullT = 0;
  const structures = []; // roots
  const creatures = [];

  const maxHp = () => 90 + (G.level - 1) * 14;
  const xpNext = () => Math.round(70 * Math.pow(G.level, 1.55));
  const weaponBonus = () => (G.weapon === "emberblade" ? 15 : G.weapon === "spear" ? 7 : 2);
  const attackPower = () => 8 + (G.level - 1) * 2 + weaponBonus();
  const playerDefense = () => (G.level - 1) * 3 + (G.weapon === "emberblade" ? 5 : 0);

  // damage: ratio family (rpg skill) — defense can never grant immunity
  function calcDamage(raw, def, critChance = 0.05) {
    const crit = Math.random() < critChance;
    const variance = 0.9 + Math.random() * 0.2;
    const amt = Math.max(1, Math.round((raw * variance * (crit ? 1.7 : 1) * 100) / (100 + Math.max(0, def))));
    return { amt, crit };
  }

  // ---------- DOM refs ----------
  const el = {};
  for (const id of ["hud", "hpFill", "hpText", "stamFill", "stamText", "xpFill", "lvlText", "invChips", "eatBtn", "foodCount",
    "bandageBtn", "bandageCount", "craftBtn", "questTitle", "questText", "questProgress", "timeText", "soulsText", "settleText",
    "prompt", "log", "dialogue", "dlgSpeaker", "dlgText", "dlgNext", "craftPanel", "recipeList", "closeCraft", "helpPanel",
    "closeHelp", "titleScreen", "startBtn", "newGameBtn", "saveNote", "deathScreen", "deathText", "respawnBtn", "vignette", "hitmarker",
    "minimap", "saveBtn", "helpBtn", "muteBtn", "btnAttack", "btnInteract", "btnJump", "joystick", "joyKnob"]) el[id] = $(id);
  const ctx2d = el.minimap.getContext("2d");

  function addLog(msg, kind = "") {
    const d = document.createElement("div");
    d.className = "toast " + kind;
    d.textContent = msg;
    el.log.appendChild(d);
    while (el.log.children.length > 6) el.log.removeChild(el.log.firstChild);
    setTimeout(() => { d.style.opacity = "0"; }, 5200);
    setTimeout(() => { d.remove(); }, 5900);
  }
  function toastPickup(text) { addLog(text, "good"); }

  // ---------- audio (procedural WebAudio, no assets) ----------
  let AC = null, masterGain = null, muted = false;
  function initAudio() {
    if (AC) { AC.resume && AC.resume(); return; }
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = AC.createGain();
      masterGain.gain.value = muted ? 0 : 0.38;
      masterGain.connect(AC.destination);
      const len = AC.sampleRate * 2;
      const buffer = AC.createBuffer(1, len, AC.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = AC.createBufferSource();
      src.buffer = buffer; src.loop = true;
      const filt = AC.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 420;
      const g = AC.createGain(); g.gain.value = 0.035;
      src.connect(filt); filt.connect(g); g.connect(masterGain);
      src.start();
      const lfo = AC.createOscillator(); lfo.frequency.value = 0.13;
      const lfoG = AC.createGain(); lfoG.gain.value = 0.018;
      lfo.connect(lfoG); lfoG.connect(g.gain); lfo.start();
    } catch (e) { /* audio unavailable */ }
  }
  function tone(freq, dur = 0.15, type = "sine", vol = 0.18, slideTo = null, delay = 0) {
    if (!AC || muted) return;
    try {
      const t0 = AC.currentTime + delay;
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(masterGain);
      o.start(t0); o.stop(t0 + dur + 0.03);
    } catch (e) { /* ignore */ }
  }
  function noiseBurst(dur = 0.12, vol = 0.2, freq = 1400) {
    if (!AC || muted) return;
    try {
      const t0 = AC.currentTime;
      const len = Math.floor(AC.sampleRate * dur);
      const buffer = AC.createBuffer(1, len, AC.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = AC.createBufferSource(); src.buffer = buffer;
      const f = AC.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8;
      const g = AC.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(masterGain);
      src.start(t0);
    } catch (e) { /* ignore */ }
  }
  const sfx = {
    pickup() { tone(880, 0.12, "sine", 0.14); tone(1318, 0.18, "sine", 0.12, null, 0.07); },
    craft() { noiseBurst(0.1, 0.22, 900); tone(180, 0.12, "triangle", 0.18, 120, 0.02); },
    swing() { noiseBurst(0.14, 0.1, 2400); },
    hit() { noiseBurst(0.1, 0.24, 700); tone(160, 0.1, "square", 0.1, 90); },
    hurt() { tone(140, 0.22, "sawtooth", 0.14, 80); },
    die() { tone(300, 0.4, "triangle", 0.16, 60); noiseBurst(0.3, 0.12, 400); },
    quest() { tone(659, 0.16, "sine", 0.16); tone(784, 0.16, "sine", 0.16, null, 0.1); tone(988, 0.3, "sine", 0.16, null, 0.2); },
    levelup() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.16, null, i * 0.09)); },
    eat() { noiseBurst(0.16, 0.14, 500); tone(300, 0.12, "sine", 0.1, 200, 0.05); },
    bell(big = true) {
      const base = big ? 392 : 330;
      for (const [mult, vol] of [[1, 0.32], [1.5, 0.14], [2.0, 0.1], [2.74, 0.05]]) {
        if (!AC || muted) return;
        try {
          const t0 = AC.currentTime;
          const o = AC.createOscillator(), g = AC.createGain();
          o.type = "sine"; o.frequency.value = base * mult;
          g.gain.setValueAtTime(vol, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + (big ? 2.8 : 1.8));
          o.connect(g); g.connect(masterGain);
          o.start(t0); o.stop(t0 + 3);
        } catch (e) { /* ignore */ }
      }
    },
    whisper() { tone(1150, 0.9, "sine", 0.03, 520); tone(1500, 0.7, "sine", 0.02, 700, 0.25); },
    growl() { tone(85, 0.35, "sawtooth", 0.1, 55); },
    bird() { tone(2400 + Math.random() * 800, 0.09, "sine", 0.035, 3200); },
  };

  // ---------- inventory helpers ----------
  const invAdd = (k, n) => { G.inv[k] = Math.max(0, (G.inv[k] || 0) + n); };
  const canAfford = (cost) => Object.entries(cost).every(([k, n]) => (G.inv[k] || 0) >= n);
  function pay(cost) { for (const [k, n] of Object.entries(cost)) invAdd(k, -n); }
  function costText(cost) {
    return Object.entries(cost).map(([k, n]) => {
      const have = G.inv[k] || 0;
      return `<span class="${have >= n ? "have" : "lack"}">${ITEM_ICON[k] || ""} ${have}/${n}</span>`;
    }).join(" ");
  }

  // ---------- XP / levels ----------
  function gainXp(amount, silent = false) {
    G.xp += amount;
    let leveled = false;
    while (G.xp >= xpNext()) {
      G.xp -= xpNext();
      G.level++;
      leveled = true;
      G.hp = Math.min(maxHp(), G.hp + 25);
    }
    if (leveled) {
      addLog(`⭐ Level ${G.level}! Max health rises.`, "good");
      sfx.levelup();
    } else if (!silent && amount >= 15) {
      addLog(`+${amount} XP`, "");
    }
  }

  // ---------- weapons ----------
  let weaponMesh = null;
  function replaceWeapon(kind) {
    if (weaponMesh) { weaponMesh.setEnabled(false); weaponMesh.parent = null; }
    weaponMesh = makeWeapon(scene, kind);
    weaponMesh.parent = playerParts.weaponMount;
    playerParts.weaponMount.rotation.x = kind === "spear" ? 1.15 : 0.55;
  }
  replaceWeapon("club");

  // ---------- player state ----------
  const player = {
    pos: playerParts.root.position, velY: 0, jumpY: 0, grounded: true,
    facing: 0.55, walkPhase: 0, attackCd: 0, swingT: -1, iframes: 0,
    stamina: 100, stamDelay: 0, knockX: 0, knockZ: 0, staminaUsed: false,
  };
  const naila = {
    parts: nailaParts, pos: nailaParts.root.position,
    hp: 85, maxHp: 85, status: "waiting", // waiting | found | follow | downed
    facing: -0.8, walkPhase: 0, attackCd: 0, swingT: -1, downedT: 0, workT: 0,
  };
  let nailaStaff = null;

  // ---------- collision helpers ----------
  function collide(pos, radius) {
    for (const c of W.colliders) {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const d = Math.hypot(dx, dz), min = c.r + radius;
      if (d > 0.001 && d < min) {
        pos.x = c.x + (dx / d) * min;
        pos.z = c.z + (dz / d) * min;
      }
    }
  }
  function blockedWater(x, z) { return heightAt(x, z) < -0.45; }

  // ---------- dialogue ----------
  let dialogue = null; // {lines, i, onDone}
  function showDialogue(lines, onDone = null) {
    dialogue = { lines, i: 0, onDone };
    el.dialogue.classList.remove("hidden");
    renderDialogueLine();
  }
  function renderDialogueLine() {
    if (!dialogue) return;
    const line = dialogue.lines[dialogue.i];
    el.dlgSpeaker.textContent = line.who;
    el.dlgSpeaker.style.color = line.who === "Naila" ? "#7fe3d4" : line.who === "???" ? "#b49ae0" : "#ffd166";
    el.dlgText.textContent = line.text;
    el.dlgNext.style.visibility = dialogue.i >= dialogue.lines.length - 1 ? "hidden" : "visible";
  }
  function advanceDialogue() {
    if (!dialogue) return;
    dialogue.i++;
    if (dialogue.i >= dialogue.lines.length) {
      el.dialogue.classList.add("hidden");
      const done = dialogue.onDone;
      dialogue = null;
      if (done) done();
    } else renderDialogueLine();
  }
  el.dlgNext.addEventListener("click", (e) => { e.stopPropagation(); advanceDialogue(); });
  el.dialogue.addEventListener("click", () => advanceDialogue());

  // ---------- quests ----------
  const QUESTS = [
    { title: "Awaken on Ashfall", text: () => "Salvage your shipwreck", prog: () => `Salvage piles searched: ${G.salvage} / 6 — crates & barrels by the wreck` },
    { title: "Prepare to Survive", text: () => "Craft a Spear and a Bandage", prog: () => `${G.hasSpear ? "✔" : "○"} Spear   ${G.craftedBandage ? "✔" : "○"} Bandage — press C. Chop trees, mine rocks, pick herbs.` },
    { title: "Voices on the Wind", text: () => "Search the island for other survivors", prog: () => "Check the old watchtower in the east forest" },
    { title: "A Survivor!", text: () => "Aid Naila", prog: () => (G.inv.bandage > 0 && G.inv.food > 0) ? "You have what she needs — press E" : `Naila needs: 🩹 bandage x1 (${G.inv.bandage}), 🍖 food x1 (${G.inv.food})` },
    { title: "The Abandoned Village", text: () => "Lead Naila to the village in the west", prog: () => "Stone houses around a plaza, beneath the shrine hill" },
    { title: "Make It a Home", text: () => "Build a campfire (C)", prog: () => "A fire will warm, heal… and keep some of the night at bay" },
    { title: "Make It a Home", text: () => "Build a Shelter in the village", prog: () => "Somewhere safe to sleep, walls between you and the fog" },
    { title: "Something in the Fog", text: () => "Survive the haunted night in the village", prog: () => "Keep the fires lit. Fight the hollow shades until dawn." },
    { title: "The Dawn Bell", text: () => "Repair the shrine bell", prog: () => `Bring 🔩 scrap x3 (${G.inv.scrap}) and 🪨 stone x2 (${G.inv.stone}) to the shrine` },
    { title: "Raise Your Settlement", text: () => "Grow the village", prog: () => `Settlement score ${settlementScore()} / 6 — shelters, watchfires, gardens, storage` },
    { title: "Ashfall Village", text: () => "Defend your home each night", prog: () => () => null, progFix: null },
  ];
  QUESTS[10].text = () => "Defend Ashfall Village — free play";
  QUESTS[10].prog = () => `Nights survived: ${G.nightsSurvived} · Creatures defeated: ${G.kills} · Souls: ${1 + (G.recruited ? 1 : 0)}`;
  function villageStructures() {
    return structures.filter((r) => {
      const m = r.metadata;
      return m && Math.hypot(m.x - VILLAGE.x, m.z - VILLAGE.z) < 30;
    });
  }
  function settlementScore() {
    let s = G.bellRepaired ? 2 : 0;
    for (const r of villageStructures()) {
      const t = r.metadata.type;
      s += t === "shelter" ? 2 : t === "campfire" ? 1 : t === "watchfire" ? 2 : t === "garden" ? 2 : t === "storage" ? 1 : 0;
    }
    return s;
  }
  function settlementTier() {
    const s = settlementScore();
    if (!G.recruited) return "Shipwreck Camp";
    if (s < 2) return "Two Souls";
    if (s < 5) return "Haven";
    if (s < 8) return "Reborn Village";
    return "Ashfall Village";
  }
  function completeQuest(xp) {
    addLog(`✔ Quest complete (+${xp} XP)`, "good");
    sfx.quest();
    gainXp(xp, true);
  }
  function updateQuests() {
    let guard = 0;
    while (guard++ < 8) {
      if (G.quest === 0 && G.salvage >= 6) { completeQuest(30); G.quest = 1; }
      else if (G.quest === 1 && G.hasSpear && G.craftedBandage) { completeQuest(40); G.quest = 2; }
      else if (G.quest === 2 && G.nailaFound) { G.quest = 3; }
      else if (G.quest === 3 && G.recruited) { completeQuest(60); G.quest = 4; }
      else if (G.quest === 4 && G.recruited && Math.hypot(player.pos.x - VILLAGE.x, player.pos.z - VILLAGE.z) < 24) {
        completeQuest(50); G.quest = 5;
        if (!G.arrivalDone) {
          G.arrivalDone = true;
          showDialogue([
            { who: "Naila", text: "Stone houses… a well… a shrine. People lived here. But where did they all go?" },
            { who: "You", text: "Long ago, by the look of it. The roofs are falling in." },
            { who: "Naila", text: "Then it's ours now. Help me make it a home — we'll build a fire first." },
          ]);
        }
      }
      else if (G.quest === 5 && villageStructures().some((r) => r.metadata.type === "campfire")) { completeQuest(40); G.quest = 6; }
      else if (G.quest === 6 && villageStructures().some((r) => r.metadata.type === "shelter")) { completeQuest(70); G.quest = 7; saveGame(false); }
      else if (G.quest === 8 && G.bellRepaired) { completeQuest(80); G.quest = 9; }
      else if (G.quest === 9 && settlementScore() >= 6) { completeQuest(100); G.quest = 10; addLog("🏘 Ashfall Village is yours — grow it as you wish.", "good"); saveGame(false); }
      else break;
    }
  }

  // ---------- resource nodes ----------
  function setNodeVisual(node, harvested) {
    const p = node.parts;
    if (node.kind === "tree") {
      for (const c of p.canopy) c.isVisible = !harvested;
      if (harvested) { p.trunk.scaling.y = 0.22; p.trunk.position.y = (p.trunkH * 0.22) / 2; }
      else { p.trunk.scaling.y = 1; p.trunk.position.y = p.trunkH / 2; }
    } else if (node.kind === "rock") {
      const f = harvested ? 0.45 : 1 / 0.45;
      p.main.scaling.x *= f; p.main.scaling.y *= f; p.main.scaling.z *= f;
    } else if (node.kind === "bush") {
      for (const b of p.berries) b.setEnabled(!harvested);
    } else if (node.kind === "herb") {
      for (const f of p.flowers) f.setEnabled(!harvested);
    } else if (node.kind === "salvage") {
      node.root.setEnabled(!harvested);
    }
  }
  function harvestNode(node) {
    node.available = false;
    const gains = [];
    const give = (k, n) => { if (n > 0) { invAdd(k, n); gains.push(`+${n} ${ITEM_ICON[k]}${k}`); } };
    if (node.kind === "tree") {
      give("wood", 2 + Math.floor(Math.random() * 2));
      node.respawnIn = 45; gainXp(4, true);
    } else if (node.kind === "rock") {
      give("stone", 2 + Math.floor(Math.random() * 2));
      if (Math.random() < 0.35) give("scrap", 1);
      node.respawnIn = 60; gainXp(4, true);
    } else if (node.kind === "bush") {
      if (Math.random() < 0.75) give("food", 1);
      if (Math.random() < 0.6) give("herbs", 1);
      if (gains.length === 0) give("food", 1);
      node.respawnIn = 35; gainXp(3, true);
    } else if (node.kind === "herb") {
      give("herbs", 2);
      if (Math.random() < 0.4) give("food", 1);
      node.respawnIn = 40; gainXp(4, true);
    } else if (node.kind === "salvage") {
      give("wood", 2); give("cloth", 2); give("food", 1 + Math.floor(Math.random() * 2));
      if (Math.random() < 0.7) give("scrap", 1);
      if (Math.random() < 0.5) give("herbs", 1);
      node.respawnIn = Infinity;
      G.salvage++;
      gainXp(8, true);
      sfx.pickup();
      toastPickup(`Salvage: ${gains.join(" ")}`);
      updateQuests();
      updateHUD(true);
      return;
    }
    setNodeVisual(node, true);
    sfx.pickup();
    toastPickup(gains.join(" "));
    updateHUD(true);
  }
  function updateNodes(dt) {
    for (const node of W.nodes) {
      if (node.available || !isFinite(node.respawnIn)) continue;
      node.respawnIn -= dt;
      if (node.respawnIn <= 0) {
        node.available = true;
        setNodeVisual(node, false);
      }
    }
  }
  const NODE_VERB = { tree: "Chop tree", rock: "Mine rock", bush: "Pick berries", herb: "Gather herbs", salvage: "Search salvage" };

  // ---------- crafting ----------
  const RECIPES = [
    { id: "spear", icon: "🔱", name: "Spear", desc: "A proper weapon. Much stronger than a driftwood club.", cost: { wood: 3, stone: 1, cloth: 1 }, kind: "weapon",
      available: () => true, owned: () => G.hasSpear },
    { id: "bandage", icon: "🩹", name: "Bandage", desc: "Restores health (Q). Someone wounded might need one too…", cost: { cloth: 2, herbs: 1 }, kind: "item",
      available: () => true, owned: () => false },
    { id: "meal", icon: "🍲", name: "Foraged Meal", desc: "Turn herbs into a filling meal.", cost: { herbs: 2 }, kind: "item",
      available: () => true, owned: () => false },
    { id: "campfire", icon: "🔥", name: "Campfire", desc: "Warmth, healing, and a place to rest until dawn.", cost: { wood: 3, stone: 2 }, kind: "structure", structure: "campfire",
      available: () => true, owned: () => false },
    { id: "shelter", icon: "⛺", name: "Shelter", desc: "A real home. Build it inside the village to claim it.", cost: { wood: 5, cloth: 3, stone: 1 }, kind: "structure", structure: "shelter",
      available: () => G.recruited, owned: () => false, locked: "Find Naila first" },
    { id: "watchfire", icon: "🗼", name: "Watchfire", desc: "A tall fire. Night shades fear its light — they avoid it.", cost: { wood: 2, stone: 3, cloth: 1, scrap: 1 }, kind: "structure", structure: "watchfire",
      available: () => G.recruited, owned: () => false, locked: "Find Naila first" },
    { id: "garden", icon: "🌱", name: "Garden", desc: "Slowly yields food for the settlement.", cost: { wood: 4, herbs: 3, stone: 1 }, kind: "structure", structure: "garden",
      available: () => G.recruited, owned: () => false, locked: "Find Naila first" },
    { id: "storage", icon: "📦", name: "Store Hut", desc: "Crates and barrels for your growing village.", cost: { wood: 6, stone: 2, cloth: 2 }, kind: "structure", structure: "storage",
      available: () => G.recruited, owned: () => false, locked: "Find Naila first" },
    { id: "emberblade", icon: "🗡", name: "Ember Blade", desc: "A shrine-forged blade that burns with captured dawn-light.", cost: { scrap: 4, stone: 2, herbs: 1 }, kind: "weapon",
      available: () => G.bellRepaired, owned: () => G.weapon === "emberblade", locked: "Repair the Dawn Bell first" },
  ];
  let craftOpen = false;
  function placementSpot() {
    const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
    const x = player.pos.x + fx * 2.8, z = player.pos.z + fz * 2.8;
    return { x, z, h: heightAt(x, z) };
  }
  function craftRecipe(r) {
    if (!r.available()) { addLog(r.locked ? `🔒 ${r.locked}` : "Not yet available."); return; }
    if (r.owned()) { addLog("Already owned."); return; }
    if (!canAfford(r.cost)) { addLog("Not enough materials.", "bad"); sfx.hurt(); return; }
    let spot = null;
    if (r.kind === "structure") {
      spot = placementSpot();
      if (spot.h < 0.25) { addLog("Too wet — build on dry land.", "bad"); return; }
    }
    pay(r.cost);
    sfx.craft();
    if (r.id === "spear") {
      G.hasSpear = true; G.weapon = "spear"; replaceWeapon("spear");
      addLog("🔱 Spear crafted! Damage up.", "good"); gainXp(20, true);
    } else if (r.id === "emberblade") {
      G.weapon = "emberblade"; replaceWeapon("emberblade");
      addLog("🗡 The Ember Blade hums with dawn-light!", "good"); gainXp(30, true);
    } else if (r.id === "bandage") {
      invAdd("bandage", 1); G.craftedBandage = true;
      addLog("🩹 Bandage crafted.", "good"); gainXp(10, true);
    } else if (r.id === "meal") {
      invAdd("food", 1); addLog("🍲 Meal prepared.", "good");
    } else if (r.kind === "structure") {
      const root = W.createStructure(r.structure, spot.x, spot.z, player.facing + Math.PI);
      structures.push(root);
      const inVillage = Math.hypot(spot.x - VILLAGE.x, spot.z - VILLAGE.z) < 30;
      addLog(`${r.icon} ${r.name} built${inVillage ? " in the village!" : " (outside the village)"}`, inVillage ? "good" : "");
      gainXp(inVillage ? 18 : 8, true);
      sfx.pickup();
    }
    updateQuests();
    updateHUD(true);
    refreshCraft();
    saveGame(false);
  }
  function refreshCraft() {
    el.recipeList.innerHTML = "";
    for (const r of RECIPES) {
      const btn = document.createElement("button");
      btn.className = "recipe";
      const locked = !r.available();
      const owned = r.owned();
      btn.disabled = locked || owned || !canAfford(r.cost);
      btn.innerHTML = `<span class="rIcon">${r.icon}</span>
        <span><span class="rName">${r.name}</span><br><span class="rDesc">${locked ? "🔒 " + (r.locked || "") : owned ? "Owned" : r.desc}</span></span>
        <span class="rCost">${owned ? "✔" : costText(r.cost)}</span>`;
      btn.addEventListener("click", (e) => { e.stopPropagation(); craftRecipe(r); });
      el.recipeList.appendChild(btn);
    }
  }
  function toggleCraft(force = null) {
    craftOpen = force !== null ? force : !craftOpen;
    el.craftPanel.classList.toggle("hidden", !craftOpen);
    if (craftOpen) refreshCraft();
  }
  el.craftBtn.addEventListener("click", (e) => { e.stopPropagation(); initAudio(); toggleCraft(); });
  el.closeCraft.addEventListener("click", () => toggleCraft(false));

  // ---------- eat / bandage ----------
  function eatFood() {
    if (G.inv.food <= 0) { addLog("No food. Pick berries from bushes.", "bad"); return; }
    if (G.hp >= maxHp() && player.stamina >= 99) { addLog("You're full."); return; }
    invAdd("food", -1);
    G.hp = Math.min(maxHp(), G.hp + 22);
    player.stamina = Math.min(100, player.stamina + 35);
    sfx.eat();
    addLog("🍖 You eat (+22 HP)", "good");
    updateHUD(true);
  }
  function useBandage() {
    if (G.inv.bandage <= 0) { addLog("No bandages. Craft one (C): cloth + herbs.", "bad"); return; }
    if (G.hp >= maxHp()) { addLog("Health already full."); return; }
    invAdd("bandage", -1);
    G.hp = Math.min(maxHp(), G.hp + 45);
    sfx.eat();
    addLog("🩹 Bandaged (+45 HP)", "good");
    updateHUD(true);
  }
  el.eatBtn.addEventListener("click", (e) => { e.stopPropagation(); eatFood(); });
  el.bandageBtn.addEventListener("click", (e) => { e.stopPropagation(); useBandage(); });

  // ---------- creatures ----------
  function enemyStats(kind) {
    const nightScale = G.nightsSurvived;
    if (kind === "crab") return { hp: 18, def: 0, atk: 5, speed: 3.4, range: 1.6, xp: 10, barY: 1.5 };
    if (kind === "boar") return { hp: Math.round(34 + nightScale * 4), def: 10, atk: 9, speed: 4.2, range: 2.0, xp: 18, barY: 2.3 };
    return { hp: Math.round(30 + nightScale * 9), def: 25, atk: 12, speed: 3.1, range: 2.3, xp: 28, barY: 3.0 };
  }
  function spawnCreature(kind, x, z) {
    let built;
    if (kind === "boar") built = makeBoar(scene);
    else if (kind === "crab") built = makeCrab(scene);
    else built = makeShade(scene, Math.random() > 0.5 ? 1 : 0);
    const st = enemyStats(kind);
    built.root.position.set(x, heightAt(x, z) + (kind === "shade" ? 0.25 : 0), z);
    built.root.rotation.y = Math.random() * TAU;
    const bar = makeHealthBar(scene, kind === "shade" ? "#7fe3d4" : "#e05252");
    bar.root.position.set(x, built.root.position.y + st.barY, z);
    bar.root.setEnabled(false);
    const c = {
      kind, root: built.root, parts: built, bar,
      hp: st.hp, maxHp: st.hp, def: st.def, atk: st.atk, speed: st.speed,
      range: st.range, xp: st.xp, barY: st.barY,
      atkCd: 0.5 + Math.random(), walkPhase: Math.random() * 10,
      wanderTarget: null, wanderT: 0, aggro: kind === "shade",
      flashT: 0, knockX: 0, knockZ: 0, dead: false, deathT: 0, dying: false,
      baseScale: built.root.scaling.x || 1, growlCd: Math.random() * 4,
      fleeT: 0,
    };
    creatures.push(c);
    return c;
  }
  function removeCreature(c) {
    const i = creatures.indexOf(c);
    if (i >= 0) creatures.splice(i, 1);
    c.root.setEnabled(false);
    c.bar.root.setEnabled(false);
  }
  function damageCreature(c, raw, fromPos, byPlayer = true, silentCrit = false) {
    if (c.dead || c.dying) return;
    const { amt, crit } = calcDamage(raw, c.def, byPlayer ? 0.05 + G.level * 0.005 : 0.08);
    c.hp -= amt;
    c.aggro = true;
    c.flashT = 0.14;
    const dx = c.root.position.x - fromPos.x, dz = c.root.position.z - fromPos.z;
    const d = Math.hypot(dx, dz) || 1;
    c.knockX += (dx / d) * 5; c.knockZ += (dz / d) * 5;
    if (byPlayer) {
      sfx.hit();
      el.hitmarker.classList.remove("pop"); void el.hitmarker.offsetWidth; el.hitmarker.classList.add("pop");
    }
    if (c.hp <= 0) killCreature(c, byPlayer, crit);
  }
  function killCreature(c, byPlayer, crit) {
    c.dead = true; c.deathT = 0.75;
    G.kills++;
    sfx.die();
    const drops = [];
    if (c.kind === "boar") { invAdd("food", 1); drops.push("+1 🍖"); }
    if (c.kind === "crab") { invAdd("food", 1); drops.push("+1 🍖"); }
    if (c.kind === "shade") {
      invAdd("scrap", 1); drops.push("+1 🔩");
      if (Math.random() < 0.5) { invAdd("herbs", 1); drops.push("+1 🌿"); }
    }
    const name = c.kind === "boar" ? "Thornback" : c.kind === "crab" ? "Duneskitter" : "Hollow Shade";
    addLog(`☠ ${name} defeated${crit ? " — critical hit!" : ""} (+${c.xp} XP) ${drops.join(" ")}`, "good");
    if (byPlayer) gainXp(c.xp);
    else gainXp(Math.round(c.xp / 2), true);
    updateHUD(true);
  }
  function damagePlayer(raw, fromPos) {
    if (dead || !started || dialogue) return;
    if (player.iframes > 0) return;
    const { amt } = calcDamage(raw, playerDefense());
    G.hp -= amt;
    player.iframes = 0.45;
    const dx = player.pos.x - fromPos.x, dz = player.pos.z - fromPos.z;
    const d = Math.hypot(dx, dz) || 1;
    player.knockX += (dx / d) * 4; player.knockZ += (dz / d) * 4;
    el.vignette.classList.add("hurt");
    setTimeout(() => el.vignette.classList.remove("hurt"), 160);
    sfx.hurt();
    updateHUD(true);
    if (G.hp <= 0) { G.hp = 0; onPlayerDeath(); }
  }
  function damageNaila(raw, fromPos) {
    if (!G.recruited || naila.status === "downed") return;
    const { amt } = calcDamage(raw, 5);
    naila.hp -= amt;
    const dx = naila.pos.x - fromPos.x, dz = naila.pos.z - fromPos.z;
    const d = Math.hypot(dx, dz) || 1;
    naila.knockX = (naila.knockX || 0) + (dx / d) * 3;
    naila.knockZ = (naila.knockZ || 0) + (dz / d) * 3;
    if (naila.hp <= 0) {
      naila.hp = 0;
      naila.status = "downed";
      naila.downedT = 9;
      addLog("💔 Naila is down! Drive the creatures away from her.", "bad");
      sfx.hurt();
    }
  }
  naila.knockX = 0; naila.knockZ = 0;

  function onPlayerDeath() {
    dead = true;
    el.deathText.textContent = "Darkness takes you — but the island is not done with you yet." + (G.recruited ? " Naila drags you back from the fog's edge." : "");
    el.deathScreen.classList.remove("hidden");
    G.xp = Math.floor(G.xp * 0.85);
  }
  el.respawnBtn.addEventListener("click", () => {
    dead = false;
    el.deathScreen.classList.add("hidden");
    let spot = SPAWN;
    let best = Infinity;
    for (const r of structures) {
      if (r.metadata && (r.metadata.type === "campfire" || r.metadata.type === "watchfire")) {
        const d = dist2(r.metadata.x, r.metadata.z, player.pos.x, player.pos.z);
        if (d < best) { best = d; spot = { x: r.metadata.x + 2, z: r.metadata.z + 2 }; }
      }
    }
    if (best === Infinity && G.bellRepaired) spot = VILLAGE;
    player.pos.set(spot.x, heightAt(spot.x, spot.z), spot.z);
    player.velY = 0; player.jumpY = 0; player.knockX = 0; player.knockZ = 0;
    player.iframes = 2;
    G.hp = Math.round(maxHp() * 0.55);
    player.stamina = 100;
    for (const c of creatures) { c.aggro = false; c.hp = Math.min(c.maxHp, c.hp + 20); }
    addLog("You wake, breathing hard. The island lets you go — this time.", "ghost");
    snapCameraBehind();
    updateHUD(true);
    saveGame(false);
  });

  // ---------- Naila story ----------
  function recruitNaila() {
    G.recruited = true;
    naila.status = "follow";
    naila.hp = Math.max(naila.hp, 65);
    nailaParts.legL.rotation.x = 0; nailaParts.legR.rotation.x = 0;
    if (!nailaStaff) {
      nailaStaff = makeWeapon(scene, "staff");
      nailaStaff.parent = nailaParts.weaponMount;
      nailaParts.weaponMount.rotation.x = 0.35;
    }
    marker.setEnabled(false);
    addLog("🌿 Naila joins you. You are no longer alone on Ashfall.", "good");
    sfx.quest();
  }
  function aidNaila() {
    if (G.inv.bandage > 0 && G.inv.food > 0) {
      invAdd("bandage", -1); invAdd("food", -1);
      showDialogue([
        { who: "Naila", text: "Careful… easy. You're… real? Please tell me you're real." },
        { who: "You", text: "Real. Shipwrecked two days east — or what's left of a ship." },
        { who: "Naila", text: "Then we're the only ones the sea gave back. I'm Naila. I can walk — with your arm. And I can fight. Together, maybe this island gives us more than it took." },
      ], () => { recruitNaila(); updateQuests(); updateHUD(true); saveGame(false); });
    } else {
      showDialogue([
        { who: "Naila", text: "My leg… I need a bandage, and something to eat. There were crates in the wreck — and herbs grow all over this island." },
        { who: "You", text: "Hold on. I'll get both. Don't move." },
      ]);
    }
  }
  function talkNaila() {
    const dVillage = Math.hypot(player.pos.x - VILLAGE.x, player.pos.z - VILLAGE.z);
    let lines;
    if (naila.status === "downed") {
      lines = [{ who: "Naila", text: "Stay back from me a moment… just… give me a breath. I'm getting up, I promise." }];
    } else if (env && env.isNight && dVillage < 30) {
      lines = [
        { who: "Naila", text: "Do you hear that? A bell that isn't ringing. And the fog… it's shaped like people tonight." },
        { who: "You", text: "It's fog and wind. Stay by the fire." },
        { who: "Naila", text: "…If you say so. But I'm keeping my staff up." },
      ];
    } else if (G.bellRepaired && Math.random() < 0.5) {
      lines = [{ who: "Naila", text: "The bell sounds right now. Like the island is breathing out. Whatever haunts this place… it hates that sound." }];
    } else if (G.hp < maxHp() * 0.35) {
      lines = [{ who: "Naila", text: "You're hurt. Eat something, rest by a fire. I didn't survive the wreck to lose you to a scratch." }];
    } else if (settlementScore() >= 5) {
      lines = [{ who: "Naila", text: "Look at us. A village. A garden. A bell. Two people, and somehow… a home. Ashfall is ours now." }];
    } else {
      const pool = [
        [{ who: "Naila", text: "I counted the stars last night like they were ships. None stopped." }, { who: "You", text: "Then we build our own lights. Fire by fire." }],
        [{ who: "Naila", text: "If we get a garden going, we eat every day. If we get watchfires, we sleep every night. Math I understand." }],
        [{ who: "Naila", text: "This island took everything we had. Fine. We'll take it back — one shelter at a time." }],
        [{ who: "Naila", text: "Do you think… more survivors? A raft? A sail?" }, { who: "You", text: "Maybe someday. For now, it's us — and that's not nothing." }],
      ];
      lines = pool[Math.floor(Math.random() * pool.length)];
    }
    showDialogue(lines);
  }
  function interactNaila() {
    if (!G.nailaFound) {
      G.nailaFound = true;
      naila.status = "found";
      updateQuests();
      showDialogue([
        { who: "Naila", text: "Don't—! Please. I'm unarmed. My leg's trapped and it hurts… you're from the ship?" },
        { who: "You", text: "Wrecked on the south beach. You're the first person I've found. What's your name?" },
        { who: "Naila", text: "Naila. Twenty-three, ship's cook, professional optimist. Get this rock off my leg… and I'll owe you my life." },
        { who: "You", text: "Hold still…" },
      ], () => {
        naila.hp = 45;
        addLog("You free Naila's leg. She needs a bandage and food.", "good");
        gainXp(25, true);
        updateQuests(); updateHUD(true); saveGame(false);
      });
    } else if (!G.recruited) {
      aidNaila();
    } else {
      talkNaila();
    }
  }

  // ---------- shrine bell ----------
  function interactShrine() {
    if (!G.bellRepaired) {
      if (G.inv.scrap >= 3 && G.inv.stone >= 2) {
        invAdd("scrap", -3); invAdd("stone", -2);
        G.bellRepaired = true;
        bellRingT = 3.5;
        sfx.bell(true);
        W.state.haunted = Math.min(W.state.haunted, 0.4);
        addLog("🔔 The Dawn Bell is repaired! Its toll scorches the fog. The Ember Blade recipe is unlocked (C).", "good");
        showDialogue([
          { who: "Naila", text: "You hear that? The shades are pulling back — like dawn, all at once." },
          { who: "You", text: "Whatever this village was… the bell still guards it. We'll keep it ringing." },
        ]);
        updateQuests(); updateHUD(true); saveGame(false);
      } else {
        showDialogue([
          { who: "You", text: "The bell's cracked mount. It needs scrap iron and good stone to hang true again." },
          { who: "Naila", text: `Scrap 🔩 ${G.inv.scrap}/3, stone 🪨 ${G.inv.stone}/2. Rocks and the old wreck should cover it.` },
        ]);
      }
    } else {
      ringBell();
    }
  }
  function ringBell() {
    bellRingT = 3.5;
    sfx.bell(true);
    let scared = 0;
    for (const c of creatures) {
      if (c.kind === "shade" && dist2(c.root.position.x, c.root.position.z, SHRINE.x, SHRINE.z) < 16) {
        c.fleeT = 3;
        damageCreature(c, 16, { x: SHRINE.x, z: SHRINE.z }, true);
        scared++;
      }
    }
    addLog(scared > 0 ? `🔔 The Dawn Bell tolls — ${scared} shade(s) recoil!` : "🔔 The Dawn Bell tolls over Ashfall.", "ghost");
  }

  // ---------- interaction targeting ----------
  let currentInteract = null;
  function computeInteract() {
    currentInteract = null;
    if (!started || dead || dialogue || craftOpen) return;
    const px = player.pos.x, pz = player.pos.z;
    let bestD = Infinity;
    const consider = (d, data) => { if (d < bestD) { bestD = d; currentInteract = data; } };
    for (const node of W.nodes) {
      if (!node.available) continue;
      const d = dist2(px, pz, node.x, node.z);
      if (d < 3.4) consider(d, { type: "node", node, label: `[E] ${NODE_VERB[node.kind]}` });
    }
    const dn = dist2(px, pz, naila.pos.x, naila.pos.z);
    if (dn < 3.4) {
      let label = "[E] Talk to Naila";
      if (!G.nailaFound) label = "[E] Help the survivor";
      else if (!G.recruited) label = "[E] Aid Naila";
      consider(dn, { type: "naila", label });
    }
    const ds = dist2(px, pz, SHRINE.x, SHRINE.z);
    if (ds < 4.4) consider(ds, { type: "shrine", label: G.bellRepaired ? "[E] Ring the Dawn Bell" : "[E] Repair the Dawn Bell" });
    for (const r of structures) {
      const m = r.metadata;
      if (!m || (m.type !== "campfire" && m.type !== "watchfire")) continue;
      const d = dist2(px, pz, m.x, m.z);
      if (d < 3.2) consider(d, { type: "rest", root: r, label: env && env.isNight ? "[E] Rest until dawn" : "[E] Rest by the fire" });
    }
    if (currentInteract) {
      el.prompt.textContent = currentInteract.label;
      el.prompt.classList.remove("hidden");
    } else el.prompt.classList.add("hidden");
  }
  function doInteract() {
    if (dialogue) { advanceDialogue(); return; }
    computeInteract(); // refresh target so teleports/low FPS never hit a stale interact
    if (!currentInteract) return;
    const it = currentInteract;
    if (it.type === "node") harvestNode(it.node);
    else if (it.type === "naila") interactNaila();
    else if (it.type === "shrine") interactShrine();
    else if (it.type === "rest") restAtFire(it.root);
    updateHUD(true);
  }
  function restAtFire(root) {
    const nearEnemy = creatures.some((c) => !c.dead && dist2(c.root.position.x, c.root.position.z, player.pos.x, player.pos.z) < 9);
    if (nearEnemy) { addLog("Too dangerous to rest — creatures are near!", "bad"); return; }
    G.hp = Math.min(maxHp(), G.hp + 40);
    if (G.recruited && naila.status !== "downed") naila.hp = Math.min(naila.maxHp, naila.hp + 35);
    sfx.eat();
    if (env && env.isNight) {
      addLog("🌅 You and Naila rest by the fire until dawn…", "good");
      G.hour = 6.05;
      onDawn(true);
    } else {
      addLog("You rest by the fire (+40 HP).", "good");
    }
    updateHUD(true);
    saveGame(false);
  }

  // ---------- input ----------
  const keys = new Set();
  let camYaw = player.facing + Math.PI, camPitch = 0.42, camDist = 9.5;
  const touchMove = { x: 0, y: 0 };
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") e.preventDefault();
    keys.add(e.code);
    if (!started) return;
    if (e.repeat) return;
    if (e.code === "KeyE") { if (dialogue) advanceDialogue(); else if (!craftOpen) doInteract(); }
    else if (e.code === "Enter" && dialogue) advanceDialogue();
    else if (e.code === "KeyF") tryAttack();
    else if (e.code === "KeyC") toggleCraft();
    else if (e.code === "KeyR") eatFood();
    else if (e.code === "KeyQ") useBandage();
    else if (e.code === "KeyH") toggleHelp();
    else if (e.code === "Escape") { if (craftOpen) toggleCraft(false); else if (!el.helpPanel.classList.contains("hidden")) toggleHelp(false); }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  function toggleHelp(force = null) {
    const open = force !== null ? force : el.helpPanel.classList.contains("hidden");
    el.helpPanel.classList.toggle("hidden", !open);
  }
  el.helpBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleHelp(); });
  el.closeHelp.addEventListener("click", () => toggleHelp(false));

  let dragging = false, dragMoved = 0, dragStartT = 0, lastPX = 0, lastPY = 0;
  const activePtrs = new Map();
  let pinchD = 0;
  canvas.addEventListener("pointerdown", (e) => {
    initAudio();
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    if (activePtrs.size === 1) { dragging = true; dragMoved = 0; dragStartT = performance.now(); lastPX = e.clientX; lastPY = e.clientY; }
    else if (activePtrs.size === 2) { dragging = false; const pts = [...activePtrs.values()]; pinchD = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y); }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!activePtrs.has(e.pointerId)) return;
    activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePtrs.size === 2) {
      const pts = [...activePtrs.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchD > 0 && d > 0) camDist = clamp(camDist * (pinchD / d), 4.5, 18);
      pinchD = d;
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
    lastPX = e.clientX; lastPY = e.clientY;
    dragMoved += Math.abs(dx) + Math.abs(dy);
    camYaw -= dx * 0.0052;
    camPitch = clamp(camPitch + dy * 0.0038, 0.1, 1.35);
  });
  const ptrUp = (e) => {
    const wasSingle = activePtrs.size === 1 && activePtrs.has(e.pointerId);
    activePtrs.delete(e.pointerId);
    if (activePtrs.size === 0) {
      const wasDrag = dragMoved > 7 || performance.now() - dragStartT > 380;
      dragging = false; pinchD = 0;
      if (wasSingle && !wasDrag && started && !dialogue && !craftOpen && !dead) tryAttack();
    } else if (activePtrs.size === 1) {
      const [p] = [...activePtrs.values()];
      lastPX = p.x; lastPY = p.y; dragMoved = 999; // never attack right after a pinch
    }
  };
  canvas.addEventListener("pointerup", ptrUp);
  canvas.addEventListener("pointercancel", ptrUp);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    camDist = clamp(camDist * Math.exp(e.deltaY * 0.0011), 4.5, 18);
  }, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  // joystick
  let joyId = null;
  const joyCenter = () => { const r = el.joystick.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; };
  el.joystick.addEventListener("pointerdown", (e) => { joyId = e.pointerId; el.joystick.setPointerCapture(e.pointerId); joyMove(e); e.stopPropagation(); });
  el.joystick.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = (e) => { if (e.pointerId === joyId) { joyId = null; touchMove.x = 0; touchMove.y = 0; el.joyKnob.style.transform = "translate(0px,0px)"; } };
  el.joystick.addEventListener("pointerup", joyEnd);
  el.joystick.addEventListener("pointercancel", joyEnd);
  function joyMove(e) {
    const c = joyCenter();
    let dx = (e.clientX - c.x) / c.r, dy = (e.clientY - c.y) / c.r;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    touchMove.x = dx; touchMove.y = dy;
    el.joyKnob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`;
  }
  el.btnAttack.addEventListener("click", (e) => { e.stopPropagation(); initAudio(); tryAttack(); });
  el.btnInteract.addEventListener("click", (e) => { e.stopPropagation(); if (dialogue) advanceDialogue(); else doInteract(); });
  el.btnJump.addEventListener("click", (e) => { e.stopPropagation(); doJump(); });
  el.btnAttack.addEventListener("pointerdown", (e) => e.stopPropagation());
  function doJump() {
    if (!started || dead || dialogue || craftOpen || !player.grounded) return;
    if (player.stamina < 8) return;
    player.velY = 7.6;
    player.grounded = false;
    player.stamina -= 8; player.stamDelay = 0.7;
  }

  // ---------- combat ----------
  function attackRange() { return G.weapon === "emberblade" ? 3.6 : G.weapon === "spear" ? 3.2 : 2.5; }
  function tryAttack() {
    if (!started || dead || dialogue || craftOpen || player.attackCd > 0) return;
    player.attackCd = G.weapon === "club" ? 0.42 : 0.5;
    player.swingT = 0;
    sfx.swing();
    const range = attackRange();
    const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
    let hits = 0;
    const targets = creatures
      .filter((c) => !c.dead && !c.dying)
      .map((c) => ({ c, d: dist2(player.pos.x, player.pos.z, c.root.position.x, c.root.position.z) }))
      .filter((t) => t.d < range + 0.7)
      .sort((a, b) => a.d - b.d);
    for (const t of targets) {
      if (hits >= 3) break;
      const dx = (t.c.root.position.x - player.pos.x) / (t.d || 1);
      const dz = (t.c.root.position.z - player.pos.z) / (t.d || 1);
      if (dx * fx + dz * fz > 0.05 || t.d < 1.3) {
        damageCreature(t.c, attackPower(), player.pos, true);
        hits++;
      }
    }
    if (hits === 0) player.stamina = Math.max(0, player.stamina - 4);
  }

  // ---------- player movement ----------
  function moveActor(pos, radius, mx, mz, dt, waterBlock = true) {
    // returns true if the full move was applied
    const nx = pos.x + mx * dt, nz = pos.z + mz * dt;
    if (!waterBlock || !blockedWater(nx, nz)) { pos.x = nx; pos.z = nz; collide(pos, radius); return true; }
    if (!blockedWater(nx, pos.z)) { pos.x = nx; collide(pos, radius); return true; }
    if (!blockedWater(pos.x, nz)) { pos.z = nz; collide(pos, radius); return true; }
    collide(pos, radius);
    return false;
  }
  function animateHumanoid(parts, phase, moving, dt, isPlayer = false) {
    const target = moving ? Math.sin(phase) * 0.85 : 0;
    parts.legL.rotation.x = lerp(parts.legL.rotation.x, target, clamp(dt * 14, 0, 1));
    parts.legR.rotation.x = lerp(parts.legR.rotation.x, -target, clamp(dt * 14, 0, 1));
    if (!isPlayer || player.swingT < 0) {
      parts.armL.rotation.x = lerp(parts.armL.rotation.x, moving ? -target * 0.7 : Math.sin(animTime * 1.3) * 0.05, clamp(dt * 12, 0, 1));
    }
    parts.armR.rotation.x = lerp(parts.armR.rotation.x, moving ? target * 0.7 : Math.sin(animTime * 1.3 + 1) * 0.05, clamp(dt * 12, 0, 1));
  }
  function updatePlayer(dt) {
    player.attackCd = Math.max(0, player.attackCd - dt);
    player.iframes = Math.max(0, player.iframes - dt);
    if (player.stamDelay > 0) player.stamDelay -= dt;
    else if (!player.staminaUsed) player.stamina = Math.min(100, player.stamina + dt * 16);
    player.staminaUsed = false;

    let ix = 0, iz = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) iz += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) iz -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
    ix += touchMove.x; iz += -touchMove.y;
    const len = Math.hypot(ix, iz);
    if (len > 1) { ix /= len; iz /= len; }

    const sprinting = (keys.has("ShiftLeft") || keys.has("ShiftRight")) && player.stamina > 1 && len > 0.1;
    let speed = 6.8;
    if (sprinting) { speed = 10.6; player.stamina = Math.max(0, player.stamina - dt * 24); player.stamDelay = 0.8; player.staminaUsed = true; }

    // camera-relative movement
    const fwdX = -Math.sin(camYaw), fwdZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
    let mx = (fwdX * iz + rightX * ix) * speed;
    let mz = (fwdZ * iz + rightZ * ix) * speed;
    // knockback
    mx += player.knockX * 6; mz += player.knockZ * 6;
    player.knockX *= Math.exp(-6 * dt); player.knockZ *= Math.exp(-6 * dt);

    const moving = Math.hypot(mx, mz) > 0.4;
    if (moving && len > 0.1) {
      const targetFacing = Math.atan2(mx, mz);
      player.facing = angleLerp(player.facing, targetFacing, clamp(dt * 10, 0, 1));
      player.walkPhase += dt * (sprinting ? 13 : 9.5);
    }
    moveActor(player.pos, 0.5, mx, mz, dt, true);

    // jump / gravity
    if (!player.grounded) {
      player.velY -= 21 * dt;
      player.jumpY += player.velY * dt;
      if (player.jumpY <= 0) { player.jumpY = 0; player.velY = 0; player.grounded = true; }
    } else if (keys.has("Space")) doJump();
    player.pos.y = heightAt(player.pos.x, player.pos.z) + player.jumpY + (moving ? Math.abs(Math.sin(player.walkPhase)) * 0.07 : 0);
    playerParts.root.rotation.y = player.facing;

    // arm animation + attack swing
    if (player.swingT >= 0) {
      player.swingT += dt / 0.28;
      const t = player.swingT;
      if (t >= 1) { player.swingT = -1; }
      else {
        playerParts.armR.rotation.x = -2.1 * Math.sin(Math.PI * t) - 0.3;
        playerParts.armL.rotation.x = 0.4 * Math.sin(Math.PI * t);
      }
    }
    if (player.swingT < 0) {
      animateHumanoid(playerParts, player.walkPhase, moving && len > 0.1, dt, true);
      playerParts.armR.rotation.x = lerp(playerParts.armR.rotation.x, (moving ? Math.sin(player.walkPhase) * 0.6 : 0) + Math.sin(animTime * 1.4) * 0.04, clamp(dt * 10, 0, 1));
    }
    // walked into deeper water slows you
    // (height check only — blocking handled by moveActor)
  }

  // ---------- Naila update ----------
  function updateNaila(dt) {
    const n = naila;
    n.attackCd = Math.max(0, n.attackCd - dt);
    if (n.swingT >= 0) {
      n.swingT += dt / 0.32;
      if (n.swingT >= 1) n.swingT = -1;
      else n.parts.armR.rotation.x = -1.9 * Math.sin(Math.PI * n.swingT);
    }
    if (n.status === "waiting") {
      // sitting against the rock, leg trapped
      n.parts.legL.rotation.x = -1.35;
      n.parts.legR.rotation.x = -1.15;
      n.parts.armL.rotation.x = 0.25 + Math.sin(animTime * 1.1) * 0.05;
      n.parts.armR.rotation.x = 0.4;
      n.parts.headG.position.y = 1.82 + Math.sin(animTime * 1.1) * 0.02;
      n.pos.y = heightAt(n.pos.x, n.pos.z) + 0.12;
      return;
    }
    if (n.status === "found") {
      n.pos.y = heightAt(n.pos.x, n.pos.z);
      n.parts.root.rotation.y = n.facing;
      n.parts.armL.rotation.x = Math.sin(animTime * 0.9) * 0.06;
      n.parts.armR.rotation.x = -0.5 + Math.sin(animTime * 0.9) * 0.08; // clutching leg
      n.parts.headG.rotation.x = 0.18;
      return;
    }
    n.parts.headG.rotation.x = 0;
    if (n.status === "downed") {
      n.downedT -= dt;
      n.parts.legL.rotation.x = -1.2; n.parts.legR.rotation.x = -0.4;
      n.parts.armR.rotation.x = -0.9;
      n.pos.y = heightAt(n.pos.x, n.pos.z) - 0.3;
      const dangerNear = creatures.some((c) => !c.dead && dist2(c.root.position.x, c.root.position.z, n.pos.x, n.pos.z) < 8);
      if (n.downedT <= 0 && !dangerNear) {
        n.status = "follow";
        n.hp = Math.round(n.maxHp * 0.55);
        addLog("🌿 Naila staggers to her feet. \"I'm fine. Keep going.\"", "good");
      }
      return;
    }
    // follow mode
    let tx, tz, speed = 6.4, atHome = false;
    const distToPlayer = dist2(n.pos.x, n.pos.z, player.pos.x, player.pos.z);
    let home = null;
    for (const r of structures) {
      if (r.metadata && (r.metadata.type === "campfire" || r.metadata.type === "watchfire")) { home = r.metadata; break; }
    }
    if (distToPlayer > 38 && home) {
      tx = home.x + Math.sin(animTime * 0.3 + 2) * 2.2;
      tz = home.z + Math.cos(animTime * 0.23) * 2.2;
      if (dist2(n.pos.x, n.pos.z, tx, tz) < 1.4) atHome = true;
    } else {
      const fx = Math.sin(player.facing), fz = Math.cos(player.facing);
      const px2 = -fz, pz2 = fx;
      const side = Math.sin(animTime * 0.4) * 1.2;
      tx = player.pos.x - fx * 2.4 + px2 * side;
      tz = player.pos.z - fz * 2.4 + pz2 * side;
    }
    const d = dist2(n.pos.x, n.pos.z, tx, tz);
    let moving = false;
    if (d > 1.1) {
      moving = true;
      const sp = d > 14 ? 11 : speed;
      const dx = (tx - n.pos.x) / (d || 1), dz = (tz - n.pos.z) / (d || 1);
      n.facing = angleLerp(n.facing, Math.atan2(dx, dz), clamp(dt * 8, 0, 1));
      moveActor(n.pos, 0.45, dx * sp, dz * sp, dt, true);
      if (dist2(n.pos.x, n.pos.z, player.pos.x, player.pos.z) > 34) {
        n.pos.x = player.pos.x - Math.sin(player.facing) * 2;
        n.pos.z = player.pos.z - Math.cos(player.facing) * 2;
      }
      n.walkPhase += dt * 10;
    } else {
      // idle: face player or work at home
      const faceTarget = atHome ? animTime : player.facing;
      n.facing = angleLerp(n.facing, faceTarget, clamp(dt * 4, 0, 1));
      if (atHome) {
        n.workT += dt;
        n.parts.armR.rotation.x = -0.85 * Math.max(0, Math.sin(animTime * 1.5));
      }
    }
    n.pos.y = heightAt(n.pos.x, n.pos.z);
    nailaParts.root.rotation.y = n.facing;
    // knockback decay
    if (Math.abs(n.knockX) > 0.01 || Math.abs(n.knockZ) > 0.01) {
      n.pos.x += n.knockX * dt; n.pos.z += n.knockZ * dt;
      n.knockX *= Math.exp(-5 * dt); n.knockZ *= Math.exp(-5 * dt);
    }
    if (n.swingT < 0) animateHumanoid(n.parts, n.walkPhase, moving, dt, false);
    // combat: strike creatures near her
    if (n.attackCd <= 0 && n.status === "follow") {
      let best = null, bestD = 7.5;
      for (const c of creatures) {
        if (c.dead || c.dying) continue;
        const dd = dist2(n.pos.x, n.pos.z, c.root.position.x, c.root.position.z);
        if (dd < bestD) { bestD = dd; best = c; }
      }
      if (best) {
        n.attackCd = 1.7;
        n.swingT = 0;
        n.facing = Math.atan2(best.root.position.x - n.pos.x, best.root.position.z - n.pos.z);
        damageCreature(best, 6 + G.level, n.pos, false);
      }
    }
  }

  // ---------- creature update ----------
  function separationFor(c, pos) {
    let sx = 0, sz = 0;
    for (const o of creatures) {
      if (o === c || o.dead) continue;
      const dx = pos.x - o.root.position.x, dz = pos.z - o.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01 && d < 1.8) { sx += (dx / d) * (1.8 - d); sz += (dz / d) * (1.8 - d); }
    }
    return { x: sx, z: sz };
  }
  function updateCreatures(dt) {
    for (let i = creatures.length - 1; i >= 0; i--) {
      const c = creatures[i];
      if (c.dying) {
        c.deathT -= dt;
        const s = Math.max(0.01, c.deathT / 0.75);
        c.root.scaling.set(c.baseScale * s,c.baseScale * s,c.baseScale * s);
        if (c.deathT <= 0) removeCreature(c);
        continue;
      }
      if (c.dead) { c.dying = true; continue; }

      const pos = c.root.position;
      c.flashT = Math.max(0, c.flashT - dt);
      const flashScale = c.baseScale * (c.flashT > 0 ? 1.07 : 1);
      c.root.scaling.set(flashScale,flashScale,flashScale);

      // choose target
      let targetPos = player.pos, targetKind = "player";
      const dPlayer = dist2(pos.x, pos.z, player.pos.x, player.pos.z);
      if (G.recruited && naila.status === "follow") {
        const dNaila = dist2(pos.x, pos.z, naila.pos.x, naila.pos.z);
        if (dNaila < dPlayer * 0.8) { targetPos = naila.pos; targetKind = "naila"; }
      }
      const dTarget = dist2(pos.x, pos.z, targetPos.x, targetPos.z);
      if (c.kind !== "shade" && dTarget < 15) c.aggro = true;
      if (c.kind === "shade" && dTarget < 34) c.aggro = true;

      let moveTX = null, moveTZ = null, speedNow = c.speed;
      if (c.fleeT > 0) {
        c.fleeT -= dt;
        moveTX = pos.x + (pos.x - SHRINE.x); moveTZ = pos.z + (pos.z - SHRINE.z);
        speedNow = c.speed * 1.5;
      } else if (c.aggro && dTarget > c.range * 0.85) {
        moveTX = targetPos.x; moveTZ = targetPos.z;
      } else if (!c.aggro) {
        c.wanderT -= dt;
        if (c.wanderT <= 0 || !c.wanderTarget) {
          c.wanderT = 3 + Math.random() * 4;
          const a = Math.random() * TAU, r = 4 + Math.random() * 10;
          c.wanderTarget = { x: c.homeX ?? pos.x, z: c.homeZ ?? pos.z };
          c.wanderTarget.x = (c.homeX ?? pos.x) + Math.cos(a) * r;
          c.wanderTarget.z = (c.homeZ ?? pos.z) + Math.sin(a) * r;
        }
        moveTX = c.wanderTarget.x; moveTZ = c.wanderTarget.z;
        speedNow = c.speed * 0.35;
        if (dist2(pos.x, pos.z, moveTX, moveTZ) < 1.2) { moveTX = null; }
      }

      // watchfire wards shades
      let warded = 0;
      if (c.kind === "shade") {
        for (const r of structures) {
          if (r.metadata && r.metadata.type === "watchfire") {
            const dw = dist2(pos.x, pos.z, r.metadata.x, r.metadata.z);
            if (dw < 8) warded = Math.max(warded, 1 - dw / 8);
          }
        }
      }

      let movingNow = false;
      if (moveTX !== null) {
        const dx0 = moveTX - pos.x, dz0 = moveTZ - pos.z;
        const dd = Math.hypot(dx0, dz0) || 1;
        let dx = dx0 / dd, dz = dz0 / dd;
        const sep = separationFor(c, pos);
        dx += sep.x * 0.8; dz += sep.z * 0.8;
        const dl = Math.hypot(dx, dz) || 1;
        dx /= dl; dz /= dl;
        const sp = speedNow * (1 - warded * 0.55);
        const nx = pos.x + dx * sp * dt, nz = pos.z + dz * sp * dt;
        const waterBlocked = c.kind !== "shade" && heightAt(nx, nz) < 0.12;
        if (!waterBlocked) { pos.x = nx; pos.z = nz; }
        else if (c.aggro) { /* press against shore, keep facing */ }
        else c.wanderTarget = null;
        collide(pos, 0.6);
        c.root.rotation.y = angleLerp(c.root.rotation.y, Math.atan2(dx, dz), clamp(dt * 6, 0, 1));
        c.walkPhase += dt * (c.kind === "boar" ? 11 : 7);
        movingNow = true;
      }
      // knockback
      if (Math.abs(c.knockX) > 0.02 || Math.abs(c.knockZ) > 0.02) {
        pos.x += c.knockX * dt; pos.z += c.knockZ * dt;
        c.knockX *= Math.exp(-5 * dt); c.knockZ *= Math.exp(-5 * dt);
      }
      if (warded > 0 && Math.random() < dt * 2) damageCreature(c, 2, pos, false, true);

      // y position + animation
      const gy = heightAt(pos.x, pos.z);
      pos.y = c.kind === "shade" ? gy + 0.3 + Math.sin(animTime * 2 + c.walkPhase) * 0.16 : gy;
      if (c.kind === "boar") {
        const t = movingNow ? Math.sin(c.walkPhase) * 0.7 : 0;
        c.parts.legs[0].rotation.x = t; c.parts.legs[3].rotation.x = t;
        c.parts.legs[1].rotation.x = -t; c.parts.legs[2].rotation.x = -t;
        c.parts.headG.rotation.x = c.aggro ? 0.25 : Math.sin(animTime * 0.7 + c.walkPhase) * 0.08;
      } else if (c.kind === "shade") {
        c.parts.arms[0].rotation.x = Math.sin(animTime * 1.7 + c.walkPhase) * 0.35 - 0.4;
        c.parts.arms[1].rotation.x = Math.cos(animTime * 1.5 + c.walkPhase) * 0.35 - 0.4;
        c.parts.headG.rotation.z = Math.sin(animTime * 0.8 + c.walkPhase) * 0.12;
      } else if (c.kind === "crab") {
        c.parts.legs.forEach((leg, li) => { leg.rotation.x = movingNow ? Math.sin(c.walkPhase * 1.6 + li) * 0.4 : 0; });
        c.parts.claws[0].rotation.x = c.aggro ? -0.4 + Math.sin(animTime * 5) * 0.15 : 0;
        c.parts.claws[1].rotation.x = c.aggro ? -0.4 + Math.cos(animTime * 5) * 0.15 : 0;
      }

      // attack
      c.atkCd -= dt;
      c.growlCd -= dt;
      if (c.aggro && dTarget < c.range && c.atkCd <= 0 && !dead) {
        c.atkCd = c.kind === "shade" ? 1.4 : 1.15;
        if (targetKind === "player") damagePlayer(c.atk, pos);
        else damageNaila(c.atk, pos);
        if (c.growlCd <= 0) { sfx.growl(); c.growlCd = 5 + Math.random() * 4; }
      } else if (c.aggro && c.growlCd <= 0 && dTarget < 18) {
        c.growlCd = 6 + Math.random() * 5;
        sfx.growl();
      }

      // health bar
      const showBar = c.hp < c.maxHp || c.aggro;
      c.bar.root.setEnabled(showBar && !!started);
      if (showBar) {
        c.bar.root.position.set(pos.x, pos.y + c.barY, pos.z);
        c.bar.root.rotation.y = Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z);
        const frac = clamp(c.hp / c.maxHp, 0, 1);
        c.bar.fg.scaling.x = Math.max(0.001, frac);
        c.bar.fg.position.x = -(1 - frac) * (c.bar.width / 2);
      }
    }
  }
  function findSpawnPoint(cx, cz, rMin, rMax, hMin, hMax) {
    for (let t = 0; t < 24; t++) {
      const a = Math.random() * TAU;
      const r = rMin + Math.random() * (rMax - rMin);
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const h = heightAt(x, z);
      if (h >= hMin && h <= hMax && dist2(x, z, player.pos.x, player.pos.z) > 13) return { x, z };
    }
    return null;
  }
  function updateSpawning(dt) {
    if (!env) return;
    // day beasts
    spawnBoarT -= dt;
    if (spawnBoarT <= 0) {
      spawnBoarT = 13 + Math.random() * 8;
      const boars = creatures.filter((c) => c.kind === "boar" && !c.dead).length;
      if (env.dayFactor > 0.35 && boars < 4) {
        const p = findSpawnPoint(player.pos.x, player.pos.z, 24, 48, 0.6, 10);
        if (p) { const c = spawnCreature("boar", p.x, p.z); c.homeX = p.x; c.homeZ = p.z; }
      }
    }
    spawnCrabT -= dt;
    if (spawnCrabT <= 0) {
      spawnCrabT = 20 + Math.random() * 12;
      const crabs = creatures.filter((c) => c.kind === "crab" && !c.dead).length;
      if (crabs < 3) {
        const p = findSpawnPoint(WRECK.x, WRECK.z, 8, 26, 0.15, 1.6);
        if (p) { const c = spawnCreature("crab", p.x, p.z); c.homeX = p.x; c.homeZ = p.z; }
      }
    }
    // night shades
    spawnShadeT -= dt;
    if (env.isNight) {
      const shades = creatures.filter((c) => c.kind === "shade" && !c.dead && !c.dying).length;
      const cap = Math.min(3 + G.nightsSurvived + (hauntedNightActive ? 2 : 0), 8);
      if (spawnShadeT <= 0 && shades < cap) {
        spawnShadeT = Math.max(4, 9 - G.nightsSurvived * 0.7);
        const nearVillage = Math.hypot(player.pos.x - VILLAGE.x, player.pos.z - VILLAGE.z) < 34;
        const center = nearVillage ? VILLAGE : player.pos;
        const p = findSpawnPoint(center.x, center.z, 15, 26, -1, 12);
        if (p) {
          const c = spawnCreature("shade", p.x, p.z);
          c.homeX = p.x; c.homeZ = p.z;
          if (Math.random() < 0.3) sfx.whisper();
        }
      }
    }
  }

  // ---------- day/night events ----------
  function crossed(th) {
    if (prevHour <= G.hour) return prevHour < th && G.hour >= th;
    return th >= prevHour || th < G.hour;
  }
  const WHISPERS = [
    "…the bell remembers every name it buried…",
    "…they new-built houses. They live here now…",
    "…soil over the garden stones — they’ll plant on graves…",
    "…she sings by the well. We can hear her…",
    "…the fog is just us, standing very still…",
  ];
  function onDawn(fromRest = false) {
    G.day++;
    const survived = nightActive && (hauntedNightActive || playerInVillageAtNight);
    if (survived) {
      G.nightsSurvived++;
      addLog(`🌅 Day ${G.day} — you survived the haunted night (${G.nightsSurvived}).`, "good");
      if (G.quest === 7) {
        G.quest = 8;
        completeQuest(80);
        showDialogue([
          { who: "Naila", text: "Dawn. We made it through the night… but that bell tolling at dusk — I heard it, there was no wind." },
          { who: "You", text: "I heard it too. The shrine bell. Its mount is broken — if we repair it, its toll might hold the shades back." },
          { who: "Naila", text: "Then we fix it. Scrap and stone. Whatever this village was, it's haunted — and now it's ours to defend." },
        ]);
      }
    } else {
      addLog(`🌅 Day ${G.day} dawns over Ashfall Isle.`, "");
    }
    for (const c of creatures) {
      if (c.kind === "shade" && !c.dead && !c.dying) { c.dying = true; c.deathT = 1.2; c.hp = 0; }
    }
    nightActive = false;
    hauntedNightActive = false;
    playerInVillageAtNight = false;
    saveGame(false);
  }
  function onDusk() {
    sfx.bell(false);
    if (G.quest >= 6 && !G.hauntedSeen) {
      G.hauntedSeen = true;
      if (G.recruited && dist2(naila.pos.x, naila.pos.z, player.pos.x, player.pos.z) < 16) {
        showDialogue([
          { who: "Naila", text: "Wait. Did you hear a bell? …There it goes again. But there's no one at the shrine." },
          { who: "You", text: "Fog plays tricks. The valley echoes." },
          { who: "Naila", text: "It's not an echo, {name}— sorry. It's not an echo. Stay by the fire tonight." },
        ]);
      } else {
        addLog("🔔 A bell tolls somewhere in the village fog…", "ghost");
      }
    } else {
      addLog("🌆 Dusk. The fog thickens around the village…", "ghost");
      sfx.whisper();
    }
    W.state.haunted = G.bellRepaired ? 0.35 : 1;
  }
  function updateTime(dt) {
    prevHour = G.hour;
    G.hour += (dt * 24) / DAY_LENGTH;
    if (G.hour >= 24) G.hour -= 24;
    if (crossed(6)) onDawn(false);
    if (crossed(18)) onDusk();
    if (crossed(19)) {
      nightActive = true;
      if (Math.hypot(player.pos.x - VILLAGE.x, player.pos.z - VILLAGE.z) < 30) hauntedNightActive = true;
      addLog("🌙 Night falls on Ashfall. The village wakes.", "ghost");
    }
    const inVillage = Math.hypot(player.pos.x - VILLAGE.x, player.pos.z - VILLAGE.z) < 28;
    if (env && env.isNight) {
      if (inVillage) { playerInVillageAtNight = true; if (G.quest >= 6) hauntedNightActive = true; }
      whisperTimer -= dt;
      if (whisperTimer <= 0) {
        whisperTimer = 18 + Math.random() * 14;
        if (inVillage) {
          addLog(WHISPERS[Math.floor(Math.random() * WHISPERS.length)], "ghost");
          sfx.whisper();
        }
      }
    }
    // village arrival (before quest stage reaches it, hint once)
    if (!G.enteredVillageAlone && !G.recruited && Math.hypot(player.pos.x - VILLAGE.x, player.pos.z - VILLAGE.z) < 22) {
      G.enteredVillageAlone = true;
      addLog("🏚 An abandoned village. Empty streets… and somewhere east, a watchtower. A survivor may need you more.", "ghost");
    }
    // Naila discovery proximity
    if (!G.nailaFound && dist2(player.pos.x, player.pos.z, naila.pos.x, naila.pos.z) < 4) {
      interactNaila();
    }
    updateQuests();
  }

  // ---------- structures upkeep ----------
  function updateStructures(dt) {
    const nightF = env ? env.nightFactor : 0;
    let hasGarden = false;
    for (const r of structures) {
      const m = r.metadata;
      if (!m) continue;
      for (const fl of m.flames || []) {
        const f = (0.25 + nightF * 0.95) * (0.88 + 0.16 * Math.sin(animTime * 12 + fl.phase) + 0.08 * Math.sin(animTime * 27 + fl.phase * 2));
        fl.mesh.scaling.set(f, f * (1 + 0.12 * Math.sin(animTime * 19 + fl.phase)), f);
        if (fl.core) fl.core.scaling.set(f, f, f);
      }
      for (const li of m.lights || []) {
        li.intensity = nightF * (m.type === "watchfire" ? 3.4 : 2.1) * (0.85 + 0.25 * Math.sin(animTime * 11 + m.x)) + 0.12;
      }
      if (m.type === "garden") hasGarden = true;
      // campfire healing
      if (m.type === "campfire" || m.type === "watchfire") {
        if (started && !dead && dist2(player.pos.x, player.pos.z, m.x, m.z) < 3.2 && G.hp < maxHp()) {
          G.hp = Math.min(maxHp(), G.hp + dt * 2);
        }
        if (G.recruited && naila.status === "follow" && dist2(naila.pos.x, naila.pos.z, m.x, m.z) < 3.2 && naila.hp < naila.maxHp) {
          naila.hp = Math.min(naila.maxHp, naila.hp + dt * 2.5);
        }
      }
    }
    if (hasGarden && started) {
      gardenTimer += dt;
      if (gardenTimer > 20) {
        gardenTimer = 0;
        invAdd("food", 1);
        addLog("🌱 The garden yields food (+1 🍖).", "good");
        updateHUD(true);
      }
    }
  }

  // ---------- camera ----------
  function snapCameraBehind() {
    camYaw = player.facing + Math.PI;
    camPitch = 0.42; camDist = 9.5;
    const target = new Vector3(player.pos.x, player.pos.y + 2.1, player.pos.z);
    camera.position.set(
      target.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
      target.y + Math.sin(camPitch) * camDist,
      target.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
    );
    camera.setTarget(target);
  }
  let camSnap = true;
  function updateCamera(dt) {
    if (!started) {
      const a = animTime * 0.045;
      const cx = -4 + Math.cos(a) * 58, cz = 8 + Math.sin(a) * 58;
      camera.position.set(cx, 26, cz);
      camera.setTarget(new Vector3(-6, 3, 6));
      return;
    }
    const target = new Vector3(player.pos.x, player.pos.y + 2.1, player.pos.z);
    const cp = Math.cos(camPitch);
    let dx = target.x + Math.sin(camYaw) * cp * camDist;
    let dy = target.y + Math.sin(camPitch) * camDist;
    let dz = target.z + Math.cos(camYaw) * cp * camDist;
    // pull the camera in front of player structures so roofs don't swallow the view
    {
      const dirV = new Vector3(dx - target.x, dy - target.y, dz - target.z);
      const lenV = dirV.length();
      if (lenV > 0.01 && structures.length) {
        dirV.scaleInPlace(1 / lenV);
        const structSet = new Set(structures);
        const pickInfo = scene.pick(target, dirV, (mesh) => {
          let p = mesh;
          while (p) { if (structSet.has(p)) return true; p = p.parent; }
          return false;
        }, true);
        if (pickInfo && pickInfo.hit && pickInfo.distance < lenV - 0.4 && pickInfo.distance > 1.2) {
          dx = target.x + dirV.x * pickInfo.distance;
          dy = target.y + dirV.y * pickInfo.distance;
          dz = target.z + dirV.z * pickInfo.distance;
        }
      }
    }
    const minY = heightAt(dx, dz) + 0.9;
    if (dy < minY) dy = minY;
    if (camSnap) {
      camera.position.set(dx, dy, dz);
      camSnap = false;
    } else {
      const k = 1 - Math.exp(-11 * dt);
      camera.position.x += (dx - camera.position.x) * k;
      camera.position.y += (dy - camera.position.y) * k;
      camera.position.z += (dz - camera.position.z) * k;
    }
    camera.setTarget(target);
  }

  // ---------- HUD ----------
  function fmtTime() {
    const h = Math.floor(G.hour), m = Math.floor((G.hour - h) * 60);
    const icon = env && env.isNight ? "🌙" : env && env.duskFactor > 0.45 ? "🌇" : "☀️";
    return `${icon} Day ${G.day} · ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  function updateHUD(force = false) {
    el.hpFill.style.width = `${clamp((G.hp / maxHp()) * 100, 0, 100)}%`;
    el.hpText.textContent = `${Math.ceil(G.hp)}/${maxHp()}`;
    el.stamFill.style.width = `${clamp(player.stamina, 0, 100)}%`;
    el.stamText.textContent = `${Math.round(player.stamina)}`;
    el.xpFill.style.width = `${clamp((G.xp / xpNext()) * 100, 0, 100)}%`;
    el.lvlText.textContent = `Lv ${G.level}`;
    el.vignette.classList.toggle("lowhp", started && !dead && G.hp < maxHp() * 0.3);
    if (!force && hudTimer > 0) return;
    hudTimer = 0.15;
    const chips = [];
    for (const k of ["wood", "stone", "cloth", "food", "herbs", "scrap", "bandage"]) {
      if (G.inv[k] > 0) chips.push(`<span class="chip">${ITEM_ICON[k]} <b>${G.inv[k]}</b></span>`);
    }
    chips.push(`<span class="chip">${G.weapon === "emberblade" ? "🗡 Ember Blade" : G.weapon === "spear" ? "🔱 Spear" : "🪵 Club"}</span>`);
    el.invChips.innerHTML = chips.join("");
    el.foodCount.textContent = G.inv.food;
    el.bandageCount.textContent = G.inv.bandage;
    const q = QUESTS[G.quest];
    el.questTitle.textContent = q.title;
    el.questText.textContent = q.text();
    el.questProgress.textContent = q.prog();
    el.timeText.textContent = fmtTime();
    el.soulsText.textContent = `Souls on Ashfall: ${1 + (G.recruited ? 1 : 0)} · ☠ ${G.kills}`;
    el.settleText.textContent = `Settlement: ${settlementTier()} (${settlementScore()})`;
  }
  function objectivePoint() {
    switch (G.quest) {
      case 0: case 1: return WRECK;
      case 2: case 3: return NAILA_SPOT;
      case 8: return SHRINE;
      default: return VILLAGE;
    }
  }
  function drawMinimap() {
    const S = 156, scale = S / 200;
    const X = (x) => (x + 100) * scale, Y = (z) => (z + 100) * scale;
    ctx2d.clearRect(0, 0, S, S);
    ctx2d.fillStyle = "#10222b";
    ctx2d.fillRect(0, 0, S, S);
    const cell = 8;
    for (let gx = -100; gx < 100; gx += cell) {
      for (let gz = -100; gz < 100; gz += cell) {
        const h = heightAt(gx + cell / 2, gz + cell / 2);
        if (h <= 0) continue;
        const dv = Math.hypot(gx - VILLAGE.x, gz - VILLAGE.z);
        ctx2d.fillStyle = dv < 20 ? "#8b7355" : h > 8 ? "#7a7568" : h < 1.2 ? "#c2a878" : "#4d6b38";
        ctx2d.fillRect(X(gx), Y(gz), cell * scale + 1, cell * scale + 1);
      }
    }
    const dot = (x, z, color, r = 3) => { ctx2d.fillStyle = color; ctx2d.beginPath(); ctx2d.arc(X(x), Y(z), r, 0, TAU); ctx2d.fill(); };
    dot(WRECK.x, WRECK.z, "#c9a86a", 3.5);
    dot(VILLAGE.x, VILLAGE.z, "#b49ae0", 4);
    if (!G.recruited) dot(NAILA_SPOT.x, NAILA_SPOT.z, "#ff8ab0", 3.5);
    else dot(naila.pos.x, naila.pos.z, "#7fe3d4", 3);
    for (const c of creatures) {
      if (c.dead) continue;
      dot(c.root.position.x, c.root.position.z, c.kind === "shade" ? "#57e8d8" : "#e05252", 2.5);
    }
    const op = objectivePoint();
    const pulse = 5 + Math.sin(animTime * 4) * 2;
    ctx2d.strokeStyle = "#ffd166"; ctx2d.lineWidth = 2;
    ctx2d.beginPath(); ctx2d.arc(X(op.x), Y(op.z), pulse, 0, TAU); ctx2d.stroke();
    // player arrow
    ctx2d.save();
    ctx2d.translate(X(player.pos.x), Y(player.pos.z));
    ctx2d.rotate(Math.atan2(Math.sin(player.facing), -Math.cos(player.facing)));
    ctx2d.fillStyle = "#ffffff";
    ctx2d.beginPath();
    ctx2d.moveTo(0, -6); ctx2d.lineTo(4.5, 5); ctx2d.lineTo(0, 2.5); ctx2d.lineTo(-4.5, 5); ctx2d.closePath();
    ctx2d.fill();
    ctx2d.restore();
  }

  // ---------- save / load ----------
  function saveGame(show = true) {
    if (!started) return;
    try {
      const data = {
        v: 1, hp: G.hp, xp: G.xp, level: G.level, inv: G.inv, weapon: G.weapon,
        hasSpear: G.hasSpear, craftedBandage: G.craftedBandage, salvage: G.salvage,
        quest: G.quest, kills: G.kills, day: G.day, hour: G.hour,
        recruited: G.recruited, nailaFound: G.nailaFound, bellRepaired: G.bellRepaired,
        hauntedSeen: G.hauntedSeen, nightsSurvived: G.nightsSurvived,
        arrivalDone: G.arrivalDone, enteredVillageAlone: G.enteredVillageAlone,
        playerPos: [player.pos.x, player.pos.z], playerFacing: player.facing,
        nailaPos: [naila.pos.x, naila.pos.z], nailaHp: naila.hp,
        structures: structures.map((r) => ({ type: r.metadata.type, x: r.metadata.x, z: r.metadata.z, rot: r.metadata.rot })),
        harvested: W.nodes.filter((n) => !n.available).map((n) => ({ id: n.id, respawnIn: isFinite(n.respawnIn) ? Math.round(n.respawnIn) : -1 })),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      if (show) addLog("💾 Saved. Your life on Ashfall persists.", "good");
    } catch (e) { /* storage unavailable */ }
  }
  function hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  }
  function applySave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || d.v !== 1) return false;
      const f = freshState();
      G = Object.assign(f, d);
      G.inv = Object.assign(freshState().inv, d.inv || {});
      G.hp = clamp(G.hp, 1, maxHp());
      player.pos.set(d.playerPos[0], heightAt(d.playerPos[0], d.playerPos[1]), d.playerPos[1]);
      player.facing = d.playerFacing ?? 0.55;
      playerParts.root.rotation.y = player.facing;
      replaceWeapon(G.weapon || "club");
      // structures
      for (const s of d.structures || []) {
        const root = W.createStructure(s.type, s.x, s.z, s.rot);
        structures.push(root);
      }
      // harvested nodes
      for (const hn of d.harvested || []) {
        const node = W.nodes.find((n) => n.id === hn.id);
        if (node) {
          node.available = false;
          node.respawnIn = hn.respawnIn < 0 ? Infinity : hn.respawnIn;
          setNodeVisual(node, true);
        }
      }
      // naila
      naila.pos.set(d.nailaPos[0], heightAt(d.nailaPos[0], d.nailaPos[1]), d.nailaPos[1]);
      naila.hp = clamp(d.nailaHp ?? 85, 5, naila.maxHp);
      naila.facing = Math.atan2(player.pos.x - naila.pos.x, player.pos.z - naila.pos.z);
      if (G.recruited) {
        naila.status = "follow";
        nailaStaff = makeWeapon(scene, "staff");
        nailaStaff.parent = nailaParts.weaponMount;
        nailaParts.weaponMount.rotation.x = 0.35;
        marker.setEnabled(false);
      } else if (G.nailaFound) naila.status = "found";
      prevHour = G.hour;
      return true;
    } catch (e) {
      console.warn("Save load failed", e);
      return false;
    }
  }
  el.saveBtn.addEventListener("click", (e) => { e.stopPropagation(); saveGame(true); });
  // tap anywhere on the title picture to begin (mobile-friendly; button still works)
  el.titleScreen.addEventListener("pointerdown", (e) => {
    if (started) return;
    if (e.target.closest && (e.target.closest("#newGameBtn") || e.target.closest("#startBtn"))) return;
    el.startBtn.click();
  });
  el.newGameBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
    location.reload();
  });
  el.muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    muted = !muted;
    el.muteBtn.textContent = muted ? "🔇" : "🔊";
    if (masterGain) masterGain.gain.value = muted ? 0 : 0.38;
  });

  // ---------- start flow ----------
  if (hasSave()) {
    loadedSave = applySave();
    if (loadedSave) {
      el.newGameBtn.classList.remove("hidden");
      el.saveNote.classList.remove("hidden");
      el.startBtn.textContent = "▶  Return to Ashfall";
    }
  }
  // a few creatures already out there
  spawnCreature("crab", WRECK.x + 9, WRECK.z + 6).homeX = WRECK.x + 9;
  creatures[creatures.length - 1].homeZ = WRECK.z + 6;
  spawnCreature("crab", WRECK.x - 11, WRECK.z + 9).homeX = WRECK.x - 11;
  creatures[creatures.length - 1].homeZ = WRECK.z + 9;
  {
    const b1 = spawnCreature("boar", 26, 6); b1.homeX = 26; b1.homeZ = 6; b1.aggro = false;
    const b2 = spawnCreature("boar", -2, -30); b2.homeX = -2; b2.homeZ = -30; b2.aggro = false;
  }
  el.startBtn.addEventListener("click", () => {
    initAudio();
    started = true;
    el.titleScreen.classList.add("hidden");
    el.hud.classList.remove("hidden");
    camSnap = true;
    snapCameraBehind();
    updateHUD(true);
    if (loadedSave) {
      addLog("🌅 Welcome back to Ashfall Isle. Your village remembers you.", "good");
    } else {
      showDialogue([
        { who: "You", text: "…sand in my mouth. Smoke. The storm— the ship—" },
        { who: "You", text: "The Aurora is gone. Torn apart on the rocks. I'm the only one who crawled ashore…" },
        { who: "You", text: "No. Someone else loved, someone else cried out during the wreck. I heard a voice. There may be others. I have to search this island." },
      ], () => {
        addLog("🏚 Salvage the wreck first — crates and barrels on the beach. Then prepare. Then search.", "good");
      });
    }
  });

  // initial spawns safety: creatures need started=false bars hidden (handled by showBar logic)

  // ---------- main update ----------
  function update(dtRaw) {
    const dt = clamp(dtRaw, 0, 0.05);
    animTime += dt;

    // environment always animates (title backdrop too)
    if (started && !dead && !dialogue && !craftOpen) updateTime(dt);
    env = W.updateEnvironment(G.hour, started && !dead && !dialogue && !craftOpen ? dt : dt * 0.35, animTime);
    const nightF = env.nightFactor;
    // pattern-01 weather: night drizzle + random squalls drive GPU rain; dust motes drift by day
    squallT -= dt;
    if (squallT <= 0) { squallT = 55 + Math.random() * 95; squallDur = 16 + Math.random() * 26; }
    if (squallDur > 0) squallDur -= dt;
    const rainTarget = clamp(Math.max(env.nightFactor * 0.55, squallDur > 0 ? 0.9 : 0), 0, 1);
    rainAmt = lerp(rainAmt, rainTarget, clamp(dt * 0.7, 0, 1));
    W.state.rain = rainAmt;
    if (W.rain) { W.rain.emitter.set(player.pos.x, player.pos.y + 24, player.pos.z); W.rain.emitRate = rainAmt * (opts.isMobile ? 650 : 2400); }
    if (W.dust) { W.dust.emitter.set(player.pos.x, player.pos.y + 2, player.pos.z); W.dust.emitRate = (1 - rainAmt) * env.dayFactor * (opts.isMobile ? 14 : 36); }
    if (torchLight) torchLight.intensity = nightF * 2.4 * (0.85 + 0.25 * Math.sin(animTime * 12.3));
    if (shrineLight) {
      const flick = 0.8 + 0.35 * Math.sin(animTime * 7.1) * Math.sin(animTime * 3.3);
      shrineLight.intensity = nightF * (0.9 + W.state.haunted * 2.6) * flick + (G.bellRepaired ? nightF * 1.5 : 0);
    }
    // haunted ambience target
    const hauntedTarget = G.bellRepaired ? 0.3 : (G.hauntedSeen ? 1 : 0.35);
    W.state.haunted = lerp(W.state.haunted, hauntedTarget, clamp(dt * 0.6, 0, 1));
    // bell swing (world also idles it; ours wins when ringing)
    if (W.bellPivot) {
      if (bellRingT > 0) {
        bellRingT -= dt;
        W.bellPivot.rotation.x = Math.sin(animTime * 8) * 0.5 * Math.min(1, bellRingT);
        W.bellPivot.rotation.z = Math.cos(animTime * 6.3) * 0.18 * Math.min(1, bellRingT);
      }
    }

    if (!started) {
      // idle life behind the title
      nailaParts.armL.rotation.x = 0.25 + Math.sin(animTime * 1.1) * 0.05;
      nailaParts.legL.rotation.x = -1.35; nailaParts.legR.rotation.x = -1.15;
      marker.position.y = naila.pos.y + 3.9 + Math.sin(animTime * 2) * 0.18;
      marker.rotation.y += dt * 1.5;
      updateCamera(dt);
      return;
    }

    const frozen = dead || !!dialogue || craftOpen;
    if (!frozen) {
      updatePlayer(dt);
      updateNaila(dt);
      updateCreatures(dt);
      updateSpawning(dt);
      updateNodes(dt);
      // distance-cull tiny decor (berries/herbs) far from player — pattern-01 LOD budget
      cullT -= dt;
      if (cullT <= 0) {
        cullT = 0.45;
        for (const node of W.nodes) {
          if (node.kind !== "bush" && node.kind !== "herb") continue;
          const near = dist2(player.pos.x, player.pos.z, node.x, node.z) < 75;
          const parts = node.kind === "bush" ? node.parts.berries : node.parts.flowers;
          if (parts) for (const m of parts) m.isVisible = near && node.available;
        }
      }
    } else {
      // still animate Naila breathing/pose subtly while frozen dialogue? keep frozen poses.
      if (naila.status === "waiting") {
        nailaParts.armL.rotation.x = 0.25 + Math.sin(animTime * 1.1) * 0.05;
      }
    }
    updateStructures(dt);
    computeInteract();

    // marker follow
    if (marker.isEnabled()) {
      marker.position.set(naila.pos.x, naila.pos.y + 3.9 + Math.sin(animTime * 2) * 0.18, naila.pos.z);
      marker.rotation.y += dt * 1.8;
    }

    // birdsong by day
    if (!frozen && env && env.dayFactor > 0.6) {
      birdTimer -= dt;
      if (birdTimer <= 0) { birdTimer = 4 + Math.random() * 7; if (Math.random() < 0.6) sfx.bird(); }
    }

    updateCamera(dt);

    hudTimer -= dt;
    updateHUD(false);
    mapTimer -= dt;
    if (mapTimer <= 0) { mapTimer = 0.16; drawMinimap(); }

    // autosave
    saveTimer += dt;
    if (saveTimer > 15) { saveTimer = 0; saveGame(false); }

    // village-crossing & quest checks that depend on position
    if (!frozen) updateQuests();
  }

  updateHUD(true);
  gainXp(0, true);
  // expose a tiny debug handle for playtest scripts
  window.AshfallGame = {
    state: () => G,
    playerPos: () => ({ x: player.pos.x, z: player.pos.z, y: player.pos.y }),
    creatures: () => creatures.map((c) => c.kind),
    naila: () => ({ status: naila.status, x: naila.pos.x, z: naila.pos.z, hp: naila.hp }),
    debug: {
      teleport(x, z) { player.pos.x = x; player.pos.z = z; player.jumpY = 0; player.velY = 0; camSnap = true; },
      give(k, n) { invAdd(k, n); updateHUD(true); },
      setHour(h) { G.hour = h; prevHour = h; },
      setTime(h, prev) { G.hour = h; prevHour = prev === undefined ? h : prev; },
      teleportNaila(x, z) { naila.pos.x = x; naila.pos.z = z; },
      interact() { doInteract(); },
      advance() { advanceDialogue(); },
      craft(id) { const r = RECIPES.find((x) => x.id === id); if (r) craftRecipe(r); },
      hurt(n) { damagePlayer(n, { x: player.pos.x + 1, z: player.pos.z }); },
      eat: () => eatFood(),
      bandage: () => useBandage(),
      attack: () => tryAttack(),
      structures: () => structures.length,
      nodes: () => W.nodes.filter((n) => n.available).length,
      targets: () => creatures.filter((c) => !c.dead && !c.dying).map((c) => ({ kind: c.kind, x: c.root.position.x, z: c.root.position.z, hp: Math.round(c.hp) })),
    },
  };
  return { update, save: () => saveGame(false) };
}
