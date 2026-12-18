"use client";

import api from "./api";
import { AxiosError } from "axios";

function handleError(e: unknown): never {
  const err = e as AxiosError;
  const data = err.response?.data;
  if (data) {
    const parsed = typeof data === "string" ? JSON.parse(data) : data;
    const msg = parsed.detail || parsed.error || parsed.message || Object.values(parsed).flat().join(", ") || "An unexpected error occurred";
    throw new Error(msg);
  }
  throw new Error("An unexpected error occurred");
}

// ── Campaigns CRUD ──

type CampaignFilter = {
  status: string;
  event_type: CampaignEventType;
  is_public: boolean;
  is_active: boolean;
  donor_id: string;
  min_goal_amount: string;
  max_goal_amount: string;
  min_progress_percentage: number;
  created_after: string;
  created_before: string;
  end_after: string;
  end_before: string;
  search: string;
  ordering: string;
  page: number;
  page_size: number;
};

export const listCampaigns = async (params?: Partial<CampaignFilter>) => {
  try {
    const { data } = await api.get<PaginationResponse<CampaignList>>(
      "/api/campaigns/",
      { params },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getCampaign = async (id: string, access_token?: string) => {
  try {
    const { data } = await api.get<CampaignDetail>(`/api/campaigns/${id}/`, {
      headers: access_token ? { Authorization: `Bearer ${access_token}` } : {},
    });
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getCampaignStaffDetail = async (id: string, access_token: string) => {
  try {
    const { data } = await api.get<CampaignStaffReview>(
      `/api/campaigns/${id}/staff-detail/`,
      { headers: { Authorization: `Bearer ${access_token}` } },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const createCampaign = async (access_token: string, data: FormData) => {
  try {
    const { data: campaign } = await api.post<Campaign>(
      "/api/campaigns/",
      data,
      {
        headers: {
          Authorization: `Bearer ${access_token}`,
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return campaign;
  } catch (e) {
    handleError(e);
  }
};

export const updateCampaign = async (
  id: string,
  access_token: string,
  data: FormData,
) => {
  try {
    const { data: campaign } = await api.patch<Campaign>(
      `/api/campaigns/${id}/`,
      data,
      {
        headers: {
          Authorization: `Bearer ${access_token}`,
          "Content-Type": "multipart/form-data",
        },
      },
    );
    return campaign;
  } catch (e) {
    handleError(e);
  }
};

export const deleteCampaign = async (id: string, access_token: string) => {
  try {
    const { data } = await api.delete(`/api/campaigns/${id}/`, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    return data;
  } catch (e) {
    handleError(e);
  }
};

// ── Campaign Special Endpoints ──

export const getMyCampaigns = async (access_token: string) => {
  try {
    const { data } = await api.get<CampaignList[]>(
      "/api/campaigns/my-campaigns/",
      {
        headers: { Authorization: `Bearer ${access_token}` },
      },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getAvailableBalances = async (
  access_token: string,
  params: { min_amount: number; page_size?: number; page?: number },
) => {
  try {
    const { data } = await api.get<PaginationResponse<CampaignBalance>>(
      "/api/campaigns/available-balances/",
      {
        params,
        headers: { Authorization: `Bearer ${access_token}` },
      },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getCampaignLeaderboard = async (
  params?: Partial<{ page: number; page_size: number; ordering: string }>,
) => {
  try {
    const { data } = await api.get<
      PaginationResponse<CampaignLeaderboardEntry>
    >("/api/campaigns/leaderboard/", { params });
    return data;
  } catch (e) {
    handleError(e);
  }
};

// ── Donations ──

export const donateToCampaign = async (
  campaignId: string,
  data: DonationCreatePayload,
  access_token?: string,
) => {
  try {
    const { data: donation } = await api.post<{
      payment_link: string;
      recurring_resume_token?: string;
    }>(
      `/api/campaigns/${campaignId}/donate/`,
      data,
      access_token
        ? { headers: { Authorization: `Bearer ${access_token}` } }
        : {},
    );
    return donation;
  } catch (e) {
    handleError(e);
  }
};

export const claimRecurringDonation = async (
  resume_token: string,
  access_token: string,
) => {
  try {
    const { data } = await api.post<{
      status: string;
      frequency: "WEEKLY" | "MONTHLY";
      next_payment_at: string;
    }>(
      "/api/campaigns/recurring-donations/claim/",
      { resume_token },
      { headers: { Authorization: `Bearer ${access_token}` } },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const cancelRecurringDonation = async (token: string) => {
  try {
    const { data } = await api.post<{ status: string }>(
      "/api/campaigns/recurring-donations/cancel/",
      { token },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const donateToCommunity = async (
  data: CommunityDonationCreatePayload,
  access_token?: string,
) => {
  try {
    const { data: donation } = await api.post<{ payment_link: string }>(
      "/api/campaigns/community-donations/",
      data,
      access_token
        ? { headers: { Authorization: `Bearer ${access_token}` } }
        : {},
    );
    return donation;
  } catch (e) {
    handleError(e);
  }
};

export const getIndividualDonationReceipt = async (receipt: string) => {
  const { data } = await api.post<{ status: "pending" | "success" | "failed" }>(
    "/api/campaigns/individual-donations/receipt/",
    { receipt },
  );
  return data.status;
};

export const getCommunityDonationSummary = async (community: string) => {
  try {
    const { data } = await api.get<CommunityDonationSummary>(
      `/api/campaigns/community-donations/${encodeURIComponent(community)}/summary/`,
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const listCampaignDonations = async (
  campaignId: string,
  params?: Record<string, string>,
  access_token?: string,
) => {
  try {
    const { data } = await api.get<PaginationResponse<Donation>>(
      `/api/campaigns/${campaignId}/donations/`,
      {
        params,
        headers: access_token
          ? { Authorization: `Bearer ${access_token}` }
          : {},
      },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getCampaignDonation = async (campaignId: string, id: string) => {
  try {
    const { data } = await api.get<Donation>(
      `/api/campaigns/${campaignId}/donations/${id}/`,
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const listAllDonations = async (params?: Record<string, string>) => {
  try {
    const { data } = await api.get("/api/campaigns/donations/", { params });
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getMyDonations = async (access_token: string) => {
  try {
    const { data } = await api.get<PaginationResponse<Donation>>(
      "/api/campaigns/donations/my-donations/",
      {
        headers: { Authorization: `Bearer ${access_token}` },
      },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getDonation = async (id: string) => {
  try {
    const { data } = await api.get<Donation>(`/api/campaigns/donations/${id}/`);
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const getCampaignDonationChart = async (
  campaignId: string,
  period: DonationChartPeriod = "30d",
) => {
  try {
    const { data } = await api.get<DonationChartData>(
      `/api/campaigns/${campaignId}/donations/chart/`,
      { params: { period } },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

// ── Platform Stats ──

export const getPlatformStats = async () => {
  try {
    const { data } = await api.get<{
      lives_supported: number;
      active_campaigns: number;
      total_raised: string;
    }>("/api/platform-stats/");
    return data;
  } catch (e) {
    handleError(e);
  }
};

// ── Campaign Analytics ──

export const trackCampaignView = async (
  campaignId: string,
  source: CampaignViewSource,
  referrer?: string,
) => {
  try {
    const { data } = await api.post<{ total_views: number; unique_views: number }>(
      `/api/campaigns/${campaignId}/track-view/`,
      { source, referrer: referrer || "" },
    );
    return data;
  } catch (e) {
    // Fire-and-forget — never block the page
    return null;
  }
};

export const getCampaignAnalytics = async (
  campaignId: string,
  accessToken: string,
  params?: {
    period?: CampaignAnalyticsPeriod;
    start_date?: string;
    end_date?: string;
    source?: CampaignViewSource;
  },
) => {
  try {
    const { data } = await api.get<CampaignAnalytics>(
      `/api/campaigns/${campaignId}/analytics/`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        params,
      },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

// ── Beneficiary Verification Review (Staff-only) ──

export const listPendingVerifications = async (
  accessToken: string,
  params?: { mine?: boolean; unassigned?: boolean; page?: number; page_size?: number },
) => {
  try {
    const { data } = await api.get<PaginationResponse<CampaignStaffReview>>(
      "/api/campaigns/reviews/pending-verification/",
      {
        params,
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const assignReviewer = async (
  campaignId: string,
  accessToken: string,
  socialWorkerId?: string,
) => {
  try {
    const body: Record<string, string> = {};
    if (socialWorkerId) body.social_worker_id = socialWorkerId;
    const { data } = await api.post<CampaignStaffReview>(
      `/api/campaigns/reviews/${campaignId}/assign-reviewer/`,
      body,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const verifyBeneficiary = async (
  campaignId: string,
  linkedBeneficiaryId: string,
  accessToken: string,
) => {
  try {
    const { data } = await api.post<CampaignStaffReview>(
      `/api/campaigns/reviews/${campaignId}/verify-beneficiary/`,
      { linked_beneficiary_id: linkedBeneficiaryId },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};

export const rejectVerification = async (
  campaignId: string,
  reason: string,
  accessToken: string,
) => {
  try {
    const { data } = await api.post<CampaignStaffReview>(
      `/api/campaigns/reviews/${campaignId}/reject-verification/`,
      { reason },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    return data;
  } catch (e) {
    handleError(e);
  }
};
