import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  MessageSquare,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ALLOWED_CATEGORIES,
  ITEM_CONDITIONS,
} from '../types/borrowbuddy';
import type {
  CampusItem,
  ItemCategory,
  StudentPrivateProfile,
  StudentPublicProfile,
} from '../types/borrowbuddy';
import { CategoryIcon, ItemImage } from './ItemImage';

interface ExplorePageProps {
  user: StudentPrivateProfile | null;
  activeBorrowCount: number;
  maxActiveBorrowLimit: number;
  initialCategory?: ItemCategory | 'All';
  initialSearch?: string;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onStartBorrow: (item: CampusItem) => void;
  onStartMessage: (item: CampusItem) => void;
}

export function ExplorePage({
  user,
  activeBorrowCount,
  maxActiveBorrowLimit,
  initialCategory = 'All',
  initialSearch = '',
  onOpenAuth,
  onStartBorrow,
  onStartMessage,
}: ExplorePageProps) {
  const [items, setItems] = useState<CampusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCondition, setSelectedCondition] = useState('All');
  const [availabilityFilter, setAvailabilityFilter] = useState('All');

  // Detail Modal State
  const [detailData, setDetailData] = useState<{
    item: CampusItem;
    ownerProfile: StudentPublicProfile | null;
    ownerLendingCount: number;
    activeBookings: { startDate: string; expectedReturnDate: string; status: string }[];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  const fetchItems = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getItems({
        category: selectedCategory,
        q: searchQuery,
        condition: selectedCondition,
        available: availabilityFilter,
      });
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, selectedCondition, availabilityFilter]);

  const openDetail = async (itemId: string) => {
    setDetailLoading(true);
    try {
      const res = await api.getItemDetail(itemId);
      setDetailData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load item details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchItems();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header & Demo Disclosure */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E6E4F0]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B]">
            Explore Campus Items
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Browse verified student belongings across the five essential categories.
          </p>
        </div>
        <div className="text-xs text-slate-500 flex items-center gap-2">
          <Info className="w-4 h-4 text-violet-700 shrink-0" />
          <span>Sample seeded listings are labeled DEMO DATA · Student IDs are never public</span>
        </div>
      </div>

      {/* Category Segmented Filter Bar (Strictly 5 Categories + All) */}
      <div className="mt-6 flex flex-wrap items-center gap-1.5 p-1.5 bg-white border border-[#E6E4F0] rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSelectedCategory('All')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            selectedCategory === 'All'
              ? 'bg-violet-700 text-white'
              : 'text-slate-600 hover:bg-violet-50 hover:text-violet-800'
          }`}
        >
          All Categories
        </button>
        {ALLOWED_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === cat
                ? 'bg-violet-700 text-white'
                : 'text-slate-600 hover:bg-violet-50 hover:text-violet-800'
            }`}
          >
            <CategoryIcon category={cat} className="w-3.5 h-3.5" />
            <span>{cat}</span>
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="mt-4 grid sm:grid-cols-12 gap-3 bg-white border border-[#E6E4F0] rounded-2xl p-4"
      >
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by item name, brand, or model (e.g. Samsung, Casio, Mechanics)..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
          />
        </div>

        <div className="sm:col-span-2">
          <select
            value={selectedCondition}
            onChange={(e) => setSelectedCondition(e.target.value)}
            aria-label="Filter by item condition"
            className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white focus:outline-none focus:border-violet-600"
          >
            <option value="All">All Conditions</option>
            {ITEM_CONDITIONS.map((cond) => (
              <option key={cond} value={cond}>
                {cond}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            aria-label="Filter by availability"
            className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] bg-white focus:outline-none focus:border-violet-600"
          >
            <option value="All">All Statuses</option>
            <option value="true">Available Now</option>
            <option value="false">Unavailable</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full py-2 px-4 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            Search
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Item Grid */}
      {loading ? (
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white border border-[#E6E4F0] rounded-2xl overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-slate-100" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
                <div className="h-10 bg-slate-100 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E6E4F0] rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-[#1E1B4B]">No matching items found</p>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your search query or switching to All Categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
              setSelectedCondition('All');
              setAvailabilityFilter('All');
            }}
            className="mt-4 px-4 py-2 text-sm font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-xl cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const isOwner = user?.id === item.ownerId;
            return (
              <div
                key={item.id}
                className="bg-white border border-[#E6E4F0] rounded-2xl overflow-hidden flex flex-col hover:border-violet-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => openDetail(item.id)}
                  className="aspect-[4/3] w-full overflow-hidden bg-slate-50 border-b border-[#E6E4F0] cursor-pointer text-left"
                >
                  <ItemImage
                    src={item.imageUrl}
                    alt={item.title}
                    category={item.category}
                    className="w-full h-full hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col">
                  {/* Unboxed zero-pill metadata */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {item.category} · {item.condition}
                    </span>
                    <span
                      className={`font-semibold ${
                        item.isAvailable ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {item.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDetail(item.id)}
                    className="mt-2 text-left text-lg font-bold text-[#1E1B4B] hover:text-violet-700 transition-colors cursor-pointer line-clamp-1"
                  >
                    {item.title}
                  </button>

                  <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-[#E6E4F0] flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Owner: </span>
                      <span className="font-semibold text-[#1E1B4B]">{item.ownerName}</span>
                      {item.isDemo && (
                        <span className="ml-1.5 text-[11px] font-mono text-violet-700">
                          [DEMO DATA]
                        </span>
                      )}
                    </div>
                    <div className="text-right tabular-nums">
                      {item.priceEstimate.estimatedValueInr ? (
                        <span className="font-mono font-semibold text-[#1E1B4B]">
                          Est. ₹{item.priceEstimate.estimatedValueInr}
                        </span>
                      ) : (
                        <span className="text-slate-500">Value N/A</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(item.id)}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-[#1E1B4B] bg-[#FAFAFC] hover:bg-violet-50 border border-[#E6E4F0] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      disabled={!item.isAvailable || isOwner}
                      onClick={() => {
                        if (!user) {
                          onOpenAuth('login');
                        } else {
                          onStartBorrow(item);
                        }
                      }}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:bg-slate-200 disabled:text-slate-500 rounded-xl transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {isOwner
                        ? 'Your Item'
                        : !item.isAvailable
                          ? 'Unavailable'
                          : 'Borrow'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Item Detail Modal */}
      {(detailLoading || detailData) && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#E6E4F0] rounded-2xl max-w-3xl w-full p-6 sm:p-8 shadow-xl my-8">
            {detailLoading || !detailData ? (
              <div className="py-16 text-center text-sm text-slate-500">
                Loading item details...
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E6E4F0]">
                  <div>
                    <p className="text-xs text-slate-500">
                      {detailData.item.category} · {detailData.item.condition} ·{' '}
                      <span
                        className={
                          detailData.item.isAvailable
                            ? 'text-emerald-700 font-semibold'
                            : 'text-amber-700 font-semibold'
                        }
                      >
                        {detailData.item.isAvailable ? 'Available' : 'Unavailable'}
                      </span>
                      {detailData.item.isDemo ? ' · DEMO DATA' : ''}
                    </p>
                    <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#1E1B4B]">
                      {detailData.item.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailData(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                    aria-label="Close detail view"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-6 grid md:grid-cols-12 gap-6">
                  <div className="md:col-span-5 space-y-4">
                    <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6E4F0]">
                      <ItemImage
                        src={detailData.item.imageUrl}
                        alt={detailData.item.title}
                        category={detailData.item.category}
                        className="w-full h-full"
                      />
                    </div>

                    {/* Transparent Price Estimation Box */}
                    <div className="bg-[#FAFAFC] border border-[#E6E4F0] rounded-xl p-4 text-xs space-y-2">
                      <div className="flex items-center justify-between font-semibold text-[#1E1B4B]">
                        <span>Replacement Value Transparency</span>
                        <span className="font-mono text-violet-700">
                          {detailData.item.priceEstimate.statusLabel}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Detected Product</span>
                        <span className="text-[#1E1B4B] font-medium text-right">
                          {detailData.item.priceEstimate.detectedProduct}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Brand / Model</span>
                        <span className="text-[#1E1B4B] text-right">
                          {detailData.item.brand || 'Unbranded'} · {detailData.item.model || 'Standard'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Estimated Value</span>
                        <span className="font-mono font-bold text-[#1E1B4B] tabular-nums">
                          {detailData.item.priceEstimate.estimatedValueInr
                            ? `₹${detailData.item.priceEstimate.estimatedValueInr}`
                            : 'Not Available'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Price Source</span>
                        <span className="text-slate-700 text-right">
                          {detailData.item.priceEstimate.priceSource}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Last Checked · Confidence</span>
                        <span className="font-mono text-slate-700 text-right">
                          {detailData.item.priceEstimate.lastPriceCheckDate} ·{' '}
                          {detailData.item.priceEstimate.confidenceLevel}
                        </span>
                      </div>
                      {detailData.item.priceEstimate.reasoning && (
                        <p className="pt-2 border-t border-[#E6E4F0] text-slate-600 leading-relaxed">
                          {detailData.item.priceEstimate.reasoning}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-7 flex flex-col justify-between space-y-5">
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-xs font-semibold text-slate-500">Description</h3>
                        <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                          {detailData.item.description}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="p-3 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0]">
                          <p className="text-xs text-slate-500">Preferred Duration</p>
                          <p className="mt-0.5 font-semibold text-[#1E1B4B]">
                            {detailData.item.preferredDuration}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-[#FAFAFC] border border-[#E6E4F0]">
                          <p className="text-xs text-slate-500">Item Condition</p>
                          <p className="mt-0.5 font-semibold text-[#1E1B4B]">
                            {detailData.item.condition}
                          </p>
                        </div>
                      </div>

                      {detailData.item.additionalInstructions && (
                        <div>
                          <h3 className="text-xs font-semibold text-slate-500">
                            Handover &amp; Care Instructions
                          </h3>
                          <p className="mt-1 text-sm text-slate-700">
                            {detailData.item.additionalInstructions}
                          </p>
                        </div>
                      )}

                      {/* Owner Public Profile & Lending History */}
                      {detailData.ownerProfile && (
                        <div className="p-4 rounded-xl border border-[#E6E4F0] bg-violet-50/30">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ShieldCheck className="w-4 h-4 text-violet-700 shrink-0" />
                              <span className="text-sm font-bold text-[#1E1B4B]">
                                {detailData.ownerProfile.fullName}
                              </span>
                            </div>
                            <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {detailData.ownerProfile.verificationStatus}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 tabular-nums">
                            {detailData.ownerProfile.department} · Class of{' '}
                            {detailData.ownerProfile.graduationYear} · Completed{' '}
                            {detailData.ownerLendingCount} successful lends
                          </p>
                        </div>
                      )}

                      {/* Active Booking Windows */}
                      {detailData.activeBookings.length > 0 && (
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Existing Reserved Dates (Overlap Protected)</span>
                          </div>
                          <ul className="mt-1.5 space-y-1 font-mono tabular-nums">
                            {detailData.activeBookings.map((b, i) => (
                              <li key={i}>
                                {b.startDate} → {b.expectedReturnDate} ({b.status})
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Action Footer */}
                    <div className="pt-4 border-t border-[#E6E4F0] space-y-2.5">
                      {user && user.verificationStatus !== 'Verified' && (
                        <p className="text-xs text-amber-700 font-medium">
                          Your account is currently {user.verificationStatus}. Verify your college
                          email in the Dashboard before sending borrow requests.
                        </p>
                      )}
                      {user && activeBorrowCount >= maxActiveBorrowLimit && (
                        <p className="text-xs text-red-700 font-medium">
                          Smart Borrowing Limit reached ({activeBorrowCount}/{maxActiveBorrowLimit}{' '}
                          active items). Return an item first.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3">
                        {user && user.id !== detailData.item.ownerId && (
                          <button
                            type="button"
                            onClick={() => {
                              const item = detailData.item;
                              setDetailData(null);
                              onStartMessage(item);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#1E1B4B] bg-white hover:bg-violet-50 border border-[#E6E4F0] rounded-xl cursor-pointer"
                          >
                            <MessageSquare className="w-4 h-4 text-violet-700" />
                            <span>Message Owner</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={
                            !detailData.item.isAvailable ||
                            user?.id === detailData.item.ownerId ||
                            (Boolean(user) && user?.verificationStatus !== 'Verified') ||
                            (Boolean(user) && activeBorrowCount >= maxActiveBorrowLimit)
                          }
                          onClick={() => {
                            const item = detailData.item;
                            setDetailData(null);
                            if (!user) {
                              onOpenAuth('login');
                            } else {
                              onStartBorrow(item);
                            }
                          }}
                          className="flex-1 py-2.5 px-5 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:bg-slate-200 disabled:text-slate-500 rounded-xl transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {!user
                            ? 'Sign In to Send Borrow Request'
                            : user.id === detailData.item.ownerId
                              ? 'This Is Your Listing'
                              : !detailData.item.isAvailable
                                ? 'Currently Unavailable'
                                : 'Send Borrow Request'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
