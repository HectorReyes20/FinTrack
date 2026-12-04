import { apiRequest } from "@/lib/api-client";
import type {
  Transaction,
  TransactionCreate,
  TransactionFilters,
  TransactionUpdate,
} from "@/types/api";

export const transactionService = {
  async list(filters: TransactionFilters = {}): Promise<Transaction[]> {
    const params = new URLSearchParams();
    if (filters.type) params.set("type", filters.type);
    if (filters.category_id) params.set("category_id", String(filters.category_id));
    if (filters.start_date) params.set("start_date", filters.start_date);
    if (filters.end_date) params.set("end_date", filters.end_date);

    const qs = params.toString();
    const url = qs
      ? `/api/proxy/transactions?${qs}`
      : "/api/proxy/transactions";

    return apiRequest<Transaction[]>(url, {
      method: "GET",
    });
  },

  async getById(id: number): Promise<Transaction> {
    return apiRequest<Transaction>(`/api/proxy/transactions/${id}`, {
      method: "GET",
    });
  },

  async create(payload: TransactionCreate): Promise<Transaction> {
    return apiRequest<Transaction>("/api/proxy/transactions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async update(id: number, payload: TransactionUpdate): Promise<Transaction> {
    return apiRequest<Transaction>(`/api/proxy/transactions/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async remove(id: number): Promise<void> {
    return apiRequest<void>(`/api/proxy/transactions/${id}`, {
      method: "DELETE",
    });
  },
};
