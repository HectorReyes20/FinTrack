import { apiRequest } from "@/lib/api-client";
import type { ReportSummary } from "@/types/api";

export interface ReportFilterParams {
  start_date?: string;
  end_date?: string;
}

export const reportService = {
  async getSummary(filters: ReportFilterParams = {}): Promise<ReportSummary> {
    const params = new URLSearchParams();
    if (filters.start_date) params.set("start_date", filters.start_date);
    if (filters.end_date) params.set("end_date", filters.end_date);

    const qs = params.toString();
    const url = qs
      ? `/api/proxy/reports/summary?${qs}`
      : "/api/proxy/reports/summary";

    return apiRequest<ReportSummary>(url, {
      method: "GET",
    });
  },
};
