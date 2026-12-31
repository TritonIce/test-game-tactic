// Shared inventory, equipment slots, and trade condition helpers.
const INVENTORY_SLOT_ORDER = [
  ["rightArm", "Right arm"], ["leftArm", "Left arm"],
  ["head", "Head"], ["face", "Face mask"], ["shirt", "Shirt"], ["pants", "Pants"],
  ["shoes", "Shoes"], ["gloves", "Gloves"], ["backpack", "Backpack"]
];

function initializeUnitInventory(unit) {
  if (!unit) return null;
  if (!Array.isArray(unit.loot)) unit.loot = [];
  if (!unit.inventory) unit.inventory = {};
  unit.inventory.slots = {
    rightArm: null, leftArm: null, head: null, face: null, shirt: null,
    pants: null, shoes: null, gloves: null, backpack: null,
    ...(unit.inventory.slots || {})
  };
  unit.inventory.items = unit.loot;
  if (!unit.inventory.initialized) {
    unit.inventory.initialized = true;
    for (const item of unit.loot) equipInventoryItem(unit, item, { replace: false });
  }
  return unit.inventory;
}

function getInventoryCategory(item) {
  if (item?.category) return item.category;
  const tags = new Set(item?.tags || []);
  if (tags.has("weapon")) return "weapon";
  if (tags.has("shield")) return "shield";
  if (tags.has("material")) return "material";
  if (tags.has("equipment")) return "equipment";
  return "misc";
}

function getItemEquipSlot(item) {
  if (item?.equipSlot) return item.equipSlot;
  return ["weapon", "shield"].includes(getInventoryCategory(item)) ? "hand" : null;
}

function getInventorySlotItem(unit, slot) {
  const inventory = initializeUnitInventory(unit);
  const serial = inventory?.slots?.[slot];
  return serial ? unit.loot.find((item) => item.serial === serial) || null : null;
}

function getEquippedItems(unit) {
  const inventory = initializeUnitInventory(unit);
  if (!inventory) return [];
  const serials = [...new Set(Object.values(inventory.slots).filter(Boolean))];
  return serials.map((serial) => unit.loot.find((item) => item.serial === serial)).filter(Boolean);
}

function getEquippedCombatItems(unit) {
  return getEquippedItems(unit).filter((item) => ["weapon", "shield"].includes(getInventoryCategory(item)));
}

function hasRadiationMask(unit) {
  return getEquippedItems(unit).some((item) => (item.tags || []).includes("antiRadiation"));
}

function isInventoryItemEquipped(unit, item) {
  const inventory = initializeUnitInventory(unit);
  return !!inventory && Object.values(inventory.slots).includes(item.serial);
}

function clearInventoryItemFromSlots(unit, serial) {
  const inventory = initializeUnitInventory(unit);
  if (!inventory) return;
  for (const slot of Object.keys(inventory.slots)) {
    if (inventory.slots[slot] === serial) inventory.slots[slot] = null;
  }
}

function equipInventoryItem(unit, item, options = {}) {
  const inventory = initializeUnitInventory(unit);
  if (!inventory || !item || !unit.loot.some((owned) => owned.serial === item.serial)) return false;
  const replace = !!options.replace;
  const slot = getItemEquipSlot(item);
  if (!slot) return false;
  const slots = inventory.slots;

  if (slot === "hand") {
    if (item.handedness === "2H") {
      const occupied = [...new Set([slots.rightArm, slots.leftArm].filter(Boolean))];
      if (occupied.length && !replace) return false;
      occupied.forEach((serial) => clearInventoryItemFromSlots(unit, serial));
      slots.rightArm = item.serial;
      slots.leftArm = item.serial;
      return true;
    }

    let hand = options.handSlot && ["rightArm", "leftArm"].includes(options.handSlot) ? options.handSlot : null;
    if (!hand) hand = slots.rightArm ? (slots.leftArm ? null : "leftArm") : "rightArm";
    if (!hand) {
      if (!replace) return false;
      hand = "rightArm";
    }
    const previous = slots[hand];
    if (previous && previous !== item.serial) {
      if (!replace) return false;
      clearInventoryItemFromSlots(unit, previous);
    }
    const otherHand = hand === "rightArm" ? "leftArm" : "rightArm";
    if (slots[otherHand] === item.serial) slots[otherHand] = null;
    slots[hand] = item.serial;
    return true;
  }

  if (!Object.prototype.hasOwnProperty.call(slots, slot)) return false;
  const previous = slots[slot];
  if (previous && previous !== item.serial && !replace) return false;
  if (previous && previous !== item.serial) clearInventoryItemFromSlots(unit, previous);
  slots[slot] = item.serial;
  return true;
}

