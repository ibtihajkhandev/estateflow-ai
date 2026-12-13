import { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthScreen() {
  const {
    signInWithEmail,
    registerWithEmail,
    signInWithGoogle,
    authBusy,
    authError,
    clearAuthError,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    if (mode === 'login') {
      await signInWithEmail(email, password);
    } else {
      await registerWithEmail(displayName, email, password);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <svg
            viewBox="0 0 32 32"
            className="w-11 h-11 shadow-sm rounded-xl"
            aria-hidden="true"
          >
            <rect width="32" height="32" rx="8" fill="#2563EB" />
            <path
              d="M8 22V12.5L16 7.5L24 12.5V22H19.5V15.5H12.5V22H8Z"
              fill="#ffffff"
            />
            <path d="M14.5 22V17.5H17.5V22H14.5Z" fill="#CCFBF1" />
          </svg>
          <div>
            <h1 className="font-display text-[26px] font-bold tracking-tight text-on-surface">
              EstateFlow<span className="text-primary"> AI</span>
            </h1>
            <p className="text-[13px] text-on-surface-variant mt-0.5">
              AI-powered Real Estate Lead Management Platform
            </p>
          </div>
        </div>

        {/* Auth Card */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-sm p-6 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-surface-container-low rounded-xl">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 rounded-lg text-[13px] font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 rounded-lg text-[13px] font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-error/10 border border-error/25 text-error text-[12px] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{authError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-[12px] font-semibold text-on-surface-variant mb-1"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-display-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Agency Admin"
                    className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-[12px] font-semibold text-on-surface-variant mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 pl-9 pr-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[12px] font-semibold text-on-surface-variant mb-1"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'login' ? 'Enter password' : 'Minimum 6 characters'
                  }
                  className="w-full h-10 pl-9 pr-10 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-outline hover:text-on-surface"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-10 rounded-lg bg-primary hover:bg-tertiary disabled:opacity-60 text-on-primary text-[13px] font-semibold shadow-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {mode === 'login' ? 'Sign In to Workspace' : 'Create Account'}
              </span>
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-outline-variant" />
            <span className="text-[11px] font-medium text-outline uppercase tracking-wider">
              or
            </span>
            <div className="flex-1 h-px bg-outline-variant" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signInWithGoogle()}
            className="w-full h-10 rounded-lg bg-surface-container-low hover:bg-surface-container border border-outline-variant text-on-surface text-[13px] font-semibold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[12px] text-outline">
          <ShieldCheck className="w-4 h-4 text-secondary" />
          <span>Protected by Firebase Authentication · Portfolio MVP</span>
        </div>
      </div>
    </div>
  );
}
