import { formatQty } from "@/lib/format";
import type {
  DemandForecastModel,
  ForecastInput,
  ForecastUrgency,
  ProductForecastResult,
} from "./types";

const WEIGHT_OR_VOLUME_UNITS = new Set(["kg", "g", "l", "ml"]);

function roundOrderQuantity(rawQty: number, unit: string): number {
  if (rawQty <= 0) return 0;
  if (WEIGHT_OR_VOLUME_UNITS.has(unit.toLowerCase())) {
    return Math.ceil(rawQty * 2) / 2;
  }
  return Math.ceil(rawQty);
}

export const movingAverageForecastModel: DemandForecastModel = {
  name: "Simple Moving Average",

  forecastProduct(input: ForecastInput): ProductForecastResult {
    const { product, dailyHistory, lookbackDays, targetCoverDays } = input;
    const safeDays = Math.max(1, lookbackDays);
    const safeCover = Math.max(1, targetCoverDays);

    const totalSoldInWindow = dailyHistory.reduce(
      (sum, point) => sum + Math.max(0, Number(point.quantity) || 0),
      0
    );

    const avgDailyDemand =
      Math.round((totalSoldInWindow / safeDays) * 100) / 100;

    const currentStock = Math.max(0, Number(product.stock_qty) || 0);
    const lowThreshold = Math.max(0, Number(product.low_stock_threshold) || 0);

    const daysOfCover =
      avgDailyDemand > 0
        ? Math.round((currentStock / avgDailyDemand) * 10) / 10
        : null;

    // Ensure at least low_stock_threshold + buffer or targetCoverDays of demand
    const demandTarget = avgDailyDemand * safeCover;
    const thresholdTarget =
      currentStock <= lowThreshold ? Math.max(lowThreshold * 2, 1) : 0;
    const targetStock = Math.max(demandTarget, thresholdTarget);

    const rawNeeded = Math.max(0, targetStock - currentStock);
    const suggestedReorderQty = roundOrderQuantity(rawNeeded, product.unit);
    const estimatedCost =
      Math.round(suggestedReorderQty * Number(product.buy_price) * 100) / 100;

    let urgency: ForecastUrgency = "ok";
    if (
      currentStock <= 0 ||
      currentStock <= lowThreshold ||
      (daysOfCover !== null && daysOfCover <= 2)
    ) {
      urgency = "critical";
    } else if (
      suggestedReorderQty > 0 ||
      (daysOfCover !== null && daysOfCover <= safeCover)
    ) {
      urgency = "soon";
    }

    let explanation: string;
    if (avgDailyDemand > 0) {
      explanation = `Sold ${formatQty(totalSoldInWindow)} ${product.unit} in ${safeDays}d (~${formatQty(avgDailyDemand)}/day). ${
        daysOfCover === 0
          ? "Out of stock."
          : `~${daysOfCover}d cover left.`
      }`;
    } else if (currentStock <= lowThreshold) {
      explanation = `Stock (${formatQty(currentStock)} ${product.unit}) is at or below alert threshold (${formatQty(lowThreshold)}).`;
    } else {
      explanation = `No sales in last ${safeDays}d; current stock is sufficient.`;
    }

    return {
      product,
      modelName: this.name,
      totalSoldInWindow: Math.round(totalSoldInWindow * 1000) / 1000,
      avgDailyDemand,
      daysOfCover,
      suggestedReorderQty,
      estimatedCost,
      urgency,
      explanation,
    };
  },
};
