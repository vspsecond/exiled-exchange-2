import type { Anchor, Widget } from "../overlay/widgets.js";
import type { TradeRequest } from "../price-check/trade/pathofexile-trade";

export interface SavedSearch {
  id: number;
  name: string;
  /** the selected stats, for the player to tell searches apart */
  details: string;
  league: string;
  body: TradeRequest;
  /** the last check of this search; missing until the first one */
  last?: SearchPrice;
  /** the price before the last check, when it was another one */
  previous?: string;
}

export interface SearchPrice {
  /** like "3 divine"; null when nothing was listed */
  price: string | null;
  total: number;
  /** ms since 1970 */
  time: number;
}

export interface SavedSearchesWidget extends Widget {
  anchor: Anchor;
  entries: SavedSearch[];
}
