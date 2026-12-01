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
    <div className="relative min-h-screen overflow-hidden bg-[#0A0B0E] text-tracker-text flex items-center justify-center px-6 py-10 sm:px-10 lg:px-16">
      {/* Cursor-Responsive Liquid Molten-Ember Shader Background */}
      <LiquidEmberBackground />
      <div
        className="pointer-events-none fixed inset-0 z-[1] opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, black 20%, transparent 82%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, black 20%, transparent 82%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
        {/* Left: Monumental Poster Typography */}
        <div className="lg:col-span-7 space-y-7 select-none">
          <div className="inline-flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/[0.06] backdrop-blur-md border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-center text-[#FF6B35]">
              <Dumbbell className="w-5 h-5" />
            </div>
            <span className="font-display text-xs font-bold tracking-[0.22em] uppercase text-white/60">
              OVERLOAD
            </span>
          </div>

          <h1 className="font-display text-5xl sm:text-7xl lg:text-[84px] xl:text-[98px] font-extrabold tracking-[-0.045em] leading-[0.94]">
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
                filter: 'drop-shadow(0 12px 32px rgba(255, 90, 31, 0.28))',
              }}
            >
              SESSION.
            </span>
          </h1>
        </div>

        {/* Right: Warm Obsidian Smoked-Glass Monolith (Dribbble 26137348 / Vercel / Linear craft) */}
        <div className="lg:col-span-5 w-full max-w-[368px] lg:ml-auto">
          <div
            className="relative rounded-3xl overflow-hidden border border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_32px_72px_-12px_rgba(0,0,0,0.68)]"
            style={{
              backgroundColor: 'rgba(13, 9, 8, 0.54)',
              backdropFilter: 'blur(28px) saturate(130%)',
              WebkitBackdropFilter: 'blur(28px) saturate(130%)',
            }}
          >
            {/* Subtle Top Specular Glass Edge */}
            <div
              className="pointer-events-none absolute top-0 left-8 right-8 h-px"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)',
              }}
            />

            <form onSubmit={handleSubmit} className="p-7 sm:p-8 space-y-6">
              {/* Single Clean Header — zero repeated mode labels */}
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-2xl font-bold tracking-[-0.025em] text-white">
                  {mode === 'claim'
                    ? 'Claim your log'
                    : mode === 'login'
                      ? 'Welcome back'
                      : 'Start your log'}
                </h2>
                {mode === 'claim' && hasUnclaimedOwner && ownerWorkoutCount > 0 && (
                  <span className="text-[11px] font-semibold font-mono-numbers px-2 py-0.5 rounded-full bg-[#FF5A1F]/18 border border-[#FF5A1F]/35 text-[#FF9B66] whitespace-nowrap">
                    {ownerWorkoutCount} saved
                  </span>
                )}
              </div>

              {error && (
                <p className="text-xs text-red-300 bg-red-500/12 border border-red-400/25 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              {/* Tactile Translucent Smoked-Glass Inputs with Quiet Left Icons */}
              <div className="space-y-3">
                <div className="relative">
                  <label htmlFor="auth-username" className="sr-only">
                    {mode === 'login' ? 'Username or email' : 'Username'}
                  </label>
                  <User className="pointer-events-none w-4 h-4 text-white/35 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                    className="w-full h-12 rounded-xl bg-white/[0.05] hover:bg-white/[0.07] border border-white/[0.09] pl-10 pr-4 text-sm text-white placeholder:text-white/35 transition-all focus:outline-none focus:bg-white/[0.08] focus:border-white/35 focus:ring-4 focus:ring-white/[0.06]"
                  />
                </div>

                <div className="relative">
                  <label htmlFor="auth-password" className="sr-only">
                    Password
                  </label>
                  <Lock className="pointer-events-none w-4 h-4 text-white/35 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full h-12 rounded-xl bg-white/[0.05] hover:bg-white/[0.07] border border-white/[0.09] pl-10 pr-11 text-sm text-white placeholder:text-white/35 transition-all focus:outline-none focus:bg-white/[0.08] focus:border-white/35 focus:ring-4 focus:ring-white/[0.06]"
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
                    <Lock className="pointer-events-none w-4 h-4 text-white/35 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="w-full h-12 rounded-xl bg-white/[0.05] hover:bg-white/[0.07] border border-white/[0.09] pl-10 pr-4 text-sm text-white placeholder:text-white/35 transition-all focus:outline-none focus:bg-white/[0.08] focus:border-white/35 focus:ring-4 focus:ring-white/[0.06]"
                    />
                  </div>
                )}
              </div>

              {/* High-Contrast Pure White Primary CTA (Vercel / Linear contrast over warm ember) */}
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

              {/* Quiet Inline Mode Toggle at Bottom */}
              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs text-white/50">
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
      </div>
    </div>
  );
};
