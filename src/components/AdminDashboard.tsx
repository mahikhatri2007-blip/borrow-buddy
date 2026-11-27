import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Lock,
  Scale,
  Settings,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  AdminAuditRecord,
  BorrowTransaction,
  CampusItem,
  DisputeRecord,
  PlatformStats,
  StudentPrivateProfile,
} from '../types/borrowbuddy';

interface AdminDashboardProps {
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onDataMutated: () => void;
}

export function AdminDashboard({
  adminToken,
  onAdminTokenChange,
  onDataMutated,
}: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<{
    requiresClaim: boolean;
    envConfigured: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [activeTab, setActiveTab] = useState<
    'students' | 'items' | 'transactions' | 'disputes' | 'audit' | 'settings'
  >('students');

  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [students, setStudents] = useState<StudentPrivateProfile[]>([]);
  const [items, setItems] = useState<CampusItem[]>([]);
  const [transactions, setTransactions] = useState<BorrowTransaction[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditRecord[]>([]);
  const [limitInput, setLimitInput] = useState('3');

  // Dispute resolution modal
  const [resolvingDispute, setResolvingDispute] = useState<DisputeRecord | null>(null);
  const [resolveStatus, setResolveStatus] = useState<
    'Resolved' | 'Referred to College Grievance Authority'
  >('Resolved');
  const [compensationOption, setCompensationOption] = useState<
    | 'Equivalent Replacement Item'
    | 'Mutually Agreed Compensation'
    | 'No Compensation Required'
  >('No Compensation Required');
  const [resolutionSummary, setResolutionSummary] = useState('');

  useEffect(() => {
    api
      .getAdminAuthStatus()
      .then(setAuthStatus)
      .catch(() => {});
  }, []);

  const loadOverview = async (tok: string) => {
    setError('');
    try {
      const res = await api.getAdminOverview(tok);
      setStats(res.stats);
      setStudents(res.students);
      setItems(res.items);
      setTransactions(res.transactions);
      setDisputes(res.disputes);
      setAuditLogs(res.auditLogs);
      setLimitInput(String(res.stats.maxActiveBorrowLimit));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
      onAdminTokenChange(null);
    }
  };

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAuthLoading(true);
    try {
      const res = authStatus?.requiresClaim
        ? await api.claimAdmin(passcode)
        : await api.loginAdmin(passcode);
      onAdminTokenChange(res.token);
      setPasscode('');
      setAuthStatus({ requiresClaim: false, envConfigured: authStatus?.envConfigured ?? false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStudentStatus = async (
    studentId: string,
    status: 'Verified' | 'Pending Verification' | 'Restricted'
  ) => {
    if (!adminToken) return;
    try {
      await api.adminUpdateStudentStatus(adminToken, studentId, status);
      setNotice(`Updated student verification status to ${status}.`);
      await loadOverview(adminToken);
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!adminToken) return;
    try {
      await api.adminDeleteItem(adminToken, itemId);
      setNotice('Listing removed and recorded in audit log.');
      await loadOverview(adminToken);
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove item.');
    }
  };

  const handleResolveDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !resolvingDispute) return;
    try {
      await api.adminResolveDispute(adminToken, resolvingDispute.id, {
        status: resolveStatus,
        resolutionSummary,
        compensationOption,
      });
      setResolvingDispute(null);
      setResolutionSummary('');
      setNotice('Dispute decision saved and participants notified.');
      await loadOverview(adminToken);
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve dispute.');
    }
  };

  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await api.adminUpdateConfig(adminToken, Number(limitInput));
      setNotice(`Updated Smart Borrowing Limit to ${limitInput} active items.`);
      await loadOverview(adminToken);
      onDataMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update borrowing limit.');
    }
  };

  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-8">
          <div className="flex items-center gap-2.5 text-violet-700">
            <Lock className="w-5 h-5" />
            <span className="text-xs font-semibold">Campus Moderator Access</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[#1E1B4B]">
            {authStatus?.requiresClaim ? 'Initialize Admin Passcode' : 'Admin Dashboard Sign In'}
          </h1>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            {authStatus?.requiresClaim
              ? 'First-run preview setup: choose an admin passcode (6+ characters) to claim moderator access. Or configure ADMIN_PASSCODE in server Secrets.'
              : 'Enter the campus administrator passcode to manage student verification, overdue monitoring, and disputes.'}
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Passcode
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter 6+ character passcode"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
            >
              {authLoading
                ? 'Verifying...'
                : authStatus?.requiresClaim
                  ? 'Claim Admin Access'
                  : 'Sign In to Admin Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E6E4F0]">
        <div>
          <p className="text-xs font-semibold text-violet-700">Campus Moderation &amp; Governance</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#1E1B4B]">
            BorrowBuddy Admin Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onAdminTokenChange(null)}
          className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-[#E6E4F0] hover:bg-slate-50 rounded-xl cursor-pointer self-start sm:self-auto"
        >
          Lock Admin Session
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Platform Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            ['Students', stats.totalStudents],
            ['Verified', stats.verifiedStudents],
            ['Total Items', stats.totalItems],
            ['Available', stats.availableItems],
            ['Active Borrows', stats.activeTransactions],
            ['Overdue', stats.overdueTransactions],
            ['Open Disputes', stats.unresolvedDisputes],
          ].map(([label, val]) => (
            <div key={String(label)} className="bg-white border border-[#E6E4F0] rounded-2xl p-4">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-bold font-mono text-[#1E1B4B] tabular-nums">{val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E6E4F0] rounded-xl w-fit">
        {(
          [
            ['students', 'Students & Verification', Users],
            ['items', 'Item Moderation', ClipboardList],
            ['transactions', 'Transactions & Overdue', ShieldAlert],
            ['disputes', 'Disputes & Compensation', Scale],
            ['audit', 'Admin Audit Log', ClipboardList],
            ['settings', 'Borrowing Limit', Settings],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === key
                ? 'bg-violet-700 text-white'
                : 'text-slate-600 hover:bg-violet-50 hover:text-violet-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* STUDENTS TAB */}
      {activeTab === 'students' && (
        <div className="bg-white border border-[#E6E4F0] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFAFC] border-b border-[#E6E4F0] text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Student</th>
                  <th className="py-3 px-4 font-semibold">College Email</th>
                  <th className="py-3 px-4 font-semibold">Student ID</th>
                  <th className="py-3 px-4 font-semibold">Trust Standing</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E4F0]">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-violet-50/20">
                    <td className="py-3 px-4 font-semibold text-[#1E1B4B]">
                      {s.fullName}{' '}
                      {s.isDemo && (
                        <span className="font-mono text-[10px] text-violet-700">[DEMO]</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{s.collegeEmail}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">{s.studentId}</td>
                    <td className="py-3 px-4 tabular-nums">
                      {s.trustStats.standingLabel} ({s.trustStats.successfullyReturned}/
                      {s.trustStats.totalBorrowed})
                    </td>
                    <td className="py-3 px-4 font-semibold">{s.verificationStatus}</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {s.verificationStatus !== 'Verified' && (
                        <button
                          type="button"
                          onClick={() => handleStudentStatus(s.id, 'Verified')}
                          className="px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg font-semibold cursor-pointer"
                        >
                          Verify
                        </button>
                      )}
                      {s.verificationStatus !== 'Restricted' ? (
                        <button
                          type="button"
                          onClick={() => handleStudentStatus(s.id, 'Restricted')}
                          className="px-2.5 py-1 bg-red-50 text-red-700 hover:bg-red-100 rounded-lg font-semibold cursor-pointer"
                        >
                          Restrict
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStudentStatus(s.id, 'Verified')}
                          className="px-2.5 py-1 bg-violet-50 text-violet-700 hover:bg-violet-100 rounded-lg font-semibold cursor-pointer"
                        >
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ITEMS MODERATION TAB */}
      {activeTab === 'items' && (
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6 divide-y divide-[#E6E4F0]">
          {items.map((item) => (
            <div key={item.id} className="py-3.5 flex items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-bold text-sm text-[#1E1B4B]">{item.title}</p>
                <p className="text-slate-600">
                  {item.category} · Owner: {item.ownerName} · Est.{' '}
                  {item.priceEstimate.estimatedValueInr
                    ? `₹${item.priceEstimate.estimatedValueInr}`
                    : 'N/A'}{' '}
                  ({item.priceEstimate.statusLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveItem(item.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-red-700 bg-red-50 hover:bg-red-100 rounded-lg font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Listing</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TRANSACTIONS & OVERDUE TAB */}
      {activeTab === 'transactions' && (
        <div className="bg-white border border-[#E6E4F0] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFAFC] border-b border-[#E6E4F0] text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Item</th>
                  <th className="py-3 px-4 font-semibold">Borrower</th>
                  <th className="py-3 px-4 font-semibold">Owner</th>
                  <th className="py-3 px-4 font-semibold">Due Date</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E4F0]">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-4 font-semibold text-[#1E1B4B]">{tx.itemName}</td>
                    <td className="py-3 px-4 text-slate-600">{tx.borrowerName}</td>
                    <td className="py-3 px-4 text-slate-600">{tx.ownerName}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{tx.expectedReturnDate}</td>
                    <td
                      className={`py-3 px-4 font-semibold ${
                        tx.status === 'Overdue'
                          ? 'text-red-700'
                          : tx.status === 'Returned'
                            ? 'text-emerald-700'
                            : 'text-violet-700'
                      }`}
                    >
                      {tx.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DISPUTES TAB */}
      {activeTab === 'disputes' && (
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6 space-y-4">
          {disputes.map((d) => (
            <div
              key={d.id}
              className="p-4 rounded-xl border border-[#E6E4F0] bg-[#FAFAFC] text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-sm text-[#1E1B4B]">
                  {d.itemName} — {d.reason}
                </span>
                <span
                  className={`font-semibold ${
                    d.status === 'Resolved' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {d.status}
                </span>
              </div>
              <p className="text-slate-700">
                <strong>{d.reporterName}:</strong> {d.description}
              </p>
              {d.respondentExplanation && (
                <p className="text-slate-700">
                  <strong>{d.respondentName}:</strong> {d.respondentExplanation}
                </p>
              )}
              {d.resolutionSummary && (
                <p className="text-emerald-800">
                  <strong>Resolution ({d.compensationOption}):</strong> {d.resolutionSummary}
                </p>
              )}
              {(d.status === 'Unresolved' || d.status === 'Under Review') && (
                <button
                  type="button"
                  onClick={() => setResolvingDispute(d)}
                  className="px-3.5 py-1.5 font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg cursor-pointer"
                >
                  Review &amp; Record Decision
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* AUDIT LOG TAB */}
      {activeTab === 'audit' && (
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-6 divide-y divide-[#E6E4F0]">
          {auditLogs.map((log) => (
            <div key={log.id} className="py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-[#1E1B4B]">{log.action}</span> ·{' '}
                <span className="text-slate-600">{log.details}</span>
              </div>
              <span className="font-mono text-slate-400 shrink-0">
                {log.performedBy} · {log.createdAt.slice(0, 10)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveLimit}
          className="bg-white border border-[#E6E4F0] rounded-2xl p-6 max-w-lg space-y-4"
        >
          <h2 className="text-lg font-bold text-[#1E1B4B]">Smart Borrowing Limit Configuration</h2>
          <p className="text-xs text-slate-600">
            Configure the maximum active borrowed items allowed per verified student at once
            (default: 3).
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Max Active Borrowed Items (1–10)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-32 px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] font-mono tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
          >
            Save Configuration
          </button>
        </form>
      )}

      {/* RESOLVE DISPUTE MODAL */}
      {resolvingDispute && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleResolveDispute}
            className="bg-white border border-[#E6E4F0] rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4F0]">
              <h3 className="text-lg font-bold text-[#1E1B4B]">Record Dispute Decision</h3>
              <button
                type="button"
                onClick={() => setResolvingDispute(null)}
                className="p-1 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Outcome</label>
              <select
                value={resolveStatus}
                onChange={(e) =>
                  setResolveStatus(
                    e.target.value as 'Resolved' | 'Referred to College Grievance Authority'
                  )
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white"
              >
                <option value="Resolved">Resolved</option>
                <option value="Referred to College Grievance Authority">
                  Referred to College Grievance Authority
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Compensation Option
              </label>
              <select
                value={compensationOption}
                onChange={(e) =>
                  setCompensationOption(
                    e.target.value as
                      | 'Equivalent Replacement Item'
                      | 'Mutually Agreed Compensation'
                      | 'No Compensation Required'
                  )
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white"
              >
                <option value="No Compensation Required">No Compensation Required</option>
                <option value="Equivalent Replacement Item">Equivalent Replacement Item</option>
                <option value="Mutually Agreed Compensation">Mutually Agreed Compensation</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Resolution Summary *
              </label>
              <textarea
                required
                minLength={8}
                rows={3}
                value={resolutionSummary}
                onChange={(e) => setResolutionSummary(e.target.value)}
                placeholder="Document evidence reviewed and final outcome..."
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResolvingDispute(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-[#E6E4F0] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
              >
                Save Resolution
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
