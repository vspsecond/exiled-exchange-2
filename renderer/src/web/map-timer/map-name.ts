import type { MapRun } from "@ipc/types";
import { useI18nNs } from "@/web/i18n";

/** The name the game's log gave the map. */
export function useMapName() {
  const { t } = useI18nNs("map_timer");
  return (run: Pick<MapRun, "id" | "name">) => {
    if (run.name) return run.name;
    if (run.id === "Labyrinth") return t(":labyrinth");
    // "MapWorldsCoralRuins" -> "Coral Ruins"
    return run.id
      .replace(/^Map(Worlds)?/, "")
      .replace(/_/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .trim();
  };
}
