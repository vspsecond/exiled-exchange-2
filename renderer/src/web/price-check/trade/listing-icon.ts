import { shallowReactive } from "vue";
import type { BaseType } from "@/assets/data";

// Exile Lens: items our data does not know yet (a new league's uniques and
// bases, found through the trade site's item list) have no icon, so the
// price check showed the placeholder. The listings of the same price check
// carry the item's real picture: show that one. No extra request.

const learned = shallowReactive(new Map<string, string>());

export function hasIcon(icon: string | undefined): icon is string {
  return icon != null && icon !== "" && icon !== "%NOT_FOUND%";
}

function key(info: BaseType) {
  return `${info.namespace}:${info.refName}`;
}

interface ListingLook {
  title: string[];
  icon?: { url: string };
}

/** Takes the picture of the first listing that is this very item (its name
 * or type line equals the item's name, so a category search never lends
 * another base's art). */
export function rememberListingIcon(
  info: BaseType,
  listings: Array<ListingLook | undefined>,
) {
  if (hasIcon(info.icon) || learned.has(key(info))) return;
  for (const listing of listings) {
    if (listing?.title.includes(info.name) && hasIcon(listing.icon?.url)) {
      learned.set(key(info), listing.icon!.url);
      return;
    }
  }
}

export function itemIcon(info: BaseType): string {
  return hasIcon(info.icon) ? info.icon : (learned.get(key(info)) ?? info.icon);
}
