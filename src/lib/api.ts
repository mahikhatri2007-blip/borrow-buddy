import type {
  AdminAuditRecord,
  AppNotification,
  BorrowTransaction,
  CampusItem,
  DisputeReason,
  DisputeRecord,
  ItemCategory,
  ItemCondition,
  MessageItem,
  PlatformStats,
  PriceEstimateInfo,
  StudentPrivateProfile,
  StudentPublicProfile,
} from '../types/borrowbuddy';

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      aiUnavailable?: boolean;
      status?: number;
    };
    err.aiUnavailable = Boolean(data.aiUnavailable);
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const api = {
  getDemoStudents: () =>
    request<{ students: StudentPublicProfile[] }>('/api/demo/students'),

  demoLogin: (userId: string) =>
    request<{ token: string; user: StudentPrivateProfile }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  register: (payload: {
    fullName: string;
    collegeEmail: string;
    studentId: string;
    password: string;
    confirmPassword: string;
    department: string;
    graduationYear: string;
    avatarUrl?: string;
  }) =>
    request<{ token: string; user: StudentPrivateProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (collegeEmail: string, password: string) =>
    request<{ token: string; user: StudentPrivateProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ collegeEmail, password }),
    }),

  verifyEmail: (token: string, code: string) =>
    request<{ user: StudentPrivateProfile }>(
      '/api/auth/verify-email',
      { method: 'POST', body: JSON.stringify({ code }) },
      token
    ),

  forgotPassword: (collegeEmail: string) =>
    request<{ message: string; previewResetCode?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ collegeEmail }),
    }),

  resetPassword: (collegeEmail: string, code: string, newPassword: string) =>
    request<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ collegeEmail, code, newPassword }),
    }),

  logout: (token: string | null) =>
    request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token),

  getItems: (params?: {
    category?: string;
    q?: string;
    condition?: string;
    available?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'All') qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    if (params?.condition && params.condition !== 'All') qs.set('condition', params.condition);
    if (params?.available && params.available !== 'All') qs.set('available', params.available);
    const queryStr = qs.toString();
    return request<{ items: CampusItem[]; maxActiveBorrowLimit: number }>(
      `/api/items${queryStr ? `?${queryStr}` : ''}`
    );
  },

  getItemDetail: (id: string) =>
    request<{
      item: CampusItem;
      ownerProfile: StudentPublicProfile | null;
      ownerLendingCount: number;
      activeBookings: { startDate: string; expectedReturnDate: string; status: string }[];
    }>(`/api/items/${encodeURIComponent(id)}`),

  getStudentPublicProfile: (token: string, studentId: string) =>
    request<{
      profile: StudentPublicProfile;
      recentHistory: {
        id: string;
        itemName: string;
        itemCategory: ItemCategory;
        startDate: string;
        expectedReturnDate: string;
        actualReturnDate?: string;
        status: string;
        isDemo: boolean;
      }[];
    }>(`/api/students/${encodeURIComponent(studentId)}/public`, {}, token),

  recognizeItemWithAI: (
    token: string,
    payload: { imageBase64: string; condition: ItemCondition; ageHint?: string }
  ) =>
    request<{
      isSupportedCategory: boolean;
      unsupportedReason: string;
      category: ItemCategory | null;
      suggestedTitle: string;
      brand: string;
      model: string;
      suggestedDescription: string;
      priceEstimate: PriceEstimateInfo;
    }>('/api/ai/recognize-item', { method: 'POST', body: JSON.stringify(payload) }, token),

  createItem: (
    token: string,
    payload: {
      title: string;
      category: ItemCategory;
      brand: string;
      model: string;
      description: string;
      condition: ItemCondition;
      isAvailable: boolean;
      preferredDuration: string;
      additionalInstructions: string;
      imageUrl: string;
      optionalInvoiceName?: string;
      priceEstimate: PriceEstimateInfo;
    }
  ) =>
    request<{ item: CampusItem }>(
      '/api/items',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateItem: (
    token: string,
    id: string,
    payload: Partial<{
      title: string;
      category: ItemCategory;
      brand: string;
      model: string;
      description: string;
      condition: ItemCondition;
      isAvailable: boolean;
      preferredDuration: string;
      additionalInstructions: string;
      priceEstimate: Partial<PriceEstimateInfo>;
    }>
  ) =>
    request<{ item: CampusItem }>(
      `/api/items/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  deleteItem: (token: string, id: string) =>
    request<{ ok: boolean }>(
      `/api/items/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  getDashboard: (token: string) =>
    request<{
      user: StudentPrivateProfile;
      myItems: CampusItem[];
      myBorrowings: BorrowTransaction[];
      incomingRequests: BorrowTransaction[];
      myLendings: BorrowTransaction[];
      notifications: AppNotification[];
      disputes: DisputeRecord[];
      messages: MessageItem[];
      maxActiveBorrowLimit: number;
      activeBorrowCount: number;
    }>('/api/dashboard', {}, token),

  createBorrowRequest: (
    token: string,
    payload: {
      itemId: string;
      startDate: string;
      expectedReturnDate: string;
      purpose: string;
      optionalMessage?: string;
      agreedReplacementValueInr: number | null;
      replacementPolicyAccepted: boolean;
      borrowerConfirmed: boolean;
    }
  ) =>
    request<{ transaction: BorrowTransaction }>(
      '/api/borrow-requests',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  respondBorrowRequest: (
    token: string,
    txId: string,
    decision: 'accept' | 'reject',
    ownerConfirmedAgreement: boolean
  ) =>
    request<{ transaction: BorrowTransaction }>(
      `/api/borrow-requests/${encodeURIComponent(txId)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, ownerConfirmedAgreement }),
      },
      token
    ),

  markReturned: (token: string, txId: string) =>
    request<{ transaction: BorrowTransaction }>(
      `/api/transactions/${encodeURIComponent(txId)}/mark-returned`,
      { method: 'POST' },
      token
    ),

  confirmReturn: (
    token: string,
    txId: string,
    payload: { rating?: number; feedback?: string }
  ) =>
    request<{ transaction: BorrowTransaction }>(
      `/api/transactions/${encodeURIComponent(txId)}/confirm-return`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  submitDispute: (
    token: string,
    payload: {
      transactionId: string;
      reason: DisputeReason;
      description: string;
      evidence?: string;
    }
  ) =>
    request<{ dispute: DisputeRecord }>(
      '/api/disputes',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  respondDispute: (
    token: string,
    disputeId: string,
    payload: { explanation: string; evidence?: string }
  ) =>
    request<{ dispute: DisputeRecord }>(
      `/api/disputes/${encodeURIComponent(disputeId)}/respond`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  escalateDispute: (token: string, disputeId: string) =>
    request<{ dispute: DisputeRecord }>(
      `/api/disputes/${encodeURIComponent(disputeId)}/escalate`,
      { method: 'POST' },
      token
    ),

  sendMessage: (
    token: string,
    payload: { itemId: string; recipientId: string; body: string }
  ) =>
    request<{ message: MessageItem }>(
      '/api/messages',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  markNotificationsRead: (token: string, notificationId?: string) =>
    request<{ ok: boolean }>(
      '/api/notifications/mark-read',
      { method: 'POST', body: JSON.stringify({ notificationId }) },
      token
    ),

  getAdminAuthStatus: () =>
    request<{ requiresClaim: boolean; envConfigured: boolean }>('/api/admin/auth-status'),

  claimAdmin: (passcode: string) =>
    request<{ token: string }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  loginAdmin: (passcode: string) =>
    request<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  getAdminOverview: (adminToken: string) =>
    request<{
      stats: PlatformStats;
      students: StudentPrivateProfile[];
      items: CampusItem[];
      transactions: BorrowTransaction[];
      disputes: DisputeRecord[];
      auditLogs: AdminAuditRecord[];
    }>('/api/admin/overview', {}, adminToken),

  adminUpdateStudentStatus: (
    adminToken: string,
    studentId: string,
    verificationStatus: 'Verified' | 'Pending Verification' | 'Restricted'
  ) =>
    request<{ student: StudentPrivateProfile }>(
      `/api/admin/students/${encodeURIComponent(studentId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ verificationStatus }) },
      adminToken
    ),

  adminDeleteItem: (adminToken: string, itemId: string) =>
    request<{ ok: boolean }>(
      `/api/admin/items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
      adminToken
    ),

  adminResolveDispute: (
    adminToken: string,
    disputeId: string,
    payload: {
      status: 'Resolved' | 'Referred to College Grievance Authority';
      resolutionSummary: string;
      compensationOption:
        | 'Equivalent Replacement Item'
        | 'Mutually Agreed Compensation'
        | 'No Compensation Required';
    }
  ) =>
    request<{ dispute: DisputeRecord }>(
      `/api/admin/disputes/${encodeURIComponent(disputeId)}/resolve`,
      { method: 'POST', body: JSON.stringify(payload) },
      adminToken
    ),

  adminUpdateConfig: (adminToken: string, maxActiveBorrowLimit: number) =>
    request<{ maxActiveBorrowLimit: number }>(
      '/api/admin/config',
      { method: 'PATCH', body: JSON.stringify({ maxActiveBorrowLimit }) },
      adminToken
    ),
};
