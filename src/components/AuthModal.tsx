import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, Shield, Upload, X } from 'lucide-react';
import { api } from '../lib/api';
import type { StudentPrivateProfile, StudentPublicProfile } from '../types/borrowbuddy';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
  onSuccess: (token: string, user: StudentPrivateProfile) => void;
}

export function AuthModal({ initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [demoStudents, setDemoStudents] = useState<StudentPublicProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [collegeEmail, setCollegeEmail] = useState('');
  const [studentId, setStudentId] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [graduationYear, setGraduationYear] = useState('2027');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);

  // Forgot/Reset fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');

  useEffect(() => {
    api
      .getDemoStudents()
      .then((res) => setDemoStudents(res.students))
      .catch(() => {});
  }, []);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Profile image must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(loginEmail, loginPassword);
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        fullName,
        collegeEmail,
        studentId,
        password,
        confirmPassword,
        department,
        graduationYear,
        avatarUrl,
      });
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (userId: string) => {
    setError('');
    setLoading(true);
    try {
      const res = await api.demoLogin(userId);
      onSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (resetStep === 'request') {
        const res = await api.forgotPassword(forgotEmail);
        setInfoMsg(res.message);
        if (res.previewResetCode) {
          setPreviewResetCode(res.previewResetCode);
          setResetCode(res.previewResetCode);
        }
        setResetStep('confirm');
      } else {
        const res = await api.resetPassword(forgotEmail, resetCode, newPassword);
        setInfoMsg(res.message);
        setMode('login');
        setLoginEmail(forgotEmail);
        setResetStep('request');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#E6E4F0] rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-xl my-8">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E6E4F0]">
          <div>
            <h2 className="text-xl font-bold text-[#1E1B4B]">
              {mode === 'login'
                ? 'Student Sign In'
                : mode === 'register'
                  ? 'Create Verified Student Account'
                  : 'Reset Student Password'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Only verified college students can borrow or list campus items. Student IDs remain
              private.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'login' ? 'bg-white text-[#1E1B4B] shadow-xs' : 'text-slate-600'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'register' ? 'bg-white text-[#1E1B4B] shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign Up
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('forgot');
              setError('');
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'forgot' ? 'bg-white text-[#1E1B4B] shadow-xs' : 'text-slate-600'
            }`}
          >
            Forgot Password
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                College Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="name@college.edu or name@iitb.ac.in"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Aarav Patel"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  College Email
                </label>
                <input
                  type="email"
                  required
                  value={collegeEmail}
                  onChange={(e) => setCollegeEmail(e.target.value)}
                  placeholder="aarav@iitb.ac.in"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Student ID (Private — Never Shown Publicly)
                </label>
                <input
                  type="text"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="e.g. 24B0512"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Year</label>
                  <input
                    type="text"
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password (8+ chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-violet-700 hover:text-violet-900 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{avatarUrl ? 'Profile picture attached' : 'Profile Picture (optional)'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
              >
                {loading ? 'Creating account...' : 'Register & Verify Email'}
              </button>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registered College Email
              </label>
              <input
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="name@college.edu"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E6E4F0] focus:outline-none focus:border-violet-600"
              />
            </div>

            {resetStep === 'confirm' && (
              <>
                {previewResetCode && (
                  <div className="p-3 rounded-xl bg-violet-50 border border-violet-200 text-xs text-violet-900 flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-violet-700 shrink-0" />
                    <span>
                      Preview reset code: <strong className="font-mono">{previewResetCode}</strong>
                    </span>
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reset Code
                    </label>
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      New Password (8+ chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E6E4F0]"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-xl cursor-pointer"
            >
              {loading
                ? 'Processing...'
                : resetStep === 'request'
                  ? 'Send Password Reset Code'
                  : 'Reset Password'}
            </button>
          </form>
        )}

        {/* Clearly Labeled DEMO DATA Instant Preview Sign-In */}
        <div className="mt-7 pt-5 border-t border-[#E6E4F0]">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E1B4B]">
              <Shield className="w-4 h-4 text-violet-700" />
              <span>DEMO DATA · Instant Preview Student Sign-In</span>
            </div>
            <span className="text-[11px] text-slate-500">Seeded sample profiles</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {demoStudents.map((stu) => (
              <button
                key={stu.id}
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(stu.id)}
                className="text-left p-3 rounded-xl border border-[#E6E4F0] hover:border-violet-300 hover:bg-violet-50/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#1E1B4B]">{stu.fullName}</span>
                  <span className="text-[11px] font-medium text-violet-700">
                    {stu.verificationStatus === 'Verified'
                      ? stu.trustStats.standingLabel
                      : stu.verificationStatus}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Borrowed {stu.trustStats.totalBorrowed} · Returned{' '}
                  {stu.trustStats.successfullyReturned} · Pending{' '}
                  {stu.trustStats.currentlyPending}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
