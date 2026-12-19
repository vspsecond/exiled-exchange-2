import { computed, shallowRef, readonly, watch } from "vue";
import { createGlobalState } from "@vueuse/core";
import { AppConfig, poeWebApi } from "@/web/Config";
import { readTradeJson } from "@/web/price-check/trade/TradeSiteError";
import { Host } from "./IPC";
import { useNotices } from "./notices";

// pc-ggg, pc-garena
const PERMANENT = ["Standard", "Hardcore", "標準模式", "專家模式"];

interface TradeLeague {
  id: string;
  text: string;
}

interface League {
  id: string;
  isPopular: boolean;
  text: string;
}

export const useLeagues = createGlobalState(() => {
  const isLoading = shallowRef(false);
  const error = shallowRef<string | null>(null);
  const tradeLeagues = shallowRef<League[]>([]);

  const selectedId = computed<string | undefined>({
    get() {
      return tradeLeagues.value.length ? AppConfig().leagueId : undefined;
    },
    set(id) {
      AppConfig().leagueId = id;
    },
  });

  const selected = computed(() => {
    const { leagueId } = AppConfig();
    if (!tradeLeagues.value || !leagueId) return undefined;
    const listed = tradeLeagues.value.find((league) => league.id === leagueId);
    return {
      id: leagueId,
      realm: AppConfig().realm,
      isPopular: !isPrivateLeague(leagueId) && Boolean(listed?.isPopular),
    };
  });

  async function load() {
    isLoading.value = true;
    error.value = null;

    try {
      // TODO: swap back to /api/leagues?realm=poe2 when available (allows detection of Hardcore leagues)
      const response = await Host.proxy(
        `${poeWebApi()}/api/trade2/data/leagues`,
      );
      const leagues = await readTradeJson<{ result: TradeLeague[] }>(response);
      tradeLeagues.value = leagues.result.map((league) => {
        return { id: league.id, isPopular: true, text: league.text };
      });

      const leagueIsAlive = tradeLeagues.value.some(
        (league) => league.id === selectedId.value,
      );
      if (!leagueIsAlive && !isPrivateLeague(selectedId.value ?? "")) {
        const endedId = selectedId.value;
        const picked = pickLeague(tradeLeagues.value, endedId);
        if (!picked) throw new Error("The trade site lists no leagues");
        selectedId.value = picked.id;
        // every price changes with it: say so, except on the first start
        if (endedId) useNotices().notify("league_changed", endedId, picked.id);
      }
    } catch (e) {
      error.value = (e as Error).message;
    } finally {
      isLoading.value = false;
    }
  }

  // The trade site changes with the language and the preferred site. This
  // can run before the config is loaded; the first load is OverlayWindow's.
  watch(
    () => AppConfig() && poeWebApi(),
    (_, prev) => {
      if (prev) load();
    },
  );

  return {
    isLoading,
    error,
    selectedId,
    selected,
    list: readonly(tradeLeagues),
    load,
  };
});

/**
 * The league to use when the previous one is gone: the challenge league of the
 * same kind (hardcore or not), else the permanent one. The trade site has
 * listed the challenge league third, and since 1.0 first: find it by what it
 * is not.
 */
export function pickLeague<T extends { id: string }>(
  leagues: readonly T[],
  endedId: string | undefined,
): T | undefined {
  const isHardcore = (id: string) => id.startsWith("HC ");
  const wasHardcore = isHardcore(endedId ?? "");
  return (
    leagues.find(
      ({ id }) =>
        !PERMANENT.includes(id) &&
        !isPrivateLeague(id) &&
        isHardcore(id) === wasHardcore,
    ) ??
    leagues.find(({ id }) => id === (wasHardcore ? "Hardcore" : "Standard")) ??
    leagues[0]
  );
}

function isPrivateLeague(id: string) {
  if (id.includes("Ruthless")) {
    return true;
  }
  return /\(PL\d+\)$/.test(id);
}
