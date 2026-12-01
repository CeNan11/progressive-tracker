import React, { useState } from 'react';
import { Dumbbell, Eye, EyeOff, ArrowRight, User, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LiquidEmberBackground } from '../components/common/LiquidEmberBackground';

type AuthMode = 'login' | 'register' | 'claim';

export const AuthPage: React.FC = () => {
  const { hasUnclaimedOwner, ownerWorkoutCount, login, register, claimOwner } = useAuth();
  const [mode, setMode] = useState<AuthMode>(hasUnclaimedOwner ? 'claim' : 'login');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode !== 'login' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setSubmitting(true);
      if (mode === 'login') {
        await login(username, password);
      } else if (mode === 'claim') {
        await claimOwner({ username, password });
      } else {
        await register({ username, password });
      }
    } catch (err: any) {
      setError(err?.message || 'Could not sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0A0B0E] text-tracker-text flex flex-col justify-between">
      {/* Continuous Uniform Diagonal Ember Shader Background */}
      <LiquidEmberBackground />
      <div
        className="pointer-events-none fixed inset-0 z-[1] opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 85% 80% at 50% 50%, black 30%, transparent 90%)',
          WebkitMaskImage: 'radial-gradient(ellipse 85% 80% at 50% 50%, black 30%, transparent 90%)',
        }}
      />

      {/* Full-Width Top Editorial Bar */}
      <header className="relative z-10 w-full px-6 sm:px-10 lg:px-14 xl:px-20 py-6 flex items-center justify-between border-b border-white/[0.07]">
        <div className="inline-flex items-center gap-3 select-none">
          <div className="w-10 h-10 rounded-xl bg-white/[0.06] backdrop-blur-md border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center text-[#FF6B35]">
            <Dumbbell className="w-5 h-5" />
          </div>
          <span className="font-display text-sm font-extrabold tracking-[0.22em] uppercase text-white">
            OVERLOAD
          </span>
        </div>

        <span className="hidden sm:inline-block font-display text-xs font-semibold tracking-[0.2em] uppercase text-white/45 select-none">
          PROGRESSIVE DUMBBELL LOG
        </span>
      </header>

      {/* Full-Viewport Center Stage */}
      <main className="relative z-10 flex-1 w-full px-6 sm:px-10 lg:px-14 xl:px-20 py-10 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left: Viewport-Scaled Monumental Poster Typography */}
        <div className="lg:col-span-7 xl:col-span-8 select-none">
          <h1
            className="font-display font-extrabold tracking-[-0.05em] leading-[0.89]"
            style={{ fontSize: 'clamp(3.4rem, 8.2vw, 9.25rem)' }}
          >
            <span
              className="block bg-clip-text text-transparent"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #FFFFFF 0%, #E2E5EC 58%, #9AA1B0 100%)',
              }}
            >
              BEAT
            </span>
            <span
              className="block bg-clip-text text-transparent"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #F5F7FA 0%, #D4D8E2 55%, #8991A3 100%)',
              }}
            >
              YOUR LAST
            </span>
            <span
              className="block bg-clip-text text-transparent animate-ember-text"
              style={{
                backgroundImage:
                  'linear-gradient(120deg, #FF5A1F 0%, #FFB067 28%, #FFF0E3 50%, #FF6B2B 72%, #D93B08 100%)',
                filter: 'drop-shadow(0 14px 36px rgba(255, 90, 31, 0.28))',
              }}
            >
              SESSION.
            </span>
          </h1>
        </div>

        {/* Right: Substantial Warm Obsidian Smoked-Glass Monolith */}
        <div className="lg:col-span-5 xl:col-span-4 w-full max-w-[440px] lg:ml-auto">
          <div
            className="relative rounded-3xl overflow-hidden border border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_32px_72px_-12px_rgba(0,0,0,0.68)]"
            style={{
              backgroundColor: 'rgba(13, 9, 8, 0.56)',
              backdropFilter: 'blur(28px) saturate(130%)',
              WebkitBackdropFilter: 'blur(28px) saturate(130%)',
            }}
          >
            <div
              className="pointer-events-none absolute top-0 left-8 right-8 h-px"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)',
              }}
            />

            <form onSubmit={handleSubmit} className="p-8 sm:p-10 space-y-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-2xl sm:text-[28px] font-bold tracking-[-0.03em] text-white">
                  {mode === 'claim'
                    ? 'Claim your log'
                    : mode === 'login'
                      ? 'Welcome back'
                      : 'Start your log'}
                </h2>
                {mode === 'claim' && hasUnclaimedOwner && ownerWorkoutCount > 0 && (
                  <span className="text-[11px] font-semibold font-mono-numbers px-2.5 py-0.5 rounded-full bg-[#FF5A1F]/18 border border-[#FF5A1F]/35 text-[#FF9B66] whitespace-nowrap">
                    {ownerWorkoutCount} saved
                  </span>
                )}
              </div>

              {error && (
                <p className="text-xs text-red-300 bg-red-500/12 border border-red-400/25 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <div className="space-y-3.5">
                <div className="relative">
                  <label htmlFor="auth-username" className="sr-only">
                    {mode === 'login' ? 'Username or email' : 'Username'}
                  </label>
                  <User className="pointer-events-none w-4 h-4 text-white/35 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-username"
                    type="text"
                    required
                    minLength={2}
                    maxLength={32}
                    autoFocus
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={mode === 'login' ? 'Username or email' : 'Username'}
                    className="w-full h-12 rounded-xl bg-white/[0.05] hover:bg-white/[0.07] border border-white/[0.09] pl-11 pr-4 text-sm text-white placeholder:text-white/35 transition-all focus:outline-none focus:bg-white/[0.08] focus:border-white/35 focus:ring-4 focus:ring-white/[0.06]"
                  />
                </div>

                <div className="relative">
                  <label htmlFor="auth-password" className="sr-only">
                    Password
                  </label>
                  <Lock className="pointer-events-none w-4 h-4 text-white/35 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full h-12 rounded-xl bg-white/[0.05] hover:bg-white/[0.07] border border-white/[0.09] pl-11 pr-11 text-sm text-white placeholder:text-white/35 transition-all focus:outline-none focus:bg-white/[0.08] focus:border-white/35 focus:ring-4 focus:ring-white/[0.06]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-white/40 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {mode !== 'login' && (
                  <div className="relative">
                    <label htmlFor="auth-confirm" className="sr-only">
                      Confirm password
                    </label>
                    <Lock className="pointer-events-none w-4 h-4 text-white/35 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="w-full h-12 rounded-xl bg-white/[0.05] hover:bg-white/[0.07] border border-white/[0.09] pl-11 pr-4 text-sm text-white placeholder:text-white/35 transition-all focus:outline-none focus:bg-white/[0.08] focus:border-white/35 focus:ring-4 focus:ring-white/[0.06]"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl font-semibold text-sm text-[#0B0A0A] bg-white hover:bg-white/90 shadow-[0_10px_28px_-6px_rgba(255,255,255,0.22)] active:scale-[0.99] inline-flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
              >
                {submitting ? (
                  <span className="animate-spin inline-block w-4 h-4 border-2 border-[#0B0A0A] border-t-transparent rounded-full" />
                ) : (
                  <>
                    <span>
                      {mode === 'claim'
                        ? 'Save & continue'
                        : mode === 'login'
                          ? 'Continue'
                          : 'Create account'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-white/50">
                {mode === 'login' ? (
                  <>
                    <span>New here?</span>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-white hover:text-white/80 transition-colors"
                    >
                      Create account
                    </button>
                  </>
                ) : (
                  <>
                    <span>Have an account?</span>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-white hover:text-white/80 transition-colors"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>

              {hasUnclaimedOwner && mode !== 'claim' && (
                <button
                  type="button"
                  onClick={() => switchMode('claim')}
                  className="w-full text-center text-xs font-medium text-[#FF8A4C] hover:text-[#FFB067] transition-colors -mt-2"
                >
                  Claim existing log ({ownerWorkoutCount} saved)
                </button>
              )}
            </form>
          </div>
        </div>
      </main>

      {/* Full-Width Bottom Editorial Anchor Strip (Zero prose — pure bold anchors) */}
      <footer className="relative z-10 w-full px-6 sm:px-10 lg:px-14 xl:px-20 py-5 border-t border-white/[0.07] grid grid-cols-3 gap-4 select-none">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono-numbers text-xs font-bold text-[#FF6B35]">01</span>
          <span className="font-display text-xs sm:text-sm font-bold tracking-[0.12em] uppercase text-white/75 truncate">
            Rep Overload
          </span>
        </div>
        <div className="flex items-baseline justify-center gap-2.5">
          <span className="font-mono-numbers text-xs font-bold text-[#FF6B35]">02</span>
          <span className="font-display text-xs sm:text-sm font-bold tracking-[0.12em] uppercase text-white/75 truncate">
            6-Day Split
          </span>
        </div>
        <div className="flex items-baseline justify-end gap-2.5">
          <span className="font-mono-numbers text-xs font-bold text-[#FF6B35]">03</span>
          <span className="font-display text-xs sm:text-sm font-bold tracking-[0.12em] uppercase text-white/75 truncate">
            Cloud Sync
          </span>
        </div>
      </footer>
    </div>
  );
};
