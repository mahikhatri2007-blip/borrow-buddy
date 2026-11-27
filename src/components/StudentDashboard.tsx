import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  FileWarning,
  Flag,
  MessageSquare,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ALLOWED_CATEGORIES,
  DISPUTE_REASONS,
} from '../types/borrowbuddy';
import type {
  AppNotification,
  BorrowTransaction,
  CampusItem,
  DisputeReason,
  DisputeRecord,
  ItemCategory,
  MessageItem,
  StudentPrivateProfile,
  StudentPublicProfile,
} from '../types/borrowbuddy';
import { ItemImage } from './ItemImage';

type DashboardTab =
  | 'overview'
  | 'listings'
  | 'borrowings'
  | 'requests'
  | 'trust'
  | 'disputes'
  | 'messages'
  | 'notifications';

interface StudentDashboardProps {
  token: string;
  user: StudentPrivateProfile;
  initialTab?: DashboardTab;
  initialMessageContext?: { item: CampusItem } | null;
  onUserUpdated: (user: StudentPrivateProfile) => void;
  onExplore: (category?: ItemCategory, query?: string) => void;
  onOpenListItem: (editItem?: CampusItem) => void;
  refreshTrigger: number;
}

function standingTextColor(label: string): string {
  switch (label) {
    case 'Good Standing':
      return 'text-emerald-700';
    case 'Pending Return':
      return 'text-amber-700';
    case 'Overdue':
    case 'Disputed':
      return 'text-red-700';
    default:
      return 'text-violet-700';
  }
}

