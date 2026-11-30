// Embervale — crafting: five recipes, each with a cost, a home (belt or ground),
// and the small rules that make gathering answer a danger.
import { RECIPES } from './config.js';
import { hasItems, spendItems, addItem } from './player.js';
import { dist } from './random.js';
import { addFloat } from './world.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

/** Why this recipe cannot be crafted right now, or null when it can. */
export function recipeBlocked(state, recipe) {
  const { player, world } = state;
  if (!hasItems(player, recipe.cost)) return 'Not enough materials';
  if (recipe.needsFire) {
    const near = world.structures.some((s) => s.kind === 'campfire' && dist(player.x, player.y, s.x, s.y) < 200);
    if (!near) return 'Needs a campfire nearby';
  }
  return null;
}

/** Craft a belt item (torch, spear, stew) at once; placed items go through placeStructure. */
export function craftBelt(state, recipe, audio) {
  const { player, world } = state;
  const blocked = recipeBlocked(state, recipe);
  if (blocked) return blocked;
  spendItems(player, recipe.cost);
  if (recipe.id === 'torch') {
    player.hasTorch = true;
    player.torchLit = true;
    addFloat(world, player.x, player.y - 30, 'Torch lit', '#ffd27a');
  } else if (recipe.id === 'spear') {
    player.hasSpear = true;
    addFloat(world, player.x, player.y - 30, 'Spear ready — click to thrust', '#ffd27a');
  } else if (recipe.id === 'meal') {
    player.hunger = Math.min(100, player.hunger + 55);
    player.health = Math.min(100, player.health + 8);
    addFloat(world, player.x, player.y - 30, '+55 Hunger', '#ff9d5c');
  }
  audio.craft();
  return null;
}

/** Put a campfire or shelter on the ground at (x, y). */
export function placeStructure(state, recipe, x, y, audio) {
  const { player, world } = state;
  const blocked = recipeBlocked(state, recipe);
  if (blocked) return blocked;
  spendItems(player, recipe.cost);
  const kind = recipe.id === 'campfire' ? 'campfire' : 'shelter';
  world.structures.push({ kind, x, y, lit: kind === 'campfire', built: Date.now() });
  player.built += 1;
  addFloat(world, x, y - 34, kind === 'campfire' ? 'Campfire built' : 'Shelter built', '#ffd27a');
  audio.build();
  return null;
}

/** Pick up a dropped hide when the player walks over it. */
export function collectDrops(state, audio) {
  const { player, world } = state;
  for (let i = world.drops.length - 1; i >= 0; i -= 1) {
    const d = world.drops[i];
    d.life -= 1 / 60;
    if (d.life <= 0) { world.drops.splice(i, 1); continue; }
    if (dist(player.x, player.y, d.x, d.y) < 34) {
      addItem(player, d.id, d.n);
      addFloat(world, d.x, d.y - 20, `+${d.n} Wolf Hide`, '#d8c49a');
      world.drops.splice(i, 1);
      audio.pickup();
    }
  }
}
