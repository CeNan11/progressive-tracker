import React, { useState } from 'react';
import { Dumbbell, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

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
      {/* Moving Orange / Ember Ambient Gradient Mesh */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-ember-drift-a absolute -top-32 -left-24 w-[620px] h-[620px] rounded-full blur-[110px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 90, 31, 0.34) 0%, rgba(255, 138, 60, 0.16) 42%, transparent 72%)',
          }}
        />
        <div
          className="animate-ember-drift-b absolute -bottom-40 -right-20 w-[700px] h-[700px] rounded-full blur-[125px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 106, 43, 0.30) 0%, rgba(217, 59, 8, 0.14) 45%, transparent 72%)',
          }}
        />
        <div
          className="animate-ember-drift-a absolute top-1/3 left-1/2 -translate-x-1/2 w-[520px] h-[360px] rounded-full blur-[100px]"
          style={{
            animationDelay: '-6s',
            background:
              'radial-gradient(circle, rgba(255, 160, 82, 0.14) 0%, rgba(255, 90, 31, 0.06) 50%, transparent 75%)',
          }}
        />
      </div>
      <div
        className="pointer-events-none absolute inset-0 opacity-65"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, black 25%, transparent 82%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, black 25%, transparent 82%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[1320px] grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
        {/* Left: Monumental Poster Typography with Forged Metallic + Ember Gradient */}
        <div className="lg:col-span-7 space-y-7 select-none">
          <div className="inline-flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-[#FF6B35]/20 to-[#FF5A1F]/5 border border-[#FF5A1F]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center justify-center text-[#FF6B35]">
              <Dumbbell className="w-5 h-5" />
            </div>
            <span className="font-display text-xs font-bold tracking-[0.22em] uppercase text-[#98A2B3]">
              OVERLOAD
            </span>
          </div>

          <h1 className="font-display text-5xl sm:text-7xl lg:text-[84px] xl:text-[98px] font-extrabold tracking-[-0.045em] leading-[0.94]">
            <span
              className="block bg-clip-text text-transparent"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #FFFFFF 0%, #D9DDE7 56%, #8891A3 100%)',
              }}
            >
              BEAT
            </span>
            <span
              className="block bg-clip-text text-transparent"
              style={{
                backgroundImage:
                  'linear-gradient(180deg, #F5F7FA 0%, #CFD4E0 55%, #7D8698 100%)',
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

        {/* Right: Layered Frosted Obsidian Login Card with Specular Top Rim */}
        <div className="lg:col-span-5 w-full max-w-[420px] lg:ml-auto">
          <div className="relative rounded-2xl bg-[#111318]/85 backdrop-blur-xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_28px_70px_-14px_rgba(0,0,0,0.8)] overflow-hidden">
            {/* Centered Top-Edge Ember-to-White Specular Hairline */}
            <div
              className="pointer-events-none absolute top-0 left-6 right-6 h-px"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,90,31,0.55) 35%, rgba(255,255,255,0.28) 65%, transparent 100%)',
              }}
            />

            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
              {/* Sleek Recessed Segmented Switcher */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0A0B0E]/85 border border-white/[0.06] shadow-[inset_0_1px_2px_rgba(0,0,0,0.5)]">
                {hasUnclaimedOwner && (
                  <button
                    type="button"
                    onClick={() => switchMode('claim')}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-150 ${
                      mode === 'claim'
                        ? 'bg-[#1C202A] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_2px_8px_rgba(0,0,0,0.4)]'
                        : 'text-[#7C8394] hover:text-[#D4D8E2]'
                    }`}
                  >
                    Claim
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-150 ${
                    mode === 'login'
                      ? 'bg-[#1C202A] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_2px_8px_rgba(0,0,0,0.4)]'
                      : 'text-[#7C8394] hover:text-[#D4D8E2]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-150 ${
                    mode === 'register'
                      ? 'bg-[#1C202A] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_2px_8px_rgba(0,0,0,0.4)]'
                      : 'text-[#7C8394] hover:text-[#D4D8E2]'
                  }`}
                >
                  Create account
                </button>
              </div>

              {/* Card Title */}
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                  {mode === 'claim'
                    ? 'Claim your log'
                    : mode === 'login'
                      ? 'Sign in'
                      : 'Create account'}
                </h2>
                {mode === 'claim' && hasUnclaimedOwner && ownerWorkoutCount > 0 && (
                  <span className="text-[11px] font-semibold font-mono-numbers px-2 py-0.5 rounded-md bg-[#FF5A1F]/15 border border-[#FF5A1F]/30 text-[#FF8A4C] whitespace-nowrap">
                    {ownerWorkoutCount} workouts
                  </span>
                )}
              </div>

              {error && (
                <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              {/* Recessed Obsidian Inputs */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#98A2B3] block">
                    {mode === 'login' ? 'Username or email' : 'Username'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={32}
                    autoFocus
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="conan"
                    className="w-full h-11 rounded-xl bg-[#0A0B0E]/80 border border-white/[0.08] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)] px-4 text-sm text-white placeholder:text-[#555B6A] transition-all focus:outline-none focus:border-[#FF5A1F]/70 focus:ring-2 focus:ring-[#FF5A1F]/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#98A2B3] block">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 rounded-xl bg-[#0A0B0E]/80 border border-white/[0.08] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)] pl-4 pr-11 text-sm text-white placeholder:text-[#555B6A] transition-all focus:outline-none focus:border-[#FF5A1F]/70 focus:ring-2 focus:ring-[#FF5A1F]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      tabIndex={-1}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#7C8291] hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {mode !== 'login' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#98A2B3] block">
                      Confirm password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 rounded-xl bg-[#0A0B0E]/80 border border-white/[0.08] shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)] px-4 text-sm text-white placeholder:text-[#555B6A] transition-all focus:outline-none focus:border-[#FF5A1F]/70 focus:ring-2 focus:ring-[#FF5A1F]/20"
                    />
                  </div>
                )}
              </div>

              {/* Forged Ember Gradient CTA with Top Sheen */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl font-semibold text-sm text-white inline-flex items-center justify-center gap-2 bg-gradient-to-b from-[#FF6D38] to-[#E3460E] hover:from-[#FF7A49] hover:to-[#F04D12] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_28px_-6px_rgba(255,90,31,0.45)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.36),0_14px_32px_-4px_rgba(255,90,31,0.58)] active:scale-[0.99] transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
              >
                {submitting ? (
                  <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <>
                    <span>
                      {mode === 'claim'
                        ? 'Save & continue'
                        : mode === 'login'
                          ? 'Sign in'
                          : 'Create account'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
