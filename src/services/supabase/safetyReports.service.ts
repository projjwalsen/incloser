import type { SafetyReportCategory } from "../../constants/safetyReportCategories";
import { requireSupabase } from "../../lib/supabase";
import { useAuthStore } from "../../store/authStore";

export type SubmitSafetyReportResult = {
  reportId: string;
  publicReference: string;
  status: "open" | "in_review" | "resolved" | "escalated" | "dismissed";
  priority: "standard" | "high" | "critical";
  createdAt: string;
};

export type SubmitSafetyReportInput = {
  category: SafetyReportCategory;
  description: string;
  reportedUserId?: string | null;
  reportedContentId?: string | null;
  reportedContentType?: string | null;
  attachmentReference?: string | null;
};

function mapRpcError(message: string): string {
  if (message.includes("invalid_session")) {
    return "Your session expired. Sign in again and retry.";
  }
  if (message.includes("rate_limited")) {
    return "Too many reports in a short time. Please wait and try again.";
  }
  if (message.includes("description_too_short")) {
    return "Please provide at least 10 characters describing the concern.";
  }
  if (message.includes("cannot_report_self")) {
    return "You cannot report your own account.";
  }
  if (message.includes("invalid_category")) {
    return "Please choose a valid report category.";
  }
  return "Unable to submit the report right now. Please try again.";
}

export async function submitSafetyReport(
  input: SubmitSafetyReportInput
): Promise<SubmitSafetyReportResult> {
  const accessToken = useAuthStore.getState().session?.accessToken;
  if (!accessToken) {
    throw new Error("Sign in is required to submit a safety report.");
  }

  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("submit_safety_report", {
    p_access_token: accessToken,
    p_category: input.category,
    p_description: input.description.trim(),
    p_reported_user_id: input.reportedUserId ?? null,
    p_reported_content_id: input.reportedContentId ?? null,
    p_reported_content_type: input.reportedContentType ?? null,
    p_attachment_reference: input.attachmentReference ?? null,
  });

  if (error) {
    throw new Error(mapRpcError(error.message));
  }

  const row = data as Record<string, unknown> | null;
  if (!row?.publicReference || !row?.reportId) {
    throw new Error("Unexpected response from server. Please try again.");
  }

  return {
    reportId: String(row.reportId),
    publicReference: String(row.publicReference),
    status: (row.status as SubmitSafetyReportResult["status"]) ?? "open",
    priority: (row.priority as SubmitSafetyReportResult["priority"]) ?? "standard",
    createdAt: String(row.createdAt ?? new Date().toISOString()),
  };
}