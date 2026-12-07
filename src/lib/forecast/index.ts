import { getISTDateString, getISTLookbackStartISO } from "@/lib/date";
import type { Product, SaleItem } from "@/types/database";
import { movingAverageForecastModel } from "./moving-average";
import type {
  DailyDemandPoint,
  DemandForecastModel,
  ForecastUrgency,
  ProductForecastResult,
} from "./types";

export type {
  DailyDemandPoint,
  DemandForecastModel,
  ForecastInput,
  ForecastUrgency,
  ProductForecastResult,
} from "./types";

/**
 * Active demand forecasting model.
 * Replace this assignment to swap in a different forecasting algorithm.
 */
export const activeForecastModel: DemandForecastModel =
  movingAverageForecastModel;

const URGENCY_RANK: Record<ForecastUrgency, number> = {
  critical: 0,
  soon: 1,
  ok: 2,
};

export function buildReorderForecasts(
  products: Product[],
  saleItems: Pick<SaleItem, "product_id" | "quantity" | "created_at">[],
  options: {
    lookbackDays: number;
    targetCoverDays: number;
    now?: Date;
    model?: DemandForecastModel;
  }
): ProductForecastResult[] {
  const {
    lookbackDays,
    targetCoverDays,
    now = new Date(),
    model = activeForecastModel,
  } = options;

  const cutoffMs = new Date(getISTLookbackStartISO(lookbackDays, now)).getTime();

  // Group sale quantities by product_id -> IST date
  const historyByProduct = new Map<string, Map<string, number>>();
  for (const item of saleItems) {
    if (!item.product_id) continue;
    const itemMs = new Date(item.created_at).getTime();
    if (itemMs < cutoffMs) continue;

    const istDate = getISTDateString(new Date(itemMs));
    let dateMap = historyByProduct.get(item.product_id);
    if (!dateMap) {
      dateMap = new Map<string, number>();
      historyByProduct.set(item.product_id, dateMap);
    }

    dateMap.set(
      istDate,
      (dateMap.get(istDate) ?? 0) + (Number(item.quantity) || 0)
    );
  }

  const results = products
    .filter((p) => p.is_active)
    .map((product) => {
      const dateMap = historyByProduct.get(product.id);
      const dailyHistory: DailyDemandPoint[] = dateMap
        ? Array.from(dateMap.entries()).map(([date, quantity]) => ({
            date,
            quantity,
          }))
        : [];

      return model.forecastProduct({
        product,
        dailyHistory,
        lookbackDays,
        targetCoverDays,
      });
    });

  return results.sort((a, b) => {
    const rankDiff = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
    if (rankDiff !== 0) return rankDiff;
    if (b.suggestedReorderQty !== a.suggestedReorderQty) {
      return b.suggestedReorderQty - a.suggestedReorderQty;
    }
    return a.product.name.localeCompare(b.product.name);
  });
}
