import { Host } from "@/web/background/IPC";
import { AppConfig } from "@/web/Config";
import { ItemRarity, ParsedItem, parseClipboard } from "@/parser";
import { ItemCheckWidget } from "./widget";
import { ItemCategory } from "@/parser/meta";

const POEDB_LANGS = {
  "en": "us",
  "ru": "ru",
  "cmn-Hant": "tw",
  "ko": "kr",
  "ja": "jp",
  "de": "de",
  "es": "sp",
  "pt": "pt",
  "fr": "fr",
  "th": "th",
};

const POE2DB_CONVERSIONS = new Map([
  // One handed
  [ItemCategory.Claw, "Claws"],
  [ItemCategory.Dagger, "Daggers"],
  [ItemCategory.Wand, "Wands"],
  [ItemCategory.OneHandedSword, "One_Hand_Swords"],
  [ItemCategory.OneHandedAxe, "One_Hand_Axes"],
  [ItemCategory.OneHandedMace, "One_Hand_Maces"],
  [ItemCategory.Sceptre, "Sceptres"],
  [ItemCategory.Spear, "Spears"],
  [ItemCategory.Flail, "Flails"],
  [ItemCategory.Trap, "Traps"],
  // Two handed
  [ItemCategory.Bow, "Bows"],
  [ItemCategory.Staff, "Staves"],
  [ItemCategory.TwoHandedSword, "Two_Hand_Swords"],
  [ItemCategory.TwoHandedAxe, "Two_Hand_Axes"],
  [ItemCategory.TwoHandedMace, "Two_Hand_Maces"],
  [ItemCategory.Warstaff, "Quarterstaves"],
  [ItemCategory.Crossbow, "Crossbows"],
  [ItemCategory.Talisman, "Talismans"],
  // Jewelery
  [ItemCategory.Amulet, "Amulets"],
  [ItemCategory.Ring, "Rings"],
  [ItemCategory.Belt, "Belts"],
  // Armours
  [ItemCategory.BodyArmour, "Body_Armours"],
  [ItemCategory.Helmet, "Helmets"],
  [ItemCategory.Gloves, "Gloves"],
  [ItemCategory.Boots, "Boots"],
  // offhand
  [ItemCategory.Quiver, "Quivers"],
  [ItemCategory.TowerShield, "Tower_Shields"],
  [ItemCategory.Targe, "Targes"],
  [ItemCategory.CrestShield, "Crest_Shields"],
  [ItemCategory.Focus, "Foci"],
  [ItemCategory.Buckler, "Bucklers"],
  // Jewels
  ["Ruby", "Ruby"],
  ["Emerald", "Emerald"],
  ["Sapphire", "Sapphire"],
  ["Time-Lost Ruby", "Time-Lost_Ruby"],
  ["Time-Lost Emerald", "Time-Lost_Emerald"],
  ["Time-Lost Sapphire", "Time-Lost_Sapphire"],
  // Flasks
  ["Life Flask", "Life_Flasks"],
  ["Mana Flask", "Mana_Flasks"],
  ["Charm", "Charms"],
  // Relics
  ["Urn Relic", "Urn_Relic"],
  ["Amphora Relic", "Amphora_Relic"],
  ["Vase Relic", "Vase_Relic"],
  ["Seal Relic", "Seal_Relic"],
  ["Coffer Relic", "Coffer_Relic"],
  ["Tapestry Relic", "Tapestry_Relic"],
  ["Incense Relic", "Incense_Relic"],
  // Tablet
  ["Abyss Tablet", "Abyss_Tablet"],
  ["Breach Tablet", "Breach_Tablet"],
  ["Delirium Tablet", "Delirium_Tablet"],
  ["Expedition Tablet", "Expedition_Tablet"],
  ["Irradiated Tablet", "Irradiated_Tablet"],
  ["Overseer Tablet", "Overseer_Tablet"],
  ["Ritual Tablet", "Ritual_Tablet"],
  ["Temple Tablet", "Temple_Tablet"],
  // Waystones
  ["Waystones(Low)", "Waystones_low_tier"],
  ["Waystones(Mid)", "Waystones_mid_tier"],
  ["Waystones(Top)", "Waystones_top_tier"],
]);

