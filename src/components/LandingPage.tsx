import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  IndianRupee,
  Lock,
  Scale,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { ItemCategory, StudentPrivateProfile } from '../types/borrowbuddy';
import { CategoryIcon, ItemImage } from './ItemImage';

interface LandingPageProps {
  user: StudentPrivateProfile | null;
  onExplore: (category?: ItemCategory) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onGoDashboard: () => void;
}

const CATEGORY_CARDS: {
  category: ItemCategory;
  subtitle: string;
  image: string;
}[] = [
  {
    category: 'Charger',
    subtitle: '20W–65W USB-C adapters & cables for library crunches',
    image: '/src/assets/images/cat_charger_1795812488790.jpg',
  },
  {
    category: 'Umbrella',
    subtitle: 'Compact windproof umbrellas for sudden campus rain',
    image: '/src/assets/images/cat_umbrella_1795812489289.jpg',
  },
  {
    category: 'Notes',
    subtitle: 'Clean handwritten lecture notebooks & solved tutorials',
    image: '/src/assets/images/cat_notes_1795812489880.jpg',
  },
  {
    category: 'Lab Coat',
    subtitle: 'Fresh cotton lab coats for chemistry & workshop practicals',
    image: '/src/assets/images/cat_lab_coat_1795812490383.jpg',
  },
  {
    category: 'Calculator',
    subtitle: 'Exam-approved scientific & engineering calculators',
    image: '/src/assets/images/cat_calculator_1795812490318.jpg',
  },
];

const FAQS = [
  {
    q: 'Who can borrow or lend items on BorrowBuddy?',
    a: 'Only verified college students with a confirmed academic email and campus verification status can list belongings or submit borrowing requests. Public visitors can browse available categories, while Student IDs and private contact emails remain hidden.',
  },
  {
    q: 'Do I need my original purchase bill or invoice to list an item?',
    a: 'No. Invoice upload is completely optional. Upload a photograph of your item and our Smart AI Item Recognition estimates the brand, model, and fair INR replacement value adjusted for its condition.',
  },
  {
    q: 'How are both the owner and borrower protected if something goes wrong?',
    a: 'Every transaction records an Item Condition & Borrowing Agreement before handover, including a mutually agreed replacement value. If an item is lost or damaged, the borrower may provide an equivalent replacement or mutually agreed compensation, backed by transparent dispute review.',
  },
  {
    q: 'What happens when I return an item?',
    a: 'The borrower clicks "Mark as Returned", which notifies the owner. Only after the owner inspects the item and clicks "Confirm Return" does the transaction close and update both students’ reliability histories.',
  },
  {
    q: 'Why is there a limit of 3 active borrowed items?',
    a: 'To keep essentials circulating fairly across campus and prevent overdue bottlenecks, students can hold up to 3 active borrowings at a time (configurable by campus administrators).',
  },
];

type FooterDocKey = 'about' | 'contact' | 'privacy' | 'terms' | null;

