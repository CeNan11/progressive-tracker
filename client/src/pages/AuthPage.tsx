import React, { useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';

type AuthMode = 'login' | 'register' | 'claim';

export const AuthPage: React.FC = () => {
  const { hasUnclaimedOwner, ownerWorkoutCount, login, register, claimOwner } = useAuth();
  const [mode, setMode] = useState<AuthMode>(hasUnclaimedOwner ? 'claim' : 'login');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
    <div
      className="min-h-screen bg-tracker-bg text-tracker-text flex items-center justify-center px-6 py-10 sm:px-10 lg:px-16"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 55% 65% at 15% 45%, var(--tracker-hero-glow) 0%, transparent 70%)',
      }}
    >
      <div className="w-full max-w-[1320px] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left: Monumental Poster Typography — ZERO small filler text */}
        <div className="lg:col-span-7 space-y-6 select-none">
          <div className="inline-flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-tracker-accent/15 border border-tracker-accent/35 flex items-center justify-center text-tracker-accent">
              <Dumbbell className="w-5 h-5" />
            </div>
            <span className="font-display text-sm font-bold tracking-[0.18em] uppercase text-tracker-textMuted">
              OVERLOAD
            </span>
          </div>

          <h1 className="font-display text-5xl sm:text-7xl lg:text-[84px] xl:text-[96px] font-extrabold tracking-[-0.045em] leading-[0.94] text-tracker-text">
            BEAT
            <br />
            YOUR LAST
            <br />
            <span className="text-tracker-accent">SESSION.</span>
          </h1>
        </div>

        {/* Right: Clean, Zero-Fluff Auth Card */}
        <div className="lg:col-span-5 w-full max-w-[420px] lg:ml-auto space-y-5">
          <form onSubmit={handleSubmit} className="hero-surface rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold tracking-tight text-tracker-text">
                {mode === 'claim'
                  ? 'Claim your log'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'}
              </h2>
              {mode === 'claim' && hasUnclaimedOwner && ownerWorkoutCount > 0 && (
                <p className="text-xs font-medium text-tracker-accent">
                  {ownerWorkoutCount} saved workouts ready
                </p>
              )}
            </div>

            {error && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-tracker-textMuted block">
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
                  className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-tracker-textMuted block">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                />
              </div>

              {mode !== 'login' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-tracker-textMuted block">
                    Confirm password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-4 py-3 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                  />
                </div>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full rounded-xl py-3 text-sm"
            >
              {mode === 'claim'
                ? 'Save & continue'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </Button>
          </form>

          {/* Quiet Mode Links */}
          <div className="flex items-center justify-center gap-5 text-xs text-tracker-textDim">
            {mode !== 'login' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="hover:text-tracker-text transition-colors font-medium"
              >
                Sign in
              </button>
            )}
            {mode !== 'register' && (
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="hover:text-tracker-text transition-colors font-medium"
              >
                Create account
              </button>
            )}
            {hasUnclaimedOwner && mode !== 'claim' && (
              <button
                type="button"
                onClick={() => switchMode('claim')}
                className="text-tracker-accent hover:underline font-medium"
              >
                Claim existing log
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
