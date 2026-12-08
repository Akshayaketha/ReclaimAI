import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useReclaim } from '../services/store';
import { BrandLogo } from './BrandLogo';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CampusObjectsIllustration: React.FC = () => (
  <svg
    viewBox="0 0 420 270"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full max-w-[390px]"
    aria-hidden="true"
  >
    {/* Subtle decorative backdrop geometry */}
    <circle cx="96" cy="114" r="76" fill="#EDEAFD" />
    <rect x="206" y="34" width="166" height="166" rx="34" fill="#F1F0FA" />
    <circle cx="332" cy="204" r="38" fill="#E6E2FA" />

    {/* Connecting dashed intelligence path */}
    <path
      d="M84 190C132 152 178 158 214 134C250 110 278 72 332 94"
      stroke="#A99CEB"
      strokeWidth="2"
      strokeDasharray="5 6"
      strokeLinecap="round"
    />
    <circle cx="214" cy="134" r="6" fill="#6558D3" />

    {/* Backpack (Top Left Card) */}
    <g transform="translate(46 42)">
      <rect width="108" height="114" rx="20" fill="#FFFFFF" stroke="#E2E0F2" strokeWidth="1.5" />
      <path
        d="M42 36C42 29.373 47.373 24 54 24C60.627 24 66 29.373 66 36"
        stroke="#6558D3"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="30" y="36" width="48" height="54" rx="14" fill="#F1F0FA" stroke="#6558D3" strokeWidth="2.2" />
      <rect x="38" y="60" width="32" height="20" rx="6" fill="#FFFFFF" stroke="#6558D3" strokeWidth="1.8" />
      <line x1="46" y1="67" x2="62" y2="67" stroke="#6558D3" strokeWidth="2" strokeLinecap="round" />
    </g>

    {/* Headphones (Top Right Card) */}
    <g transform="translate(248 26)">
      <rect width="124" height="106" rx="20" fill="#FFFFFF" stroke="#E2E0F2" strokeWidth="1.5" />
      <path
        d="M38 58V51C38 37.745 48.745 27 62 27C75.255 27 86 37.745 86 51V58"
        stroke="#202433"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect x="32" y="54" width="13" height="26" rx="6.5" fill="#6558D3" />
      <rect x="79" y="54" width="13" height="26" rx="6.5" fill="#6558D3" />
    </g>

    {/* Books Stack (Bottom Left-Center) */}
    <g transform="translate(108 156)">
      <rect width="136" height="86" rx="18" fill="#FFFFFF" stroke="#E2E0F2" strokeWidth="1.5" />
      <rect x="24" y="24" width="88" height="16" rx="5" fill="#EDEAFD" stroke="#6558D3" strokeWidth="1.8" />
      <rect x="30" y="45" width="76" height="17" rx="5" fill="#F8F8F6" stroke="#202433" strokeWidth="1.8" />
      <line x1="40" y1="53.5" x2="66" y2="53.5" stroke="#777D8C" strokeWidth="1.8" strokeLinecap="round" />
    </g>

    {/* Keys (Bottom Right) */}
    <g transform="translate(264 152)">
      <rect width="108" height="84" rx="18" fill="#FFFFFF" stroke="#E2E0F2" strokeWidth="1.5" />
      <circle cx="40" cy="42" r="12" fill="#F1F0FA" stroke="#6558D3" strokeWidth="2.4" />
      <circle cx="40" cy="42" r="4" fill="#6558D3" />
      <path d="M52 42H80M71 42V50M79 42V48" stroke="#202433" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  </svg>
);

const AuthSplitShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setView } = useReclaim();

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#202433] lg:grid lg:grid-cols-12">
      {/* Left Brand Showcase */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[#EAEAF0] bg-white px-10 py-10 lg:col-span-5 lg:flex xl:px-14 xl:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#F1F0FA]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -bottom-20 h-64 w-64 rounded-full bg-[#F1F0FA]/80"
        />

        <div className="relative z-10">
          <BrandLogo onClick={() => setView('landing')} />
        </div>

        <div className="relative z-10 my-auto py-8">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#202433] xl:text-[34px] xl:leading-[1.15]">
            Your belongings deserve a way back.
          </h1>
          <p className="mt-3.5 max-w-md text-[15px] leading-relaxed text-[#777D8C]">
            An intelligent campus recovery platform powered by AI. Find what you&apos;ve lost and
            reconnect with what matters.
          </p>

          <div className="mt-8">
            <CampusObjectsIllustration />
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-[#EAEAF0] pt-5 text-xs text-[#777D8C]">
          <span className="font-medium text-[#202433]">
            Smarter recovery. Powered by intelligence.
          </span>
          <button
            type="button"
            onClick={() => setView('landing')}
            className="inline-flex items-center gap-1 font-medium text-[#6558D3] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </button>
        </div>
      </aside>

      {/* Right Auth Form Column */}
      <main className="flex min-h-screen flex-col justify-between px-4 py-8 sm:px-8 lg:col-span-7 lg:px-12">
        <div className="flex items-center justify-between lg:hidden">
          <BrandLogo onClick={() => setView('landing')} />
          <button
            type="button"
            onClick={() => setView('landing')}
            className="text-xs font-medium text-[#777D8C] hover:text-[#202433]"
          >
            Back to home
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-[440px] flex-1 items-center py-8">
          {children}
        </div>

        <p className="text-center text-xs text-[#777D8C]">
          RECLAIM AI · Campus Lost &amp; Found Intelligence
        </p>
      </main>
    </div>
  );
};

export const AuthPages: React.FC<{ mode: 'login' | 'signup' | 'forgot-password' }> = ({ mode }) => {
  const {
    setView,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    signInWithGoogle,
    signInWithDemoAccount,
    firebaseAuthAvailable,
    demoEmailHint,
    authError,
    clearAuthError,
  } = useReclaim();

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Sign up state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [institution, setInstitution] = useState('Northgate University');
  const [studentId, setStudentId] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Forgot password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  // Shared UX state
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formBannerError, setFormBannerError] = useState<string | null>(null);

  useEffect(() => {
    clearAuthError();
    setFieldErrors({});
    setFormBannerError(null);
    setResetSent(false);
  }, [mode, clearAuthError]);

  const activeError = formBannerError || authError;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormBannerError(null);
    clearAuthError();

    const errors: Record<string, string> = {};
    if (!loginEmail.trim()) {
      errors.loginEmail = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(loginEmail.trim())) {
      errors.loginEmail = 'Enter a valid email address.';
    }
    if (!loginPassword) {
      errors.loginPassword = 'Password is required.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await signInWithEmail(loginEmail, loginPassword, rememberMe);
    } catch (err) {
      setFormBannerError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormBannerError(null);
    clearAuthError();

    const errors: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name.';
    }
    if (!signupEmail.trim()) {
      errors.signupEmail = 'College email address is required.';
    } else if (!EMAIL_REGEX.test(signupEmail.trim())) {
      errors.signupEmail = 'Please enter a valid email address.';
    }
    if (!institution.trim()) {
      errors.institution = 'College or institution name is required.';
    }
    if (!signupPassword || signupPassword.length < 8) {
      errors.signupPassword = 'Password must be at least 8 characters long.';
    }
    if (confirmPassword !== signupPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (!acceptedTerms) {
      errors.acceptedTerms = 'Please accept the campus terms to create an account.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await signUpWithEmail({
        fullName,
        email: signupEmail,
        password: signupPassword,
        institution,
        studentId,
      });
    } catch (err) {
      setFormBannerError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormBannerError(null);
    clearAuthError();

    const errors: Record<string, string> = {};
    if (!resetEmail.trim()) {
      errors.resetEmail = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(resetEmail.trim())) {
      errors.resetEmail = 'Please enter a valid email address.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await sendPasswordReset(resetEmail);
      setResetSent(true);
    } catch (err) {
      setFormBannerError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormBannerError(null);
    clearAuthError();
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setFormBannerError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleDemoQuickSignIn = async () => {
    setFormBannerError(null);
    clearAuthError();
    setDemoLoading(true);
    try {
      await signInWithDemoAccount();
    } catch (err) {
      setFormBannerError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <AuthSplitShell>
      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="w-full rounded-2xl border border-[#EAEAF0] bg-white p-7 shadow-sm sm:p-8"
        >
          {mode === 'login' && (
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
                Welcome back!
              </h2>
              <p className="mt-1 text-sm text-[#777D8C]">
                Sign in to continue to RECLAIM AI.
              </p>

              {activeError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{activeError}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} noValidate className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-semibold text-[#202433]"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@university.edu"
                    className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#202433] placeholder:text-[#777D8C]/60 focus:outline-none focus:ring-2 ${
                      fieldErrors.loginEmail
                        ? 'border-rose-400 focus:ring-rose-200'
                        : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                    }`}
                  />
                  {fieldErrors.loginEmail && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.loginEmail}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-xs font-semibold text-[#202433]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`w-full rounded-xl border bg-white py-2.5 pr-10 pl-3.5 text-sm text-[#202433] placeholder:text-[#777D8C]/60 focus:outline-none focus:ring-2 ${
                        fieldErrors.loginPassword
                          ? 'border-rose-400 focus:ring-rose-200'
                          : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-[#777D8C] hover:text-[#202433]"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.loginPassword && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.loginPassword}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#777D8C]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-[#EAEAF0] text-[#6558D3] focus:ring-[#6558D3]/30"
                    />
                    <span>Remember me</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setView('forgot-password')}
                    className="text-xs font-semibold text-[#6558D3] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting || demoLoading || googleLoading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Sign In
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#EAEAF0]" />
                <span className="text-[11px] font-semibold tracking-wider text-[#777D8C]">OR</span>
                <div className="h-px flex-1 bg-[#EAEAF0]" />
              </div>

              <div className="space-y-2.5">
                {firebaseAuthAvailable && (
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={submitting || demoLoading || googleLoading}
                    className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#EAEAF0] bg-white px-4 py-2.5 text-sm font-semibold text-[#202433] transition hover:bg-[#F8F8F6] disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#6558D3]" />
                    ) : (
                      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                    )}
                    Continue with Google
                  </button>
                )}

                {/* Clearly Labelled Demo Mode for Judges */}
                <div className="rounded-xl border border-[#EAEAF0] bg-[#F8F8F6] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#202433]">
                      <Sparkles className="h-3.5 w-3.5 text-[#6558D3]" />
                      Demo Mode (Evaluation Account)
                    </span>
                    <span className="rounded-md bg-[#F1F0FA] px-2 py-0.5 text-[10px] font-semibold text-[#6558D3]">
                      Instant Access
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#777D8C]">
                    Preview all 5 AI agents immediately as <span className="font-mono text-[#202433]">{demoEmailHint}</span>{' '}
                    without creating a Firebase password.
                  </p>
                  <button
                    type="button"
                    onClick={handleDemoQuickSignIn}
                    disabled={submitting || demoLoading || googleLoading}
                    className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#6558D3]/30 bg-white px-3 py-2 text-xs font-semibold text-[#6558D3] transition hover:bg-[#F1F0FA] disabled:opacity-60"
                  >
                    {demoLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" />
                    )}
                    Enter Demo Workspace
                  </button>
                </div>
              </div>

              <p className="mt-6 text-center text-xs text-[#777D8C]">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => setView('signup')}
                  className="font-semibold text-[#6558D3] hover:underline"
                >
                  Create an account
                </button>
              </p>
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
                Create your account
              </h2>
              <p className="mt-1 text-sm text-[#777D8C]">
                Join your campus recovery network in seconds.
              </p>

              {activeError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{activeError}</span>
                </div>
              )}

              <form onSubmit={handleSignUpSubmit} noValidate className="mt-5 space-y-3.5">
                <div>
                  <label
                    htmlFor="signup-name"
                    className="mb-1 block text-xs font-semibold text-[#202433]"
                  >
                    Full name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Akshaya Nair"
                    className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#202433] placeholder:text-[#777D8C]/60 focus:outline-none focus:ring-2 ${
                      fieldErrors.fullName
                        ? 'border-rose-400 focus:ring-rose-200'
                        : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signup-email"
                    className="mb-1 block text-xs font-semibold text-[#202433]"
                  >
                    College email address
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="name@university.edu"
                    className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#202433] placeholder:text-[#777D8C]/60 focus:outline-none focus:ring-2 ${
                      fieldErrors.signupEmail
                        ? 'border-rose-400 focus:ring-rose-200'
                        : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                    }`}
                  />
                  {fieldErrors.signupEmail && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.signupEmail}</p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="signup-institution"
                      className="mb-1 block text-xs font-semibold text-[#202433]"
                    >
                      College / Institution
                    </label>
                    <input
                      id="signup-institution"
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="Northgate University"
                      className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-[#202433] focus:outline-none focus:ring-2 ${
                        fieldErrors.institution
                          ? 'border-rose-400 focus:ring-rose-200'
                          : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                      }`}
                    />
                    {fieldErrors.institution && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.institution}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="signup-student-id"
                      className="mb-1 block text-xs font-semibold text-[#202433]"
                    >
                      Student ID <span className="font-normal text-[#777D8C]">(Optional)</span>
                    </label>
                    <input
                      id="signup-student-id"
                      type="text"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      placeholder="NU-2026-0192"
                      className="w-full rounded-xl border border-[#EAEAF0] bg-white px-3.5 py-2 text-sm text-[#202433] focus:border-[#6558D3] focus:outline-none focus:ring-2 focus:ring-[#6558D3]/15"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="signup-password"
                      className="mb-1 block text-xs font-semibold text-[#202433]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="signup-password"
                        type={showSignupPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="Min. 8 chars"
                        className={`w-full rounded-xl border bg-white py-2 pr-9 pl-3.5 text-sm text-[#202433] focus:outline-none focus:ring-2 ${
                          fieldErrors.signupPassword
                            ? 'border-rose-400 focus:ring-rose-200'
                            : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPass((p) => !p)}
                        aria-label={showSignupPass ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex items-center px-2.5 text-[#777D8C] hover:text-[#202433]"
                      >
                        {showSignupPass ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.signupPassword && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.signupPassword}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="signup-confirm-password"
                      className="mb-1 block text-xs font-semibold text-[#202433]"
                    >
                      Confirm password
                    </label>
                    <div className="relative">
                      <input
                        id="signup-confirm-password"
                        type={showConfirmPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className={`w-full rounded-xl border bg-white py-2 pr-9 pl-3.5 text-sm text-[#202433] focus:outline-none focus:ring-2 ${
                          fieldErrors.confirmPassword
                            ? 'border-rose-400 focus:ring-rose-200'
                            : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass((p) => !p)}
                        aria-label={showConfirmPass ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute inset-y-0 right-0 flex items-center px-2.5 text-[#777D8C] hover:text-[#202433]"
                      >
                        {showConfirmPass ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.confirmPassword}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="inline-flex cursor-pointer items-start gap-2.5 text-xs text-[#777D8C]">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[#EAEAF0] text-[#6558D3] focus:ring-[#6558D3]/30"
                    />
                    <span>
                      I agree to the campus lost-and-found verification policies and confirm my
                      reported item details will remain truthful.
                    </span>
                  </label>
                  {fieldErrors.acceptedTerms && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.acceptedTerms}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Account
                </button>
              </form>

              <p className="mt-5 text-center text-xs text-[#777D8C]">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="font-semibold text-[#6558D3] hover:underline"
                >
                  Sign in
                </button>
              </p>
            </div>
          )}

          {mode === 'forgot-password' && (
            <div>
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1F0FA] text-[#6558D3]">
                <Mail className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#202433]">
                Reset your password
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#777D8C]">
                Enter the email address associated with your account and we&apos;ll send a recovery
                link.
              </p>

              {activeError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{activeError}</span>
                </div>
              )}

              {resetSent ? (
                <div className="mt-6 rounded-xl border border-[#259B72]/30 bg-[#EAF7F2] p-4">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#259B72]" />
                    <div>
                      <p className="text-sm font-semibold text-[#202433]">
                        Password reset link sent
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#777D8C]">
                        Check <span className="font-medium text-[#202433]">{resetEmail}</span> for
                        instructions to set a new password.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleResetSubmit} noValidate className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="mb-1.5 block text-xs font-semibold text-[#202433]"
                    >
                      Email address
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#202433] placeholder:text-[#777D8C]/60 focus:outline-none focus:ring-2 ${
                        fieldErrors.resetEmail
                          ? 'border-rose-400 focus:ring-rose-200'
                          : 'border-[#EAEAF0] focus:border-[#6558D3] focus:ring-[#6558D3]/15'
                      }`}
                    />
                    {fieldErrors.resetEmail && (
                      <p className="mt-1 text-xs text-rose-600">{fieldErrors.resetEmail}</p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6558D3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5548C2] disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Send Reset Link
                  </button>
                </form>
              )}

              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6558D3] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Login
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </AuthSplitShell>
  );
};