export function LandingPage({
  user,
  onExplore,
  onOpenAuth,
  onGoDashboard,
}: LandingPageProps) {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [footerModal, setFooterModal] = useState<FooterDocKey>(null);

  return (
    <div className="min-h-screen bg-[#FAFAFC]">
      {/* Hero Section */}
      <section className="bg-white border-b border-[#E6E4F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-wide text-violet-700 mb-3">
                Verified Campus Sharing · Five Everyday Essentials
              </p>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1E1B4B] leading-[1.1] [text-wrap:balance]">
                Don&apos;t Buy It. Borrow It!
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                BorrowBuddy connects verified college students to borrow and lend chargers,
                umbrellas, lecture notes, lab coats, and calculators—protected by AI fair-value
                estimates, condition agreements, and transparent reliability histories.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onExplore()}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explore Items
                  <ArrowRight className="w-4 h-4" />
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={onGoDashboard}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-violet-800 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open My Dashboard
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="inline-flex items-center px-5 py-3 text-sm font-semibold text-[#1E1B4B] bg-white hover:bg-violet-50 border border-[#E6E4F0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="inline-flex items-center px-5 py-3 text-sm font-semibold text-violet-800 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-[#E6E4F0] bg-violet-50">
                <img
                  src="/src/assets/images/hero_campus_sharing_1795812488771.jpg"
                  alt="College students exchanging a scientific calculator and notebook on campus"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column campus trust strip below hero split */}
          <div className="mt-12 pt-8 border-t border-[#E6E4F0] grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-2xl font-bold text-[#1E1B4B] tabular-nums">5 Essentials</p>
              <p className="mt-1 text-sm text-slate-600">
                Chargers, Umbrellas, Notes, Lab Coats & Calculators
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[#1E1B4B] tabular-nums">₹0 Deposit</p>
              <p className="mt-1 text-sm text-slate-600">
                Agreed condition records without mandatory cash holds
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[#1E1B4B] tabular-nums">3-Item Cap</p>
              <p className="mt-1 text-sm text-slate-600">
                Smart borrowing limit keeps campus gear circulating
              </p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[#1E1B4B] tabular-nums">AI Priced</p>
              <p className="mt-1 text-sm text-slate-600">
                Invoice-free photo recognition with fair INR estimates
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works - 3 Steps */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B]">
            How BorrowBuddy Works
          </h2>
          <p className="mt-2 text-slate-600">
            Three straightforward steps from urgent campus need to verified return.
          </p>
        </div>

        <div className="mt-10 grid md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-[#E6E4F0] p-6">
            <p className="text-sm font-mono font-semibold text-violet-700 tabular-nums">01.</p>
            <h3 className="mt-3 text-lg font-bold text-[#1E1B4B]">Find an Item</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Search across the five campus essentials by category, condition, brand, or live
              availability—without buying something you only need for two hours.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#E6E4F0] p-6">
            <p className="text-sm font-mono font-semibold text-violet-700 tabular-nums">02.</p>
            <h3 className="mt-3 text-lg font-bold text-[#1E1B4B]">Send a Borrow Request</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Pick your dates, state your academic need, and review the pre-borrow condition &amp;
              agreed replacement value. The owner reviews your trust history before accepting.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#E6E4F0] p-6">
            <p className="text-sm font-mono font-semibold text-violet-700 tabular-nums">03.</p>
            <h3 className="mt-3 text-lg font-bold text-[#1E1B4B]">Borrow It and Return It</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Coordinate pickup in-app, mark the item returned on handover, and get owner return
              confirmation to build a verified campus reliability record.
            </p>
          </div>
        </div>
      </section>

      {/* Five Item Categories */}
      <section className="bg-white border-y border-[#E6E4F0] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B]">
                Five Focused Campus Categories
              </h2>
              <p className="mt-2 text-slate-600">
                Strictly curated around the items students actually forget right before class or exams.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onExplore()}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View all listings
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {CATEGORY_CARDS.map((card) => (
              <button
                key={card.category}
                type="button"
                onClick={() => onExplore(card.category)}
                className="group text-left bg-[#FAFAFC] hover:bg-violet-50/60 border border-[#E6E4F0] hover:border-violet-300 rounded-2xl overflow-hidden transition-colors cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-white border-b border-[#E6E4F0]">
                  <ItemImage
                    src={card.image}
                    alt={`${card.category} category preview`}
                    category={card.category}
                    className="w-full h-full group-hover:scale-[1.03] transition-transform duration-200"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-[#1E1B4B] font-bold text-base">
                    <CategoryIcon category={card.category} className="w-4 h-4 text-violet-700 shrink-0" />
                    <span>{card.category}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{card.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* AI Price Estimation Spotlight */}
      <section id="ai-estimation" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#E6E4F0] rounded-2xl p-8 lg:p-10 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-violet-700 mb-2">
              Smart AI Item Recognition &amp; Fair Price Estimation
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B] [text-wrap:balance]">
              List belongings in seconds without digging up old purchase bills.
            </h2>
            <p className="mt-3 text-slate-600 leading-relaxed">
              Upload a photo of your charger, calculator, or umbrella. BorrowBuddy&apos;s vision AI
              identifies the category, brand, and model, then estimates a fair Indian Rupee
              replacement range adjusted for item condition—never treating unverified estimates as
              compulsory retail charges.
            </p>
            <div className="mt-6 grid sm:grid-cols-2 gap-4 text-sm text-slate-700">
              <div className="flex items-start gap-2.5">
                <Camera className="w-4 h-4 text-violet-700 mt-0.5 shrink-0" />
                <span>Invoice-free listing with optional bill upload</span>
              </div>
              <div className="flex items-start gap-2.5">
                <IndianRupee className="w-4 h-4 text-violet-700 mt-0.5 shrink-0" />
                <span>Condition-adjusted replacement value in INR</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-violet-700 mt-0.5 shrink-0" />
                <span>Honest &ldquo;Price Not Available&rdquo; for handwritten notes</span>
              </div>
              <div className="flex items-start gap-2.5">
                <FileCheck2 className="w-4 h-4 text-violet-700 mt-0.5 shrink-0" />
                <span>Owner always reviews and confirms before publishing</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#FAFAFC] border border-[#E6E4F0] rounded-xl p-6">
            <div className="flex items-center justify-between text-xs text-slate-500 pb-3 border-b border-[#E6E4F0]">
              <span>Illustrative AI Recognition Output</span>
              <span className="font-mono">AI Estimated</span>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Detected Product</span>
                <span className="font-semibold text-[#1E1B4B] text-right">Samsung 25W Charger</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Category · Condition</span>
                <span className="text-[#1E1B4B] text-right">Charger · Like New</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Fair Replacement Value</span>
                <span className="font-mono font-bold text-violet-700 tabular-nums">₹800</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Confidence Level</span>
                <span className="text-emerald-700 font-medium">High · Owner Editable</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits & Trust & Safety */}
      <section id="trust-safety" className="bg-white border-y border-[#E6E4F0] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B]">
                Built for Campus Accountability &amp; Fairness
              </h2>
              <p className="mt-3 text-slate-600 leading-relaxed">
                Lending personal gear only works when both students are protected equally.
                BorrowBuddy never relies on hidden fees or automatic penalties.
              </p>

              <div className="mt-8 space-y-5">
                <div className="flex items-start gap-3.5">
                  <ShieldCheck className="w-5 h-5 text-violet-700 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-[#1E1B4B]">
                      Pre-Borrow Condition &amp; Replacement Agreement
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Both students confirm item condition and a mutually agreed replacement value
                      before handover. Lost items can be resolved via an equivalent replacement item
                      or the agreed compensation amount.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <Users className="w-5 h-5 text-violet-700 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-[#1E1B4B]">
                      Transparent Trust History, Never Unfair Penalties
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Owners see verified statistics—on-time returns, late returns, pending returns,
                      and overdue counts separately. Unverified reports never automatically reduce a
                      student&apos;s trust standing.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <Scale className="w-5 h-5 text-violet-700 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-[#1E1B4B]">
                      Two-Step Return &amp; Grievance Referral
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Returns close only after owner inspection and confirmation. Unresolved disputes
                      give both parties room for evidence and escalate cleanly to campus moderators
                      or the college grievance authority.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3.5">
                  <Lock className="w-5 h-5 text-violet-700 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-[#1E1B4B]">Student Privacy First</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Student IDs, phone numbers, and personal emails are never exposed on public
                      item pages. All handover coordination happens inside BorrowBuddy messaging.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Benefits Grid */}
            <div className="grid sm:grid-cols-2 gap-4 content-start">
              <div className="bg-[#FAFAFC] border border-[#E6E4F0] rounded-2xl p-6">
                <p className="text-sm font-semibold text-violet-700">Save Money</p>
                <h3 className="mt-2 text-lg font-bold text-[#1E1B4B]">Zero Impulse Purchases</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Skip buying a ₹1,500 scientific calculator or spare lab coat for a single exam or
                  practical week.
                </p>
              </div>
              <div className="bg-[#FAFAFC] border border-[#E6E4F0] rounded-2xl p-6">
                <p className="text-sm font-semibold text-violet-700">Verified Peers</p>
                <h3 className="mt-2 text-lg font-bold text-[#1E1B4B]">Campus-Only Network</h3>
                <p className="mt-2 text-sm text-slate-600">
                  College email verification and admin oversight ensure every borrower is an active
                  campus student.
                </p>
              </div>
              <div className="bg-[#FAFAFC] border border-[#E6E4F0] rounded-2xl p-6">
                <p className="text-sm font-semibold text-violet-700">Zero Clutter</p>
                <h3 className="mt-2 text-lg font-bold text-[#1E1B4B]">Higher Hostel Utility</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Put idle notes, spare chargers, and extra umbrellas to good use helping classmates
                  around your hostel wing.
                </p>
              </div>
              <div className="bg-[#FAFAFC] border border-[#E6E4F0] rounded-2xl p-6">
                <p className="text-sm font-semibold text-violet-700">Fair Protection</p>
                <h3 className="mt-2 text-lg font-bold text-[#1E1B4B]">No Forced Lending</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Owners always inspect borrower stats and approve or decline requests at their own
                  discretion.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B] text-center">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 divide-y divide-[#E6E4F0] bg-white border border-[#E6E4F0] rounded-2xl overflow-hidden">
          {FAQS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-violet-50/40 transition-colors cursor-pointer"
                >
                  <span className="font-semibold text-[#1E1B4B] text-sm sm:text-base">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-violet-700' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-[#E6E4F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <span className="text-base font-bold text-[#1E1B4B]">BorrowBuddy</span>
            <p className="mt-1 text-xs text-slate-500">
              Don&apos;t Buy It. Borrow It! · Campus Peer Lending &amp; Item Protection
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <button
              type="button"
              onClick={() => setFooterModal('about')}
              className="hover:text-violet-700 transition-colors cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setFooterModal('contact')}
              className="hover:text-violet-700 transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setFooterModal('privacy')}
              className="hover:text-violet-700 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setFooterModal('terms')}
              className="hover:text-violet-700 transition-colors cursor-pointer"
            >
              Terms
            </button>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal */}
      {footerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E6E4F0] rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6E4F0]">
              <h3 className="text-lg font-bold text-[#1E1B4B] capitalize">
                {footerModal === 'privacy'
                  ? 'Privacy Policy'
                  : footerModal === 'terms'
                    ? 'Terms & Borrowing Rules'
                    : footerModal}
              </h3>
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 text-sm text-slate-600 space-y-3 leading-relaxed">
              {footerModal === 'about' && (
                <>
                  <p>
                    BorrowBuddy helps verified college students borrow and lend everyday campus
                    essentials—Chargers, Umbrellas, Notes, Lab Coats, and Calculators—without
                    unnecessary purchases.
                  </p>
                  <p>
                    Built with transparent trust statistics, AI-assisted replacement estimates, and
                    fair dispute resolution.
                  </p>
                </>
              )}
              {footerModal === 'contact' && (
                <>
                  <p>
                    For campus onboarding, verification support, or grievance escalation assistance,
                    reach the Student Lending Desk via the in-app Disputes &amp; Reports center or
                    contact your campus moderator office.
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    Campus Support Desk · support@borrowbuddy.campus
                  </p>
                </>
              )}
              {footerModal === 'privacy' && (
                <>
                  <p>
                    BorrowBuddy never publicly displays Student IDs, passwords, phone numbers, or
                    personal college emails. Only verified display names, department/year, and
                    confirmed borrowing reliability metrics are shown to potential lenders.
                  </p>
                  <p>
                    Authentication tokens are kept strictly in active memory and cleared on logout.
                  </p>
                </>
              )}
              {footerModal === 'terms' && (
                <>
                  <p>
                    Students may hold up to 3 active borrowed items simultaneously unless configured
                    otherwise by campus administrators. Every borrowing requires pre-borrow condition
                    acknowledgment from both borrower and owner.
                  </p>
                  <p>
                    Unresolved compensation disputes may be referred to the designated College
                    Student Grievance Redressal Authority.
                  </p>
                </>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setFooterModal(null)}
                className="px-4 py-2 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