function addInventoryItemToUnit(unit, item, options = {}) {
  const inventory = initializeUnitInventory(unit);
  if (!inventory || !item) return false;
  if (unit.loot.some((owned) => owned.serial === item.serial)) return false;
  unit.loot.push(item);
  inventory.items = unit.loot;
  item.holder = unit.id;
  if (options.locationType) item.locationType = options.locationType;
  else if (item.locationType !== "TRADE") item.locationType = "INVENTORY";
  if (item.locationType === "INVENTORY") item.containerId = null;
  if (options.autoEquip !== false) equipInventoryItem(unit, item, { replace: false });
  return true;
}

function removeInventoryItemFromUnit(unit, serial) {
  const inventory = initializeUnitInventory(unit);
  if (!inventory) return null;
  const index = unit.loot.findIndex((item) => item.serial === serial);
  if (index < 0) return null;
  const [item] = unit.loot.splice(index, 1);
  clearInventoryItemFromSlots(unit, serial);
  inventory.items = unit.loot;
  return item;
}

function getTradeConditionAdjustment(item) {
  if (!item || !["weapon", "shield"].includes(getInventoryCategory(item)) || !Number.isFinite(item.condition)) return 0;
  if (item.condition >= 70) return 5;
  if (item.condition <= 50) return -3;
  return 0;
}

function equipPlayerItem(serial) {
  const item = state.player.loot.find((candidate) => candidate.serial === serial);
  if (!item) return;
  if (!equipInventoryItem(state.player, item, { replace: true })) {
    logPlayer(`Could not equip ${item.name} in that slot.`, "effect");
  } else {
    logPlayer(`🧰 Equipped ${item.name}.`, "effect");
  }
  renderAll();
}

function unequipPlayerSlot(slot) {
  const item = getInventorySlotItem(state.player, slot);
  if (!item) return;
  clearInventoryItemFromSlots(state.player, item.serial);
  logPlayer(`🧰 Unequipped ${item.name}.`, "effect");
  renderAll();
}

function renderUnitInventory(unit, elementId) {
  const root = document.getElementById(elementId);
  if (!root || !unit) return;
  const inventory = initializeUnitInventory(unit);
  const signature = JSON.stringify({
    unit: unit.id,
    slots: inventory.slots,
    items: unit.loot.map((item) => [item.serial, item.name, item.category, item.equipSlot, item.handedness, item.weight, item.value, item.condition])
  });
  if (root.dataset.inventorySignature === signature) return;
  const slots = INVENTORY_SLOT_ORDER.map(([slot, label]) => {
    const item = getInventorySlotItem(unit, slot);
    const value = item ? `${item.name}${item.handedness ? ` · ${item.handedness}` : ""}` : "Empty";
    const control = item && unit.id === "P"
      ? `<button class="inventory-slot-action" onclick="unequipPlayerSlot('${slot}')">Unequip</button>`
      : "";
    return `<div class="inventory-slot"><b>${label}</b><span title="${item?.serial || ""}">${value}</span>${control}</div>`;
  }).join("");
  const items = unit.loot.length
    ? unit.loot.map((item) => {
        const category = getInventoryCategory(item);
        const equipped = isInventoryItemEquipped(unit, item);
        const detail = `${category}${item.handedness ? ` · ${item.handedness}` : ""} · ${item.weight ?? 0} wt · value ${item.value ?? 0}`;
        const canEquip = !!getItemEquipSlot(item) && !equipped && unit.id === "P";
        return `<div class="inventory-item"><span><b>${item.name}</b><small>${detail}${item.condition != null && ["weapon", "shield"].includes(category) ? ` · ${item.condition}%` : ""}</small></span>${canEquip ? `<button class="inventory-slot-action" onclick="equipPlayerItem('${item.serial}')">Equip</button>` : `<small>${equipped ? "Equipped" : "Carried"}</small>`}</div>`;
      }).join("")
    : `<div class="inventory-empty">No items carried.</div>`;
  root.innerHTML = `<div class="inventory-slot-grid">${slots}</div><div class="inventory-items-title">Carried items (${unit.loot.length})</div><div class="inventory-item-list">${items}</div>`;
  root.dataset.inventorySignature = signature;
}
