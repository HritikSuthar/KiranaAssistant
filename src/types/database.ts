export type PaymentType = "cash" | "udhaar";
export type LedgerEntryType = "credit_given" | "payment_received";
export type MessageType = "bill" | "pending_statement" | "purchased_items";
export type MessageLanguage = "en" | "hi";

export interface Shop {
  id: string;
  owner_id: string;
  name: string;
  owner_name: string | null;
  phone: string | null;
  city: string | null;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  shop_id: string;
  name: string;
  unit: string;
  buy_price: number;
  sell_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Sale {
  id: string;
  shop_id: string;
  customer_id: string | null;
  payment_type: PaymentType;
  total_amount: number;
  notes: string | null;
  public_token: string;
  created_at: string;
}

export interface SaleItem {
  id: string;
  shop_id: string;
  sale_id: string;
  product_id: string | null;
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  shop_id: string;
  customer_id: string;
  sale_id: string | null;
  entry_type: LedgerEntryType;
  amount: number;
  note: string | null;
  created_at: string;
}

export interface MessageLog {
  id: string;
  shop_id: string;
  customer_id: string;
  sale_id: string | null;
  message_type: MessageType;
  language: MessageLanguage;
  channel: string;
  created_at: string;
}

export interface PublicBillItem {
  product_name: string;
  unit: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface PublicBillData {
  bill_id: string;
  shop_name: string;
  shop_city: string | null;
  shop_phone: string | null;
  payment_type: PaymentType;
  total_amount: number;
  created_at: string;
  items: PublicBillItem[];
}
