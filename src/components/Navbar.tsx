import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { StudentPrivateProfile } from '../types/borrowbuddy';

export type AppView =
  | 'landing'
  | 'explore'
  | 'dashboard'
  | 'admin';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  user: StudentPrivateProfile | null;
  unreadNotifications: number;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenListItem: () => void;
  onLogout: () => void;
}

export function Navbar({
  currentView,
  onNavigate,
  user,
  unreadNotifications,
  onOpenAuth,
  onOpenListItem,
  onLogout,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E6E4F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single clean wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="text-xl font-bold tracking-tight text-[#1E1B4B] hover:text-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          BorrowBuddy
        </button>

        {/* Zone 2: 4-5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {currentView === 'landing' && !user ? (
            <>
              <button
                type="button"
                onClick={() => handleNav('explore')}
                className="hover:text-violet-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Items
              </button>
              <a
                href="#how-it-works"
                className="hover:text-violet-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                How It Works
              </a>
              <a
                href="#ai-estimation"
                className="hover:text-violet-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                AI Estimator
              </a>
              <a
                href="#trust-safety"
                className="hover:text-violet-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Trust & Safety
              </a>
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="hover:text-violet-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Admin
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleNav('landing')}
                className={`hover:text-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentView === 'landing' ? 'text-violet-700 font-semibold' : ''
                }`}
              >
                Home
              </button>
              <button
                type="button"
                onClick={() => handleNav('explore')}
                className={`hover:text-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentView === 'explore' ? 'text-violet-700 font-semibold' : ''
                }`}
              >
                Explore Items
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className={`hover:text-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currentView === 'dashboard' ? 'text-violet-700 font-semibold' : ''
                  }`}
                >
                  Dashboard{unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className={`hover:text-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentView === 'admin' ? 'text-violet-700 font-semibold' : ''
                }`}
              >
                Admin
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={onLogout}
                className="text-sm font-medium text-slate-600 hover:text-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="button"
                onClick={onOpenListItem}
                className="px-4 py-2 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                List an Item
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Student Login
            </button>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-violet-50 transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E6E4F0] bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-violet-50"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav('explore')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-violet-50"
          >
            Explore Items
          </button>
          {user && (
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-violet-50"
            >
              Student Dashboard {unreadNotifications > 0 ? `(${unreadNotifications} unread)` : ''}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-violet-50"
          >
            Admin Dashboard
          </button>
          <div className="pt-2 border-t border-[#E6E4F0] flex flex-col gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenListItem();
                  }}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-violet-700 rounded-xl"
                >
                  List an Item
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="w-full py-2.5 px-4 text-sm font-medium text-slate-700 border border-[#E6E4F0] rounded-xl"
                >
                  Sign Out ({user.fullName})
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth('login');
                  }}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-violet-700 rounded-xl"
                >
                  Student Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth('register');
                  }}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-violet-700 border border-violet-200 bg-violet-50/50 rounded-xl"
                >
                  Create Student Account
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
