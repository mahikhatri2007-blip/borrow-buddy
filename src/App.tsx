import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { BorrowRequestModal } from './components/BorrowRequestModal';
import { ExplorePage } from './components/ExplorePage';
import { LandingPage } from './components/LandingPage';
import { ListItemModal } from './components/ListItemModal';
import { Navbar, type AppView } from './components/Navbar';
import { StudentDashboard } from './components/StudentDashboard';
import { api } from './lib/api';
import type {
  CampusItem,
  ItemCategory,
  StudentPrivateProfile,
} from './types/borrowbuddy';

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<StudentPrivateProfile | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [activeBorrowCount, setActiveBorrowCount] = useState(0);
  const [maxActiveBorrowLimit, setMaxActiveBorrowLimit] = useState(3);

  const [exploreCategory, setExploreCategory] = useState<ItemCategory | 'All'>('All');
  const [exploreSearch, setExploreSearch] = useState('');

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [listModalState, setListModalState] = useState<{
    open: boolean;
    editItem?: CampusItem | null;
  }>({ open: false, editItem: null });
  const [borrowTargetItem, setBorrowTargetItem] = useState<CampusItem | null>(null);
  const [messageContext, setMessageContext] = useState<{ item: CampusItem } | null>(null);

  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const refreshHeaderStats = async (activeToken: string) => {
    try {
      const res = await api.getDashboard(activeToken);
      setUnreadNotifications(res.notifications.filter((n) => !n.read).length);
      setActiveBorrowCount(res.activeBorrowCount);
      setMaxActiveBorrowLimit(res.maxActiveBorrowLimit);
      setUser(res.user);
    } catch {
      // Ignore if token expired
    }
  };

  useEffect(() => {
    if (token) {
      refreshHeaderStats(token);
    } else {
      setUnreadNotifications(0);
      setActiveBorrowCount(0);
    }
  }, [token, refreshTrigger]);

  const handleAuthSuccess = (newToken: string, newUser: StudentPrivateProfile) => {
    setToken(newToken);
    setUser(newUser);
    setAuthModalMode(null);
    setView('dashboard');
    setRefreshTrigger((n) => n + 1);
  };

  const handleLogout = async () => {
    if (token) {
      await api.logout(token).catch(() => {});
    }
    setToken(null);
    setUser(null);
    setView('landing');
  };

  const handleExplore = (category?: ItemCategory, query?: string) => {
    setExploreCategory(category || 'All');
    setExploreSearch(query || '');
    setView('explore');
  };

  const handleOpenListItem = (editItem?: CampusItem) => {
    if (!token || !user) {
      setAuthModalMode('login');
      return;
    }
    setListModalState({ open: true, editItem: editItem || null });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFC]">
      <Navbar
        currentView={view}
        onNavigate={(next) => {
          if (next === 'dashboard' && !user) {
            setAuthModalMode('login');
          } else {
            setView(next);
          }
        }}
        user={user}
        unreadNotifications={unreadNotifications}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
        onOpenListItem={() => handleOpenListItem()}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {view === 'landing' && (
          <LandingPage
            user={user}
            onExplore={(cat) => handleExplore(cat)}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
            onGoDashboard={() => setView('dashboard')}
          />
        )}

        {view === 'explore' && (
          <ExplorePage
            key={`${exploreCategory}:${exploreSearch}:${refreshTrigger}`}
            user={user}
            activeBorrowCount={activeBorrowCount}
            maxActiveBorrowLimit={maxActiveBorrowLimit}
            initialCategory={exploreCategory}
            initialSearch={exploreSearch}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
            onStartBorrow={(item) => setBorrowTargetItem(item)}
            onStartMessage={(item) => {
              if (!user) {
                setAuthModalMode('login');
              } else {
                setMessageContext({ item });
                setView('dashboard');
              }
            }}
          />
        )}

        {view === 'dashboard' && token && user && (
          <StudentDashboard
            token={token}
            user={user}
            initialMessageContext={messageContext}
            onUserUpdated={setUser}
            onExplore={(cat, q) => handleExplore(cat, q)}
            onOpenListItem={(editItem) => handleOpenListItem(editItem)}
            refreshTrigger={refreshTrigger}
          />
        )}

        {view === 'admin' && (
          <AdminDashboard
            adminToken={adminToken}
            onAdminTokenChange={setAdminToken}
            onDataMutated={() => setRefreshTrigger((n) => n + 1)}
          />
        )}
      </main>

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {listModalState.open && token && (
        <ListItemModal
          token={token}
          editItem={listModalState.editItem}
          onClose={() => setListModalState({ open: false, editItem: null })}
          onSaved={() => {
            setListModalState({ open: false, editItem: null });
            setRefreshTrigger((n) => n + 1);
            if (view !== 'dashboard' && view !== 'explore') {
              setView('dashboard');
            }
          }}
        />
      )}

      {borrowTargetItem && token && (
        <BorrowRequestModal
          token={token}
          item={borrowTargetItem}
          activeBorrowCount={activeBorrowCount}
          maxActiveBorrowLimit={maxActiveBorrowLimit}
          onClose={() => setBorrowTargetItem(null)}
          onSuccess={() => {
            setBorrowTargetItem(null);
            setRefreshTrigger((n) => n + 1);
            setView('dashboard');
          }}
        />
      )}
    </div>
  );
}
