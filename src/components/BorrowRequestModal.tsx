import { useState } from 'react';
import { AlertCircle, CheckSquare, ShieldCheck, X } from 'lucide-react';
import { api } from '../lib/api';
import type { CampusItem } from '../types/borrowbuddy';
import { ItemImage } from './ItemImage';

interface BorrowRequestModalProps {
  token: string;
  item: CampusItem;
  activeBorrowCount: number;
  maxActiveBorrowLimit: number;
  onClose: () => void;
  onSuccess: () => void;
}

function todayIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function BorrowRequestModal({
  token,
  item,
  activeBorrowCount,
  maxActiveBorrowLimit,
  onClose,
  onSuccess,
}: BorrowRequestModalProps) {
  const [startDate, setStartDate] = useState(todayIsoDate(0));
  const [expectedReturnDate, setExpectedReturnDate] = useState(todayIsoDate(2));
  const [purpose, setPurpose] = useState('');
  const [optionalMessage, setOptionalMessage] = useState('');

  const defaultEst = item.priceEstimate.estimatedValueInr;
  const [agreedValueInput, setAgreedValueInput] = useState(
    defaultEst ? String(defaultEst) : ''
  );

  const [replacementPolicyAccepted, setReplacementPolicyAccepted] = useState(false);
  const [borrowerConfirmed, setBorrowerConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const limitReached = activeBorrowCount >= maxActiveBorrowLimit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (limitReached) {
      setError(`Borrowing limit reached (${activeBorrowCount}/${maxActiveBorrowLimit}).`);
      return;
    }
    if (!replacementPolicyAccepted || !borrowerConfirmed) {
      setError('Please acknowledge the pre-borrow condition and item protection agreement.');
      return;
    }

    const parsedVal = agreedValueInput.trim() ? Number(agreedValueInput) : null;
    if (parsedVal !== null && (!Number.isFinite(parsedVal) || parsedVal <= 0)) {
      setError('Agreed replacement value must be a positive INR amount or left empty if N/A.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createBorrowRequest(token, {
        itemId: item.id,
        startDate,
        expectedReturnDate,
        purpose,
        optionalMessage: optionalMessage.trim() || undefined,
        agreedReplacementValueInr: parsedVal,
        replacementPolicyAccepted,
        borrowerConfirmed,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit borrow request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#E6E4F0] rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-xl my-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E6E4F0]">
          <div>
            <p className="text-xs font-semibold text-violet-700">
              Borrow Request &amp; Pre-Borrow Condition Agreement
            </p>
            <h2 className="mt-1 text-xl font-bold text-[#1E1B4B]">{item.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close borrow request modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Item Summary Strip */}
        <div className="mt-4 p-3.5 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0] flex items-center gap-4">
          <div className="w-16 h-14 rounded-lg overflow-hidden border border-[#E6E4F0] shrink-0">
            <ItemImage
              src={item.imageUrl}
              alt={item.title}
              category={item.category}
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1 text-xs space-y-1">
            <p className="font-semibold text-[#1E1B4B] truncate">
              {item.category} · Condition: {item.condition} · Owner: {item.ownerName}
            </p>
            <p className="text-slate-600 truncate">
              Brand/Model: {item.brand || 'Unbranded'} {item.model ? `(${item.model})` : ''} ·
              Preferred: {item.preferredDuration}
            </p>
            <p className="text-slate-600 tabular-nums">
              Estimated Replacement Value:{' '}
              <strong className="font-mono text-[#1E1B4B]">
                {defaultEst ? `₹${defaultEst}` : 'Price Not Available'}
              </strong>{' '}
              ({item.priceEstimate.statusLabel})
            </p>
          </div>
        </div>

        {limitReached && (
          <div className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              You currently have {activeBorrowCount} of {maxActiveBorrowLimit} maximum active
              borrowed items. Return an existing item and have the owner confirm it before sending
              new requests.
            </span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                required
                min={todayIsoDate(0)}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expected Return Date
              </label>
              <input
                type="date"
                required
                min={startDate}
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Purpose of Borrowing
            </label>
            <input
              type="text"
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g. Organic Chemistry practical session / ME201 mid-sem exam"
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Proposed Agreed Replacement Value (₹ INR)
              </label>
              <input
                type="number"
                min={1}
                value={agreedValueInput}
                onChange={(e) => setAgreedValueInput(e.target.value)}
                placeholder={defaultEst ? String(defaultEst) : 'Optional if N/A'}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] font-mono tabular-nums"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {defaultEst
                  ? `Fair range: ₹${Math.round(defaultEst * 0.6)}–₹${Math.round(defaultEst * 1.4)} (owner must also confirm)`
                  : 'For Notes/Lab Coats without retail pricing, you can leave blank or propose a fair amount.'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Message to Owner
              </label>
              <input
                type="text"
                value={optionalMessage}
                onChange={(e) => setOptionalMessage(e.target.value)}
                placeholder="Pickup location or preferred time..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
              />
            </div>
          </div>

          {/* BorrowBuddy Item Protection & Compensation Box */}
          <div className="p-4 rounded-xl bg-violet-50/50 border border-violet-200 space-y-3 text-xs text-slate-700">
            <div className="flex items-center gap-2 font-bold text-[#1E1B4B]">
              <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0" />
              <span>BorrowBuddy Item Protection &amp; Condition Agreement</span>
            </div>
            <p className="leading-relaxed">
              No compulsory cash deposit or automatic charge applies. If an item is confirmed lost or
              unreturnable after handover, the borrower may resolve via either:{' '}
              <strong>(1) Providing an equivalent replacement item</strong> or{' '}
              <strong>(2) Paying the mutually agreed compensation amount</strong>, subject to
              moderator review if disputed.
            </p>
            {item.additionalInstructions && (
              <p className="text-slate-600">
                <strong>Owner Instructions:</strong> {item.additionalInstructions}
              </p>
            )}

            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={borrowerConfirmed}
                onChange={(e) => setBorrowerConfirmed(e.target.checked)}
                className="mt-0.5 accent-violet-700"
              />
              <span>
                I acknowledge the item&apos;s pre-borrow condition (
                <strong>{item.condition}</strong>) and agree to inspect it upon handover.
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={replacementPolicyAccepted}
                onChange={(e) => setReplacementPolicyAccepted(e.target.checked)}
                className="mt-0.5 accent-violet-700"
              />
              <span>
                I accept the BorrowBuddy Item Protection terms (equivalent replacement or agreed
                compensation option; transaction closes only after owner confirms return).
              </span>
            </label>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-[#E6E4F0] hover:bg-slate-50 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || limitReached}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
            >
              <CheckSquare className="w-4 h-4" />
              <span>{submitting ? 'Sending Request...' : 'Confirm & Send Borrow Request'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
