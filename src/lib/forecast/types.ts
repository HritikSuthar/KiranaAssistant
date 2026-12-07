import type { Product } from "@/types/database";

export type ForecastUrgency = "critical" | "soon" | "ok";

export interface DailyDemandPoint {
  date: string; // YYYY-MM-DD (IST)
  quantity: number;
}

export interface ForecastInput {
  product: Product;
  dailyHistory: DailyDemandPoint[];
  lookbackDays: number;
  targetCoverDays: number;
}

export interface ProductForecastResult {
  product: Product;
  modelName: string;
  totalSoldInWindow: number;
  avgDailyDemand: number;
  daysOfCover: number | null;
  suggestedReorderQty: number;
  estimatedCost: number;
  urgency: ForecastUrgency;
  explanation: string;
}

/**
 * Contract for per-product demand forecasting.
 * Swap `activeForecastModel` in `src/lib/forecast/index.ts` to upgrade
 * from simple moving average to weighted, seasonal, or ML models.
 */
export interface DemandForecastModel {
  readonly name: string;
  forecastProduct(input: ForecastInput): ProductForecastResult;
}
