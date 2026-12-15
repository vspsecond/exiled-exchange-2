// Exile Lens: the Runeshape Tome's lists of rewards, from the game data
// (remnants.json, which upstream updates with the game). A page of the tome
// shows the combinations with one rune at one place, the longest first: its
// rows are rewards of one list, in the list's order, though a page may leave
// some out (the rewards of other area levels). So the rows read clearly tell
// which rewards can stand in a row the OCR read badly.

export interface BookReward {
  // the reward's English name, as the item data's refName
  refName: string;
  count: number;
  // "Currency", "Gems", "Runes", "Alloys" or "Uniques"
  cat: string;
}

/** One list per rune and place: every reward its page may show, in order. */
export type TomeBook = BookReward[][];

/**
 * How the Russian game writes the rewards that the item data does not know
 * (from poe2db.tw/ru). The unique rows ("Уникальный пояс") are told apart by
 * their word instead (`UNIQUE_ROW`).
 */
export const ITEMLESS_NAMES: Record<string, string[]> = {
  "Medved's Boon": ["Дар Медведю"],
  "Olroth's Boon": ["Дар Олроту"],
  "Uhtred's Boon": ["Дар Утреду"],
  "Vorana's Boon": ["Дар Воране"],
};

interface RemnantsData {
  recipes: Record<string, number[]>;
  rewards: Array<{ refReward: string; count: number; cat: string }>;
}

export function toBook(data: RemnantsData): TomeBook {
  // "Rune|place|length": the list up to the longest combinations holds the
  // lists up to shorter ones
  const longest = new Map<string, { length: number; rewards: number[] }>();
  for (const [key, rewards] of Object.entries(data.recipes)) {
    const [rune, place, length] = key.split("|");
    const known = longest.get(`${rune}|${place}`);
    if (!known || Number(length) > known.length) {
      longest.set(`${rune}|${place}`, { length: Number(length), rewards });
    }
  }
  return [...longest.values()].map(({ rewards }) =>
    rewards.flatMap((idx) => {
      const reward = data.rewards[idx];
      return reward
        ? [{ refName: reward.refReward, count: reward.count, cat: reward.cat }]
        : [];
    }),
  );
}

let loading: Promise<TomeBook | undefined> | undefined;

/** The book, loaded once; undefined when the data is missing. */
export function loadTomeBook(): Promise<TomeBook | undefined> {
  loading ??= fetch(`${import.meta.env.BASE_URL}data/remnants.json`)
    .then((res) => (res.ok ? (res.json() as Promise<RemnantsData>) : undefined))
    .then((data) => (data ? toBook(data) : undefined))
    .catch(() => undefined);
  return loading;
}
