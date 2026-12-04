import { apiRequest } from "@/lib/api-client";
import type { User, UserCreate, UserLogin } from "@/types/api";

export const authService = {
  async login(credentials: UserLogin): Promise<{ user: User }> {
    return apiRequest<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
  },

  async register(payload: UserCreate): Promise<{ user: User }> {
    return apiRequest<{ user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: payload.email,
        password: payload.password,
      }),
    });
  },

  async getCurrentUser(): Promise<User> {
    return apiRequest<User>("/api/auth/me", {
      method: "GET",
    });
  },

  async logout(): Promise<void> {
    await apiRequest<{ status: string }>("/api/auth/logout", {
      method: "POST",
    });
  },

  async changePassword(payload: {
    current_password: string;
    new_password: string;
  }): Promise<{ message: string }> {
    return apiRequest<{ message: string }>("/api/proxy/auth/password", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>("/api/proxy/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(payload: {
    token: string;
    new_password: string;
  }): Promise<{ message: string }> {
    return apiRequest<{ message: string }>("/api/proxy/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
