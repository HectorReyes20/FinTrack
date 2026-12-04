import { apiRequest } from "@/lib/api-client";
import type {
  Category,
  CategoryCreate,
  CategoryUpdate,
} from "@/types/api";

export const categoryService = {
  async list(): Promise<Category[]> {
    return apiRequest<Category[]>("/api/proxy/categories", {
      method: "GET",
    });
  },

  async getById(id: number): Promise<Category> {
    return apiRequest<Category>(`/api/proxy/categories/${id}`, {
      method: "GET",
    });
  },

  async create(payload: CategoryCreate): Promise<Category> {
    return apiRequest<Category>("/api/proxy/categories", {
      method: "POST",
      body: JSON.stringify({ name: payload.name.trim() }),
    });
  },

  async update(id: number, payload: CategoryUpdate): Promise<Category> {
    return apiRequest<Category>(`/api/proxy/categories/${id}`, {
      method: "PUT",
      body: JSON.stringify({ name: payload.name.trim() }),
    });
  },

  async remove(id: number): Promise<void> {
    return apiRequest<void>(`/api/proxy/categories/${id}`, {
      method: "DELETE",
    });
  },
};