export function registerActions() {
  Host.onEvent("MAIN->CLIENT::item-text", (e) => {
    if (
      ![
        "open-wiki",
        "open-craft-of-exile",
        "open-poedb",
        "search-similar",
        "search-same-priced",
        "open-filterblade",
      ].includes(e.target)
    ) {
      return;
    }
    const parsed = parseClipboard(e.clipboard);
    if (!parsed.isOk()) return;

    if (e.target === "open-wiki") {
      openWiki(parsed.value);
    } else if (e.target === "open-craft-of-exile") {
      openCoE(parsed.value);
    } else if (e.target === "open-poedb") {
      openPoedb(parsed.value);
    } else if (e.target === "search-similar") {
      findSimilarItems(parsed.value);
    } else if (e.target === "search-same-priced") {
      findSamePricedItems(parsed.value);
    } else if (e.target === "open-filterblade") {
      openFilterBlade(parsed.value);
    }
  });
}

export function openWiki(item: ParsedItem) {
  // Exile Lens: the wiki has one page for all levels of an uncut gem
  const page = item.info.refName.replace(/^(Uncut .+) \(.+\)$/, "$1");
  window.open(`https://www.poe2wiki.net/wiki/${page}`);
}
export function openPoedb(item: ParsedItem) {
  const path = getPoe2dbPath(item);
  window.open(`https://poe2db.tw/${POEDB_LANGS[AppConfig().language]}/${path}`);
}
export function openCoE(item: ParsedItem) {
  const encodedClipboard = encodeURIComponent(item.rawText);
  // Exile Lens: lite has no alpha options, so always the regular site
  const useBeta = false;
  window.open(
    `https://${useBeta ? "beta." : ""}craftofexile.com/?game=poe2&eimport=${encodedClipboard}`,
  );
}

export function openFilterBlade(item: ParsedItem) {
  const encodedClipboard = encodeURIComponent(item.rawText);
  window.open(
    `https://filterblade.xyz/?game=Poe2&importItem=${encodedClipboard}`,
  );
}

export function findSimilarItems(item: ParsedItem) {
  const text = JSON.stringify(item.info.name);
  Host.sendEvent({
    name: "CLIENT->MAIN::user-action",
    payload: { action: "stash-search", text },
  });
}

export function findSamePricedItems(item: ParsedItem) {
  if (!item.note) return;
  const note = item.note ? JSON.stringify(item.note) : "";
  const name = JSON.stringify(item.info.name);
  const useName =
    AppConfig<ItemCheckWidget>("item-check")!.samePricedType === "both";

  const text =
    useName && note.length + name.length < 51 ? `${note}${name}` : note;

  Host.sendEvent({
    name: "CLIENT->MAIN::user-action",
    payload: { action: "stash-search", text },
  });
}

function encodePoe2dbUri(text: string) {
  return (
    text
      .replaceAll(/ /g, "_")
      .replaceAll(/'/g, "")
      // Exile Lens: the site does not find pages with these as they are
      .replace(/[():]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)
  );
}

function getPoe2dbPath(item: ParsedItem) {
  const category = item.category;
  const refName = item.info.refName;
  if (!category) return;

  if (item.rarity === ItemRarity.Unique) {
    return encodePoe2dbUri(refName);
  }

  if (POE2DB_CONVERSIONS.has(refName)) {
    return POE2DB_CONVERSIONS.get(refName)! + "#ModifiersCalc";
  }
  // Exile Lens: one page for each colour of waystones
  if (category === ItemCategory.Map && item.mapTier) {
    const color =
      item.mapTier <= 5 ? "Low" : item.mapTier <= 10 ? "Mid" : "Top";
    return POE2DB_CONVERSIONS.get(`Waystones(${color})`)! + "#ModifiersCalc";
  }
  // if we don't have a known modifiers page for an item category
  if (!POE2DB_CONVERSIONS.has(category)) {
    return encodePoe2dbUri(refName);
  }

  let path = POE2DB_CONVERSIONS.get(category)!;
  if (
    // Exile Lens: only these have a page for each kind of armour
    [
      ItemCategory.BodyArmour,
      ItemCategory.Boots,
      ItemCategory.Gloves,
      ItemCategory.Helmet,
    ].includes(category)
  ) {
    if (item.armourAR) {
      path += "_str";
    }
    if (item.armourEV) {
      path += "_dex";
    }
    if (item.armourES) {
      path += "_int";
    }
  }

  return path + "#ModifiersCalc";
}

// Disable since this is export for tests
// eslint-disable-next-line @typescript-eslint/naming-convention
export const __testExports = {
  encodePoe2dbUri,
};
