import type { Anchor, Widget } from "../overlay/widgets.js";

export interface MapTimerWidget extends Widget {
  anchor: Anchor;
  /** reads the game's log file; the timer is on the screen with `wmWants` */
  enabled: boolean;
  /** the player dragged it somewhere else */
  moved: boolean;
}

/** Left of the mana globe, above the skills. The game scales its interface
 * with the height of the window only. */
export function defaultAnchor(size: { width: number; height: number }): Anchor {
  return {
    pos: "bc",
    x: Math.max(50, 100 - (32.6 * size.height) / size.width),
    y: 85.5,
  };
}
