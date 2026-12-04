/**
 * Contratos TypeScript alineados exactamente con los esquemas Pydantic v2 de FinTrack API.
 */

export type TransactionType = "income" | "expense";

export interface User {
  id: number;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface UserCreate {
  email: string;
  password: string;
}

export interface UserLogin {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Category {
  id: number;
  name: string;
  user_id: number;
}

export interface CategoryCreate {
  name: string;
}

export interface CategoryUpdate {
  name: string;
}

export interface Transaction {
  id: number;
  amount: string; // Decimal serializado por FastAPI/Pydantic v2 ("1250.00")
  type: TransactionType;
  description: string | null;
  date: string; // ISO 8601 UTC
  category_id: number;
  user_id: number;
}

export interface TransactionCreate {
  amount: string;
  type: TransactionType;
  description?: string | null;
  date?: string;
  category_id: number;
}

export interface TransactionUpdate {
  amount?: string;
  type?: TransactionType;
  description?: string | null;
  date?: string;
  category_id?: number;
}

export interface TransactionFilters {
  type?: TransactionType;
  category_id?: number;
  start_date?: string;
  end_date?: string;
}

export interface CategoryBreakdown {
  category_name: string;
  total_amount: string;
}

export interface ReportSummary {
  total_income: string;
  total_expense: string;
  balance: string;
  expenses_by_category: CategoryBreakdown[];
  incomes_by_category: CategoryBreakdown[];
}

export type DateRangePreset =
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "all"
  | "custom";

export interface CategoryVisualMeta {
  color: string;
  intendedType: "income" | "expense" | "both";
}

export interface UserPreferences {
  displayName: string;
  defaultPeriod: DateRangePreset;
  compactTables: boolean;
  categoryMeta: Record<number, CategoryVisualMeta>;
}
