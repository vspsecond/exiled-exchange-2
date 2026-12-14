// Exile Lens: the priced rows of a Runeshape Tome page, for the list in the
// price check and the price tags next to the rows on the page
import { computed } from "vue";
import type { IpcEventPayload } from "@ipc/types";
import { usePoeninja } from "@/web/background/Prices";
import { readPageRewards, rewardPriceQuery } from "./page-rewards";

export type OcrPage = IpcEventPayload<"MAIN->CLIENT::ocr-text">;

export function useRewardRows(page: () => OcrPage) {
  const { findPriceByQuery, autoCurrency, initialLoading } = usePoeninja();

  const rewards = computed(() =>
    readPageRewards(page().lines ?? [], page().cursor),
  );

  return computed(() => {
    // the prices may still be loading: shown once they arrive
    const pending = initialLoading();
    const rows = rewards.value.map((reward) => {
      const query = rewardPriceQuery(reward);
      const unit = query ? findPriceByQuery(query)?.primaryValue : undefined;
      const totalDiv = unit != null ? unit * reward.count : undefined;
      return {
        count: reward.count,
        // the data's name, or what the page says ("... (Level 12)")
        name:
          reward.item && reward.level == null ? reward.item.name : reward.name,
        icon: reward.item?.icon,
        line: reward.line,
        totalDiv,
        total: totalDiv != null ? autoCurrency(totalDiv) : undefined,
        pending,
        best: false,
      };
    });
    const priced = rows.filter((row) => row.totalDiv != null);
    if (priced.length > 1) {
      priced.reduce((a, b) => (b.totalDiv! > a.totalDiv! ? b : a)).best = true;
    }
    return rows;
  });
}
