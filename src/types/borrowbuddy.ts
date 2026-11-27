export const ALLOWED_CATEGORIES = [
  'Charger',
  'Umbrella',
  'Notes',
  'Lab Coat',
  'Calculator',
] as const;

export type ItemCategory = (typeof ALLOWED_CATEGORIES)[number];

export const ITEM_CONDITIONS = [
  'Brand New',
  'Like New',
  'Good',
  'Used',
] as const;

export type ItemCondition = (typeof ITEM_CONDITIONS)[number];

export const DISPUTE_REASONS = [
  'Item Not Returned',
  'Item Lost',
  'Item Damaged',
  'Incorrect Product Description',
  'Incorrect Price Estimate',
  'False Compensation Demand',
  'Other Borrowing Issues',
] as const;

export type DisputeReason = (typeof DISPUTE_REASONS)[number];

export type VerificationStatus = 'Verified' | 'Pending Verification' | 'Restricted';

export type TrustStandingLabel =
  | 'Good Standing'
  | 'Pending Return'
  | 'Overdue'
  | 'New User'
  | 'Disputed';

export type PriceStatusLabel =
  | 'AI Estimated'
  | 'Manually Entered'
  | 'Price Not Available'
  | 'Low Confidence';

export interface TrustStats {
  totalBorrowed: number;
  successfullyReturned: number;
  returnedOnTime: number;
  returnedLate: number;
  currentlyPending: number;
  overdueItems: number;
  unresolvedDisputes: number;
  completedTransactions: number;
  averageRating: number | null;
  ratingCount: number;
  standingLabel: TrustStandingLabel;
  reliabilityPercent: number | null;
}

export interface StudentPublicProfile {
  id: string;
  fullName: string;
  department: string;
  graduationYear: string;
  avatarUrl?: string;
  verificationStatus: VerificationStatus;
  isDemo: boolean;
  trustStats: TrustStats;
  recentFeedback: {
    id: string;
    rating: number;
    comment: string;
    reviewerName: string;
    createdAt: string;
  }[];
}

export interface StudentPrivateProfile extends StudentPublicProfile {
  collegeEmail: string;
  studentId: string;
  emailVerified: boolean;
  verificationCodePreview?: string;
  createdAt: string;
}

export interface PriceEstimateInfo {
  detectedProduct: string;
  brand: string;
  model: string;
  estimatedValueInr: number | null;
  priceSource: string;
  lastPriceCheckDate: string;
  confidenceLevel: 'High' | 'Medium' | 'Low' | 'Unavailable';
  statusLabel: PriceStatusLabel;
  reasoning?: string;
}

export interface CampusItem {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerVerified: boolean;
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
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BorrowStatus =
  | 'Requested'
  | 'Rejected'
  | 'Active'
  | 'Return Pending Confirmation'
  | 'Returned'
  | 'Overdue'
  | 'Disputed'
  | 'Cancelled';

export interface BorrowingAgreement {
  itemId: string;
  itemName: string;
  itemImageUrl: string;
  conditionBeforeBorrowing: ItemCondition;
  brand: string;
  model: string;
  estimatedReplacementValueInr: number | null;
  agreedReplacementValueInr: number | null;
  startDate: string;
  expectedReturnDate: string;
  purpose: string;
  additionalInstructions: string;
  replacementPolicyAccepted: boolean;
  borrowerConfirmed: boolean;
  borrowerConfirmedAt?: string;
  ownerConfirmed: boolean;
  ownerConfirmedAt?: string;
}

export interface BorrowTransaction {
  id: string;
  itemId: string;
  itemName: string;
  itemCategory: ItemCategory;
  itemImageUrl: string;
  ownerId: string;
  ownerName: string;
  borrowerId: string;
  borrowerName: string;
  startDate: string;
  expectedReturnDate: string;
  actualReturnDate?: string;
  purpose: string;
  optionalMessage?: string;
  status: BorrowStatus;
  agreement: BorrowingAgreement;
  borrowerMarkedReturnedAt?: string;
  ownerConfirmedReturnAt?: string;
  ownerRatingForBorrower?: number;
  ownerFeedbackForBorrower?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface DisputeRecord {
  id: string;
  transactionId: string;
  itemId: string;
  itemName: string;
  reporterId: string;
  reporterName: string;
  respondentId: string;
  respondentName: string;
  reason: DisputeReason;
  description: string;
  reporterEvidence?: string;
  respondentExplanation?: string;
  respondentEvidence?: string;
  status: 'Unresolved' | 'Under Review' | 'Resolved' | 'Referred to College Grievance Authority';
  resolutionSummary?: string;
  resolvedByAdmin?: string;
  resolvedAt?: string;
  compensationOption?: 'Equivalent Replacement Item' | 'Mutually Agreed Compensation' | 'No Compensation Required';
  isDemo: boolean;
  createdAt: string;
}

export interface MessageItem {
  id: string;
  threadKey: string;
  itemId: string;
  itemName: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  body: string;
  isDemo: boolean;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type:
    | 'request_received'
    | 'request_accepted'
    | 'request_rejected'
    | 'due_soon'
    | 'overdue'
    | 'return_pending'
    | 'return_confirmed'
    | 'report_submitted'
    | 'dispute_resolved'
    | 'item_listed';
  title: string;
  message: string;
  read: boolean;
  relatedItemId?: string;
  createdAt: string;
}

export interface AdminAuditRecord {
  id: string;
  action: string;
  targetType: 'Student' | 'Item' | 'Dispute' | 'PlatformConfig';
  targetId: string;
  details: string;
  performedBy: string;
  createdAt: string;
}

export interface PlatformStats {
  totalStudents: number;
  verifiedStudents: number;
  totalItems: number;
  availableItems: number;
  activeTransactions: number;
  overdueTransactions: number;
  unresolvedDisputes: number;
  resolvedDisputes: number;
  maxActiveBorrowLimit: number;
}