export function StudentDashboard({
  token,
  user,
  initialTab = 'overview',
  initialMessageContext = null,
  onUserUpdated,
  onExplore,
  onOpenListItem,
  refreshTrigger,
}: StudentDashboardProps) {
  const [tab, setTab] = useState<DashboardTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [myItems, setMyItems] = useState<CampusItem[]>([]);
  const [myBorrowings, setMyBorrowings] = useState<BorrowTransaction[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<BorrowTransaction[]>([]);
  const [myLendings, setMyLendings] = useState<BorrowTransaction[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [maxActiveBorrowLimit, setMaxActiveBorrowLimit] = useState(3);
  const [activeBorrowCount, setActiveBorrowCount] = useState(0);

  // Quick search bar on dashboard
  const [quickSearch, setQuickSearch] = useState('');

  // Email verification
  const [verifyCode, setVerifyCode] = useState(user.verificationCodePreview || '');
  const [verifying, setVerifying] = useState(false);

  // Inspect borrower trust profile modal
  const [inspectingBorrower, setInspectingBorrower] = useState<{
    tx: BorrowTransaction;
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
  } | null>(null);
  const [ownerConfirmCheck, setOwnerConfirmCheck] = useState(false);

  // Confirm return modal (with rating/feedback)
  const [confirmingReturnTx, setConfirmingReturnTx] = useState<BorrowTransaction | null>(null);
  const [returnRating, setReturnRating] = useState(5);
  const [returnFeedback, setReturnFeedback] = useState('');

  // Report Issue modal
  const [reportingTx, setReportingTx] = useState<BorrowTransaction | null>(null);
  const [reportReason, setReportReason] = useState<DisputeReason>('Item Damaged');
  const [reportDescription, setReportDescription] = useState('');
  const [reportEvidence, setReportEvidence] = useState('');

  // Respond to dispute modal
  const [respondingDispute, setRespondingDispute] = useState<DisputeRecord | null>(null);
  const [disputeExplanation, setDisputeExplanation] = useState('');
  const [disputeEvidence, setDisputeEvidence] = useState('');

  // Messaging composer state
  const [activeThreadKey, setActiveThreadKey] = useState<string>('');
  const [messageDraft, setMessageDraft] = useState('');
  const [newMessageTarget, setNewMessageTarget] = useState<{
    itemId: string;
    itemName: string;
    recipientId: string;
    recipientName: string;
  } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialMessageContext) {
      const { item } = initialMessageContext;
      const pair = [user.id, item.ownerId].sort().join(':');
      const key = `${item.id}:${pair}`;
      setTab('messages');
      setActiveThreadKey(key);
      setNewMessageTarget({
        itemId: item.id,
        itemName: item.title,
        recipientId: item.ownerId,
        recipientName: item.ownerName,
      });
    }
  }, [initialMessageContext, user.id]);

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDashboard(token);
      setMyItems(res.myItems);
      setMyBorrowings(res.myBorrowings);
      setIncomingRequests(res.incomingRequests);
      setMyLendings(res.myLendings);
      setNotifications(res.notifications);
      setDisputes(res.disputes);
      setMessages(res.messages);
      setMaxActiveBorrowLimit(res.maxActiveBorrowLimit);
      setActiveBorrowCount(res.activeBorrowCount);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, refreshTrigger]);

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    setError('');
    try {
      const res = await api.verifyEmail(token, verifyCode);
      onUserUpdated(res.user);
      setActionMsg('College email verified! You can now borrow and list items.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleToggleAvailability = async (item: CampusItem) => {
    try {
      await api.updateItem(token, item.id, { isAvailable: !item.isAvailable });
      setActionMsg(
        `${item.title} marked ${!item.isAvailable ? 'Available' : 'Unavailable'}.`
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update item.');
    }
  };

  const handleDeleteItem = async (item: CampusItem) => {
    try {
      await api.deleteItem(token, item.id);
      setActionMsg(`Removed "${item.title}" from your listings.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item.');
    }
  };

  const openInspectBorrower = async (tx: BorrowTransaction) => {
    setError('');
    setOwnerConfirmCheck(false);
    try {
      const res = await api.getStudentPublicProfile(token, tx.borrowerId);
      setInspectingBorrower({
        tx,
        profile: res.profile,
        recentHistory: res.recentHistory,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load borrower profile.');
    }
  };

  const handleRespondRequest = async (
    txId: string,
    decision: 'accept' | 'reject'
  ) => {
    setError('');
    try {
      await api.respondBorrowRequest(token, txId, decision, ownerConfirmCheck);
      setInspectingBorrower(null);
      setActionMsg(
        decision === 'accept'
          ? 'Borrow request accepted and agreement activated.'
          : 'Borrow request declined.'
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond to request.');
    }
  };

  const handleMarkReturned = async (txId: string) => {
    setError('');
    try {
      await api.markReturned(token, txId);
      setActionMsg(
        'Marked as returned! Waiting for the item owner to inspect and confirm return.'
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark returned.');
    }
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmingReturnTx) return;
    setError('');
    try {
      await api.confirmReturn(token, confirmingReturnTx.id, {
        rating: returnRating,
        feedback: returnFeedback,
      });
      setConfirmingReturnTx(null);
      setReturnFeedback('');
      setActionMsg('Return confirmed! Transaction completed and trust stats updated.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm return.');
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingTx) return;
    setError('');
    try {
      await api.submitDispute(token, {
        transactionId: reportingTx.id,
        reason: reportReason,
        description: reportDescription,
        evidence: reportEvidence,
      });
      setReportingTx(null);
      setReportDescription('');
      setReportEvidence('');
      setTab('disputes');
      setActionMsg('Report submitted. The other student has been notified to respond.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    }
  };

  const handleRespondDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondingDispute) return;
    setError('');
    try {
      await api.respondDispute(token, respondingDispute.id, {
        explanation: disputeExplanation,
        evidence: disputeEvidence,
      });
      setRespondingDispute(null);
      setDisputeExplanation('');
      setDisputeEvidence('');
      setActionMsg('Your explanation and evidence have been recorded for review.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record response.');
    }
  };

  const handleEscalateDispute = async (disputeId: string) => {
    try {
      await api.escalateDispute(token, disputeId);
      setActionMsg('Dispute referred to the College Student Grievance Redressal Authority.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to escalate dispute.');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageDraft.trim()) return;

    let target = newMessageTarget;
    if (!target && activeThreadKey) {
      const existing = messages.find((m) => m.threadKey === activeThreadKey);
      if (existing) {
        const isSender = existing.senderId === user.id;
        target = {
          itemId: existing.itemId,
          itemName: existing.itemName,
          recipientId: isSender ? existing.recipientId : existing.senderId,
          recipientName: isSender ? existing.recipientName : existing.senderName,
        };
      }
    }
    if (!target) return;

    try {
      await api.sendMessage(token, {
        itemId: target.itemId,
        recipientId: target.recipientId,
        body: messageDraft,
      });
      setMessageDraft('');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await api.markNotificationsRead(token);
      await loadDashboard();
    } catch {}
  };

  // Summary Metrics
  const sentRequests = myBorrowings.filter((t) => t.status === 'Requested');
  const activeRequestsCount = incomingRequests.length + sentRequests.length;
  const itemsToReturn = myBorrowings.filter((t) =>
    ['Active', 'Return Pending Confirmation'].includes(t.status)
  );
  const overdueBorrowings = myBorrowings.filter((t) => t.status === 'Overdue');
  const overdueLendings = myLendings.filter((t) => t.status === 'Overdue');
  const totalOverdueCount = overdueBorrowings.length + overdueLendings.length;
  const completedTransactions = [...myBorrowings, ...myLendings].filter(
    (t) => t.status === 'Returned'
  );
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Due soon reminder (expectedReturnDate <= tomorrow)
  const tomorrowStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  })();
  const dueSoonItems = itemsToReturn.filter((t) => t.expectedReturnDate <= tomorrowStr);

  // Group message threads
  const threadMap = new Map<string, MessageItem[]>();
  for (const m of messages) {
    const list = threadMap.get(m.threadKey) || [];
    list.push(m);
    threadMap.set(m.threadKey, list);
  }
  if (newMessageTarget) {
    const pair = [user.id, newMessageTarget.recipientId].sort().join(':');
    const key = `${newMessageTarget.itemId}:${pair}`;
    if (!threadMap.has(key)) {
      threadMap.set(key, []);
    }
  }
  const threadKeys = Array.from(threadMap.keys());
  const selectedThreadKey = activeThreadKey || threadKeys[0] || '';

  const unresolvedDisputes = disputes.filter(
    (d) => d.status === 'Unresolved' || d.status === 'Under Review'
  );
  const resolvedDisputes = disputes.filter(
    (d) => d.status === 'Resolved' || d.status === 'Referred to College Grievance Authority'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Welcome Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E6E4F0]">
        <div>
          <p className="text-xs text-slate-500">
            {user.department} · Class of {user.graduationYear} ·{' '}
            <span className={`font-semibold ${standingTextColor(user.trustStats.standingLabel)}`}>
              {user.trustStats.standingLabel}
            </span>
            {user.isDemo ? ' · DEMO DATA' : ''}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B]">
            Welcome back, {user.fullName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onExplore(undefined, quickSearch);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search campus items..."
                className="pl-9 pr-3 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white w-48 sm:w-56"
              />
            </div>
          </form>
          <button
            type="button"
            disabled={user.verificationStatus !== 'Verified'}
            onClick={() => onOpenListItem()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:bg-slate-200 disabled:text-slate-500 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>List an Item</span>
          </button>
        </div>
      </div>

      {/* Verification Banner if Pending */}
      {user.verificationStatus !== 'Verified' && (
        <div className="mt-6 p-5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-amber-900">
              Account Status: {user.verificationStatus}
            </p>
            <p className="mt-1 text-xs text-amber-800">
              {user.verificationStatus === 'Restricted'
                ? 'Your account is temporarily restricted by campus moderation. Review Disputes or contact support.'
                : 'Only verified college students can borrow or list items. Enter your 6-digit college email verification code below (or ask an Admin to verify your account).'}
            </p>
            {user.verificationCodePreview && (
              <p className="mt-1.5 text-xs font-mono text-amber-950">
                Preview Email Verification Code: <strong>{user.verificationCodePreview}</strong>
              </p>
            )}
          </div>
          {!user.emailVerified && user.verificationStatus === 'Pending Verification' && (
            <form onSubmit={handleVerifyEmail} className="flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="6-digit code"
                className="px-3 py-2 text-sm rounded-xl border border-amber-300 bg-white font-mono w-32"
              />
              <button
                type="submit"
                disabled={verifying}
                className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer whitespace-nowrap"
              >
                {verifying ? 'Verifying...' : 'Verify Email'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Alerts */}
      {error && (
        <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError('')} className="text-red-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {actionMsg && (
        <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionMsg('')}
            className="text-emerald-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 5 Summary Cards */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-4">
          <p className="text-xs text-slate-500">Total Items Listed</p>
          <p className="mt-2 text-2xl font-bold text-[#1E1B4B] font-mono tabular-nums">
            {myItems.length}
          </p>
        </div>
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-4">
          <p className="text-xs text-slate-500">Currently Borrowed</p>
          <p className="mt-2 text-2xl font-bold text-[#1E1B4B] font-mono tabular-nums">
            {activeBorrowCount}
            <span className="text-sm font-normal text-slate-400">/{maxActiveBorrowLimit}</span>
          </p>
        </div>
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-4">
          <p className="text-xs text-slate-500">Active Requests</p>
          <p className="mt-2 text-2xl font-bold text-violet-700 font-mono tabular-nums">
            {activeRequestsCount}
          </p>
        </div>
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-4">
          <p className="text-xs text-slate-500">Items to Return</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {itemsToReturn.length}
          </p>
        </div>
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-500">Overdue Items</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              totalOverdueCount > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {totalOverdueCount}
          </p>
        </div>
      </div>

      {/* Navigation Segmented Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E6E4F0] rounded-xl">
        {(
          [
            ['overview', 'Overview'],
            ['listings', `My Listed Items (${myItems.length})`],
            ['borrowings', `Borrowings & History (${myBorrowings.length})`],
            ['requests', `Requests & Returns (${incomingRequests.length + myLendings.filter((t) => t.status === 'Return Pending Confirmation').length})`],
            ['trust', 'My Trust Profile'],
            ['disputes', `Disputes (${unresolvedDisputes.length})`],
            ['messages', `Messages (${threadKeys.length})`],
            ['notifications', `Notifications (${unreadCount})`],
          ] as [DashboardTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === key
                ? 'bg-violet-700 text-white'
                : 'text-slate-600 hover:bg-violet-50 hover:text-violet-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Tab Body */}
      <div className="mt-6">
        {loading ? (
          <div className="bg-white border border-[#E6E4F0] rounded-2xl p-12 text-center text-sm text-slate-500">
            Loading your dashboard...
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {tab === 'overview' && (
              <div className="space-y-6">
                {/* Due-soon & Overdue reminders */}
                {(dueSoonItems.length > 0 || overdueBorrowings.length > 0) && (
                  <div className="bg-white border border-[#E6E4F0] rounded-2xl p-5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#1E1B4B]">
                      <Clock className="w-4 h-4 text-amber-600" />
                      <span>Upcoming Due Dates &amp; Overdue Reminders</span>
                    </div>
                    {overdueBorrowings.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-red-800">
                          <strong>Overdue:</strong> {tx.itemName} was due on{' '}
                          <span className="font-mono">{tx.expectedReturnDate}</span> (Owner:{' '}
                          {tx.ownerName}).
                        </span>
                        <button
                          type="button"
                          onClick={() => handleMarkReturned(tx.id)}
                          className="px-3 py-1.5 font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Mark as Returned
                        </button>
                      </div>
                    ))}
                    {dueSoonItems.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <span className="text-amber-900">
                          <strong>Due Soon:</strong> {tx.itemName} is due on{' '}
                          <span className="font-mono">{tx.expectedReturnDate}</span> (Owner:{' '}
                          {tx.ownerName}).
                        </span>
                        {tx.status === 'Active' ? (
                          <button
                            type="button"
                            onClick={() => handleMarkReturned(tx.id)}
                            className="px-3 py-1.5 font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Mark as Returned
                          </button>
                        ) : (
                          <span className="font-semibold text-amber-800">
                            Awaiting Owner Confirmation
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Browse 5 Categories Quick Jump */}
                <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                  <h2 className="text-base font-bold text-[#1E1B4B]">Browse Categories</h2>
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {ALLOWED_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => onExplore(cat)}
                        className="p-3.5 text-left rounded-xl border border-[#E6E4F0] hover:border-violet-400 hover:bg-violet-50/40 transition-colors cursor-pointer"
                      >
                        <p className="text-sm font-bold text-[#1E1B4B]">{cat}</p>
                        <p className="mt-0.5 text-xs text-slate-500">Explore available →</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Split: Incoming Requests + Active Borrowings */}
                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#1E1B4B]">
                        Incoming Borrow Requests
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('requests')}
                        className="text-xs font-semibold text-violet-700 cursor-pointer"
                      >
                        View all
                      </button>
                    </div>
                    {incomingRequests.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500">
                        No pending requests for your listed items.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {incomingRequests.map((tx) => (
                          <div
                            key={tx.id}
                            className="p-3.5 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#1E1B4B] truncate">
                                {tx.itemName}
                              </p>
                              <p className="text-xs text-slate-600 font-mono tabular-nums">
                                {tx.borrowerName} · {tx.startDate} → {tx.expectedReturnDate}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openInspectBorrower(tx)}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              Review Trust &amp; Agreement
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#1E1B4B]">
                        Recent Completed Transactions
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('borrowings')}
                        className="text-xs font-semibold text-violet-700 cursor-pointer"
                      >
                        Full history
                      </button>
                    </div>
                    {completedTransactions.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500">No completed transactions yet.</p>
                    ) : (
                      <div className="mt-4 space-y-2.5">
                        {completedTransactions.slice(0, 4).map((tx) => (
                          <div
                            key={tx.id}
                            className="p-3 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0] flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1E1B4B] truncate">
                                {tx.itemName}
                              </p>
                              <p className="text-slate-500 font-mono tabular-nums">
                                {tx.borrowerId === user.id
                                  ? `Borrowed from ${tx.ownerName}`
                                  : `Lent to ${tx.borrowerName}`}{' '}
                                · Returned {tx.actualReturnDate}
                              </p>
                            </div>
                            <span className="text-emerald-700 font-semibold shrink-0">
                              Returned
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* MY LISTED ITEMS TAB */}
            {tab === 'listings' && (
              <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6E4F0]">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E1B4B]">My Listed Items</h2>
                    <p className="text-xs text-slate-500">
                      Add, edit, toggle availability, or remove belongings. Unavailable items never
                      receive new borrow requests.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={user.verificationStatus !== 'Verified'}
                    onClick={() => onOpenListItem()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Item</span>
                  </button>
                </div>

                {myItems.length === 0 ? (
                  <div className="py-12 text-center">
                    <Package className="w-8 h-8 text-violet-300 mx-auto" />
                    <p className="mt-2 text-sm font-semibold text-[#1E1B4B]">
                      You haven&apos;t listed any items yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      List a spare charger, umbrella, notes, lab coat, or calculator to help peers.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 divide-y divide-[#E6E4F0]">
                    {myItems.map((item) => (
                      <div
                        key={item.id}
                        className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="w-16 h-14 rounded-xl overflow-hidden border border-[#E6E4F0] shrink-0">
                            <ItemImage
                              src={item.imageUrl}
                              alt={item.title}
                              category={item.category}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs text-slate-500">
                              {item.category} · {item.condition} ·{' '}
                              <span
                                className={
                                  item.isAvailable
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-amber-700 font-semibold'
                                }
                              >
                                {item.isAvailable ? 'Available' : 'Unavailable'}
                              </span>
                            </p>
                            <p className="text-sm font-bold text-[#1E1B4B] truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-600 tabular-nums">
                              Est. Value:{' '}
                              {item.priceEstimate.estimatedValueInr
                                ? `₹${item.priceEstimate.estimatedValueInr} (${item.priceEstimate.statusLabel})`
                                : item.priceEstimate.statusLabel}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(item)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#1E1B4B] bg-[#FAFAFC] hover:bg-violet-50 border border-[#E6E4F0] rounded-lg cursor-pointer"
                          >
                            {item.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenListItem(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* BORROWINGS & IMMUTABLE HISTORY TAB */}
            {tab === 'borrowings' && (
              <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                <div className="pb-4 border-b border-[#E6E4F0]">
                  <h2 className="text-lg font-bold text-[#1E1B4B]">
                    My Borrowed Items &amp; Immutable History
                  </h2>
                  <p className="text-xs text-slate-500">
                    Transaction records cannot be deleted or edited by users. If a record is
                    inaccurate, submit a report to dispute it fairly.
                  </p>
                </div>

                {myBorrowings.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No borrowing records yet.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#E6E4F0]">
                    {myBorrowings.map((tx) => (
                      <div
                        key={tx.id}
                        className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>{tx.itemCategory}</span>
                            <span>·</span>
                            <span>Owner: {tx.ownerName}</span>
                            <span>·</span>
                            <span
                              className={`font-semibold ${
                                tx.status === 'Returned'
                                  ? 'text-emerald-700'
                                  : tx.status === 'Overdue'
                                    ? 'text-red-700'
                                    : tx.status === 'Return Pending Confirmation'
                                      ? 'text-amber-700'
                                      : 'text-violet-700'
                              }`}
                            >
                              {tx.status}
                            </span>
                            {tx.isDemo && <span className="font-mono">[DEMO DATA]</span>}
                          </div>
                          <p className="text-sm font-bold text-[#1E1B4B]">{tx.itemName}</p>
                          <p className="text-xs text-slate-600 font-mono tabular-nums">
                            Dates: {tx.startDate} → Due {tx.expectedReturnDate}
                            {tx.actualReturnDate ? ` · Returned ${tx.actualReturnDate}` : ''}
                            {tx.agreement.agreedReplacementValueInr
                              ? ` · Agreed Value ₹${tx.agreement.agreedReplacementValueInr}`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {['Active', 'Overdue'].includes(tx.status) && (
                            <button
                              type="button"
                              onClick={() => handleMarkReturned(tx.id)}
                              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer"
                            >
                              Mark as Returned
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setReportingTx(tx);
                              setReportReason('Other Borrowing Issues');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-[#FAFAFC] hover:bg-slate-100 border border-[#E6E4F0] rounded-lg cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>Report / Dispute</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* INCOMING REQUESTS & OWNER RETURN CONFIRMATIONS TAB */}
            {tab === 'requests' && (
              <div className="space-y-6">
                <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-[#1E1B4B]">
                    Incoming Requests (Inspect Trust Profile Before Accepting)
                  </h2>
                  {incomingRequests.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500">
                      No pending incoming requests right now.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-[#E6E4F0]">
                      {incomingRequests.map((tx) => (
                        <div
                          key={tx.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-[#1E1B4B]">
                              {tx.itemName} — requested by {tx.borrowerName}
                            </p>
                            <p className="text-xs text-slate-600 font-mono tabular-nums">
                              {tx.startDate} → {tx.expectedReturnDate} · Purpose: {tx.purpose}
                            </p>
                            {tx.optionalMessage && (
                              <p className="text-xs text-slate-500">
                                Message: &ldquo;{tx.optionalMessage}&rdquo;
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openInspectBorrower(tx)}
                            className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer whitespace-nowrap"
                          >
                            Inspect Borrower &amp; Respond
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Active Lendings & Return Confirmations */}
                <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-[#1E1B4B]">
                    My Active &amp; Completed Lendings (Owner Return Confirmation)
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    An item is only marked Returned after you inspect it and click Confirm Return.
                  </p>
                  {myLendings.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500">No lending transactions yet.</p>
                  ) : (
                    <div className="mt-4 divide-y divide-[#E6E4F0]">
                      {myLendings.map((tx) => (
                        <div
                          key={tx.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <p className="text-xs text-slate-500">
                              Borrower: {tx.borrowerName} ·{' '}
                              <span
                                className={`font-semibold ${
                                  tx.status === 'Returned'
                                    ? 'text-emerald-700'
                                    : tx.status === 'Overdue'
                                      ? 'text-red-700'
                                      : tx.status === 'Return Pending Confirmation'
                                        ? 'text-amber-700'
                                        : 'text-violet-700'
                                }`}
                              >
                                {tx.status}
                              </span>
                            </p>
                            <p className="text-sm font-bold text-[#1E1B4B]">{tx.itemName}</p>
                            <p className="text-xs text-slate-600 font-mono tabular-nums">
                              {tx.startDate} → Due {tx.expectedReturnDate}
                              {tx.actualReturnDate ? ` · Returned ${tx.actualReturnDate}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {['Return Pending Confirmation', 'Active', 'Overdue'].includes(
                              tx.status
                            ) && (
                              <button
                                type="button"
                                onClick={() => setConfirmingReturnTx(tx)}
                                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer whitespace-nowrap"
                              >
                                Confirm Return
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setReportingTx(tx);
                                setReportReason(
                                  tx.status === 'Overdue' ? 'Item Not Returned' : 'Item Damaged'
                                );
                              }}
                              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-[#FAFAFC] hover:bg-slate-100 border border-[#E6E4F0] rounded-xl cursor-pointer"
                            >
                              <FileWarning className="w-3.5 h-3.5" />
                              <span>Report Issue</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* MY TRUST PROFILE TAB */}
            {tab === 'trust' && (
              <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6E4F0]">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E1B4B]">
                      Transparent Trust &amp; Reliability Profile
                    </h2>
                    <p className="text-xs text-slate-500">
                      Only confirmed transactions affect these counts. Unverified complaints never
                      auto-penalize your score.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Current Standing</p>
                    <p
                      className={`text-base font-bold ${standingTextColor(
                        user.trustStats.standingLabel
                      )}`}
                    >
                      {user.trustStats.standingLabel}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  {[
                    ['Total Borrowed', user.trustStats.totalBorrowed],
                    ['Successfully Returned', user.trustStats.successfullyReturned],
                    ['Returned On Time', user.trustStats.returnedOnTime],
                    ['Returned Late', user.trustStats.returnedLate],
                    ['Currently Pending', user.trustStats.currentlyPending],
                    ['Overdue Items', user.trustStats.overdueItems],
                    ['Unresolved Disputes', user.trustStats.unresolvedDisputes],
                    ['Completed Transactions', user.trustStats.completedTransactions],
                    [
                      'Average Rating',
                      user.trustStats.averageRating
                        ? `${user.trustStats.averageRating} / 5 (${user.trustStats.ratingCount})`
                        : 'No ratings yet',
                    ],
                    [
                      'On-Time Rate',
                      user.trustStats.reliabilityPercent !== null
                        ? `${user.trustStats.reliabilityPercent}%`
                        : 'New User',
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={String(label)}
                      className="p-4 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0]"
                    >
                      <p className="text-xs text-slate-500">{label}</p>
                      <p className="mt-1.5 text-lg font-bold text-[#1E1B4B] font-mono tabular-nums">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Ratings & Feedback */}
                <div>
                  <h3 className="text-sm font-bold text-[#1E1B4B]">Recent Owner Feedback</h3>
                  {user.recentFeedback.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      Feedback from item owners will appear here after confirmed returns.
                    </p>
                  ) : (
                    <div className="mt-3 grid sm:grid-cols-2 gap-3">
                      {user.recentFeedback.map((fb) => (
                        <div
                          key={fb.id}
                          className="p-4 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0] text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#1E1B4B]">{fb.reviewerName}</span>
                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-violet-700">
                              <Star className="w-3.5 h-3.5 fill-violet-700" />
                              {fb.rating}/5
                            </span>
                          </div>
                          <p className="text-slate-600">&ldquo;{fb.comment}&rdquo;</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* DISPUTES & REPORTS TAB */}
            {tab === 'disputes' && (
              <div className="space-y-6">
                <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-[#1E1B4B]">
                    Unresolved Disputes ({unresolvedDisputes.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Both parties can submit explanations and evidence. Unverified reports do not
                    automatically ban accounts or reduce reliability statistics.
                  </p>
                  {unresolvedDisputes.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500">No unresolved disputes.</p>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {unresolvedDisputes.map((d) => (
                        <div
                          key={d.id}
                          className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-sm text-[#1E1B4B]">
                              {d.itemName} — {d.reason}
                            </span>
                            <span className="font-mono font-semibold text-amber-800">
                              {d.status}
                            </span>
                          </div>
                          <p className="text-slate-700">
                            <strong>{d.reporterName} reported:</strong> {d.description}
                          </p>
                          {d.reporterEvidence && (
                            <p className="text-slate-600">
                              <strong>Reporter Evidence:</strong> {d.reporterEvidence}
                            </p>
                          )}
                          {d.respondentExplanation && (
                            <p className="text-slate-700">
                              <strong>{d.respondentName} explanation:</strong>{' '}
                              {d.respondentExplanation}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setRespondingDispute(d)}
                              className="px-3.5 py-1.5 font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer"
                            >
                              Add Explanation / Evidence
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEscalateDispute(d.id)}
                              className="px-3.5 py-1.5 font-semibold text-[#1E1B4B] bg-white hover:bg-slate-50 border border-[#E6E4F0] rounded-lg cursor-pointer"
                            >
                              Refer to College Grievance Authority
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-[#1E1B4B]">
                    Resolved &amp; Referred Disputes ({resolvedDisputes.length})
                  </h2>
                  {resolvedDisputes.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500">No resolved disputes.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {resolvedDisputes.map((d) => (
                        <div
                          key={d.id}
                          className="p-4 rounded-xl border border-[#E6E4F0] bg-[#FAFAFC] text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-[#1E1B4B]">
                              {d.itemName} — {d.reason}
                            </span>
                            <span className="font-semibold text-emerald-700">{d.status}</span>
                          </div>
                          <p className="text-slate-600">
                            {d.reporterName} vs {d.respondentName}
                          </p>
                          {d.compensationOption && (
                            <p className="text-slate-700">
                              <strong>Outcome:</strong> {d.compensationOption}
                            </p>
                          )}
                          {d.resolutionSummary && (
                            <p className="text-slate-700">
                              <strong>Decision:</strong> {d.resolutionSummary}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* IN-APP MESSAGING TAB */}
            {tab === 'messages' && (
              <div className="bg-white border border-[#E6E4F0] rounded-2xl overflow-hidden grid md:grid-cols-12 min-h-[420px]">
                <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E6E4F0] p-4 space-y-2">
                  <h2 className="text-sm font-bold text-[#1E1B4B] px-2 pb-2 border-b border-[#E6E4F0]">
                    Campus Handover Chats
                  </h2>
                  {threadKeys.length === 0 ? (
                    <p className="text-xs text-slate-500 p-2">
                      Open any item in Explore and click &ldquo;Message Owner&rdquo; to coordinate
                      pickup or return.
                    </p>
                  ) : (
                    threadKeys.map((key) => {
                      const list = threadMap.get(key) || [];
                      const first = list[0];
                      const title = first
                        ? first.itemName
                        : newMessageTarget?.itemName || 'New Conversation';
                      const otherName = first
                        ? first.senderId === user.id
                          ? first.recipientName
                          : first.senderName
                        : newMessageTarget?.recipientName || 'Student';
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveThreadKey(key)}
                          className={`w-full text-left p-3 rounded-xl transition-colors cursor-pointer ${
                            selectedThreadKey === key
                              ? 'bg-violet-50 border border-violet-200'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#1E1B4B] truncate">{otherName}</p>
                          <p className="text-[11px] text-slate-500 truncate">{title}</p>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="md:col-span-8 flex flex-col justify-between p-5">
                  {selectedThreadKey ? (
                    <>
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                        {(threadMap.get(selectedThreadKey) || []).length === 0 ? (
                          <div className="text-xs text-slate-500 py-8 text-center">
                            Start the conversation about availability, pickup time, or item
                            condition. Private phone numbers &amp; IDs are never shared.
                          </div>
                        ) : (
                          (threadMap.get(selectedThreadKey) || []).map((m) => {
                            const mine = m.senderId === user.id;
                            return (
                              <div
                                key={m.id}
                                className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                              >
                                <div
                                  className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${
                                    mine
                                      ? 'bg-violet-700 text-white'
                                      : 'bg-[#FAFAFC] border border-[#E6E4F0] text-[#1E1B4B]'
                                  }`}
                                >
                                  {m.body}
                                </div>
                                <span className="mt-1 text-[10px] text-slate-400">
                                  {m.senderName}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <form
                        onSubmit={handleSendMessage}
                        className="mt-4 pt-3 border-t border-[#E6E4F0] flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={messageDraft}
                          onChange={(e) => setMessageDraft(e.target.value)}
                          placeholder="Coordinate pickup time, library desk, or return..."
                          className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Send</span>
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="py-16 text-center text-sm text-slate-500">
                      Select a conversation or message an item owner from Explore Items.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* NOTIFICATIONS TAB */}
            {tab === 'notifications' && (
              <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-[#E6E4F0]">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-violet-700" />
                    <h2 className="text-lg font-bold text-[#1E1B4B]">Notifications</h2>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkNotificationsRead}
                      className="text-xs font-semibold text-violet-700 hover:text-violet-900 cursor-pointer"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">No notifications yet.</p>
                ) : (
                  <div className="mt-4 divide-y divide-[#E6E4F0]">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`py-3.5 px-3 rounded-lg ${!n.read ? 'bg-violet-50/50' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#1E1B4B]">{n.title}</p>
                          <span className="text-[11px] font-mono text-slate-400">
                            {n.createdAt.slice(0, 10)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* INSPECT BORROWER TRUST & AGREEMENT MODAL */}
      {inspectingBorrower && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#E6E4F0] rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-xl my-8">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E6E4F0]">
              <div>
                <p className="text-xs font-semibold text-violet-700">
                  Borrower Trust Verification &amp; Borrowing Agreement
                </p>
                <h3 className="mt-1 text-xl font-bold text-[#1E1B4B]">
                  {inspectingBorrower.profile.fullName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingBorrower(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1E1B4B] flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-violet-700" />
                    {inspectingBorrower.profile.department} · Class of{' '}
                    {inspectingBorrower.profile.graduationYear}
                  </span>
                  <span
                    className={`font-semibold ${standingTextColor(
                      inspectingBorrower.profile.trustStats.standingLabel
                    )}`}
                  >
                    {inspectingBorrower.profile.trustStats.standingLabel}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-white border border-[#E6E4F0]">
                    <p className="text-slate-500">Borrowed</p>
                    <p className="font-mono font-bold text-sm text-[#1E1B4B] tabular-nums">
                      {inspectingBorrower.profile.trustStats.totalBorrowed}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E6E4F0]">
                    <p className="text-slate-500">Returned</p>
                    <p className="font-mono font-bold text-sm text-emerald-700 tabular-nums">
                      {inspectingBorrower.profile.trustStats.successfullyReturned}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E6E4F0]">
                    <p className="text-slate-500">On Time</p>
                    <p className="font-mono font-bold text-sm text-[#1E1B4B] tabular-nums">
                      {inspectingBorrower.profile.trustStats.returnedOnTime}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E6E4F0]">
                    <p className="text-slate-500">Pending</p>
                    <p className="font-mono font-bold text-sm text-amber-700 tabular-nums">
                      {inspectingBorrower.profile.trustStats.currentlyPending}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-white border border-[#E6E4F0]">
                    <p className="text-slate-500">Overdue</p>
                    <p className="font-mono font-bold text-sm text-red-700 tabular-nums">
                      {inspectingBorrower.profile.trustStats.overdueItems}
                    </p>
                  </div>
                </div>
              </div>

              {/* Agreement Review */}
              <div className="p-4 rounded-xl bg-violet-50/40 border border-violet-200 space-y-2">
                <p className="font-bold text-[#1E1B4B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-violet-700" />
                  Borrowing Agreement Summary
                </p>
                <p>
                  <strong>Item:</strong> {inspectingBorrower.tx.agreement.itemName} (Condition:{' '}
                  {inspectingBorrower.tx.agreement.conditionBeforeBorrowing})
                </p>
                <p className="font-mono tabular-nums">
                  <strong>Dates:</strong> {inspectingBorrower.tx.startDate} →{' '}
                  {inspectingBorrower.tx.expectedReturnDate}
                </p>
                <p>
                  <strong>Purpose:</strong> {inspectingBorrower.tx.purpose}
                </p>
                <p className="tabular-nums">
                  <strong>Agreed Replacement Value:</strong>{' '}
                  {inspectingBorrower.tx.agreement.agreedReplacementValueInr
                    ? `₹${inspectingBorrower.tx.agreement.agreedReplacementValueInr}`
                    : 'Not Specified (Equivalent Replacement Option Applies)'}
                </p>

                <label className="flex items-start gap-2 pt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ownerConfirmCheck}
                    onChange={(e) => setOwnerConfirmCheck(e.target.checked)}
                    className="mt-0.5 accent-violet-700"
                  />
                  <span>
                    I confirm the item&apos;s pre-borrow condition (
                    {inspectingBorrower.tx.agreement.conditionBeforeBorrowing}) and agree to lend it
                    for these dates.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleRespondRequest(inspectingBorrower.tx.id, 'reject')}
                  className="px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl cursor-pointer"
                >
                  Decline Request
                </button>
                <button
                  type="button"
                  disabled={!ownerConfirmCheck}
                  onClick={() => handleRespondRequest(inspectingBorrower.tx.id, 'accept')}
                  className="px-5 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  Accept &amp; Activate Agreement
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM RETURN MODAL */}
      {confirmingReturnTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReturn}
            className="bg-white border border-[#E6E4F0] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4F0]">
              <h3 className="text-lg font-bold text-[#1E1B4B]">Confirm Item Return</h3>
              <button
                type="button"
                onClick={() => setConfirmingReturnTx(null)}
                className="p-1 rounded-lg text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Confirm that <strong>{confirmingReturnTx.borrowerName}</strong> returned{' '}
              <strong>{confirmingReturnTx.itemName}</strong> in acceptable condition.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Borrower Rating (1–5)
              </label>
              <select
                value={returnRating}
                onChange={(e) => setReturnRating(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white"
              >
                <option value={5}>5 — Excellent &amp; Punctual</option>
                <option value={4}>4 — Good</option>
                <option value={3}>3 — Acceptable</option>
                <option value={2}>2 — Late / Minor Issue</option>
                <option value={1}>1 — Poor</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Feedback (Optional)
              </label>
              <input
                type="text"
                value={returnFeedback}
                onChange={(e) => setReturnFeedback(e.target.value)}
                placeholder="Returned clean and on time..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmingReturnTx(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#E6E4F0] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                Confirm Return
              </button>
            </div>
          </form>
        </div>
      )}

      {/* REPORT ISSUE MODAL */}
      {reportingTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitDispute}
            className="bg-white border border-[#E6E4F0] rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4F0]">
              <h3 className="text-lg font-bold text-[#1E1B4B]">Report Borrowing Issue</h3>
              <button
                type="button"
                onClick={() => setReportingTx(null)}
                className="p-1 rounded-lg text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Item: <strong>{reportingTx.itemName}</strong>. Submitting a report notifies the other
              student so both sides can share evidence before moderator review.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as DisputeReason)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white"
              >
                {DISPUTE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description *
              </label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                placeholder="Explain clearly what happened..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supporting Evidence Notes (Optional)
              </label>
              <input
                type="text"
                value={reportEvidence}
                onChange={(e) => setReportEvidence(e.target.value)}
                placeholder="e.g. Handover message timestamp, photo notes..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReportingTx(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#E6E4F0] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RESPOND TO DISPUTE MODAL */}
      {respondingDispute && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRespondDispute}
            className="bg-white border border-[#E6E4F0] rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4F0]">
              <h3 className="text-lg font-bold text-[#1E1B4B]">Submit Dispute Explanation</h3>
              <button
                type="button"
                onClick={() => setRespondingDispute(null)}
                className="p-1 rounded-lg text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Your Explanation *
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={disputeExplanation}
                onChange={(e) => setDisputeExplanation(e.target.value)}
                placeholder="Share your side clearly..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supporting Evidence (Optional)
              </label>
              <input
                type="text"
                value={disputeEvidence}
                onChange={(e) => setDisputeEvidence(e.target.value)}
                placeholder="Photo details, handover time, or message reference..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRespondingDispute(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#E6E4F0] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
              >
                Save Response
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
