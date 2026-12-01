import React, { useState } from 'react';
import { Dumbbell, Lock, ShieldCheck, TrendingUp, Cloud, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';

type AuthMode = 'login' | 'register' | 'claim';

export const AuthPage: React.FC = () => {
  const { hasUnclaimedOwner, ownerWorkoutCount, login, register, claimOwner } = useAuth();
  const [mode, setMode] = useState<AuthMode>(hasUnclaimedOwner ? 'claim' : 'login');

  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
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
        await login(identifier, password);
      } else if (mode === 'claim') {
        await claimOwner({ username, email: email || undefined, password });
      } else {
        await register({ username, email: email || undefined, password });
      }
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-tracker-bg text-tracker-text flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Editorial Pitch (Forge Obsidian & Kinetic Ember) */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-tracker-accent/15 border border-tracker-accent/35 flex items-center justify-center text-tracker-accent">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div>
              <p className="font-display text-sm font-extrabold tracking-tight text-tracker-text">
                OVERLOAD
              </p>
              <p className="text-[11px] text-tracker-textDim">Progressive Dumbbell Tracker</p>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-tracker-text leading-[1.1]">
              Every rep counts.{' '}
              <span className="text-tracker-accent">Own your progress.</span>
            </h1>
            <p className="text-sm text-tracker-textMuted leading-relaxed max-w-md">
              Built for fixed-weight dumbbell training — track set-by-set rep progression, hit new personal records, and sync your private training log across every device.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-white/[0.04] border border-white/[0.07] text-tracker-accent shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-tracker-text">Private Personal Log</p>
                <p className="text-xs text-tracker-textMuted">
                  Your workouts, PRs, custom exercises, and rotation stay strictly isolated to your account.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[#22E58B] shrink-0 mt-0.5">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-tracker-text">Live Overload Targets</p>
                <p className="text-xs text-tracker-textMuted">
                  Side-by-side previous reps, automatic +1 rep targets, and built-in rest timing.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-white/[0.04] border border-white/[0.07] text-amber-400 shrink-0 mt-0.5">
                <Cloud className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-tracker-text">Multi-Device Cloud Sync</p>
                <p className="text-xs text-tracker-textMuted">
                  Log on your phone at the gym and review progression charts on your laptop.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6">
          <div className="hero-surface rounded-2xl p-6 sm:p-8 space-y-6">
            {/* Mode Switcher Tabs */}
            <div className="flex items-center gap-1 bg-[#0F1117] p-1 rounded-xl border border-white/[0.07]">
              {hasUnclaimedOwner && (
                <button
                  type="button"
                  onClick={() => switchMode('claim')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    mode === 'claim'
                      ? 'bg-tracker-accent text-tracker-accentText'
                      : 'text-tracker-textMuted hover:text-tracker-text'
                  }`}
                >
                  Claim Progress
                </button>
              )}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-tracker-surfaceLight text-tracker-text'
                    : 'text-tracker-textMuted hover:text-tracker-text'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-tracker-surfaceLight text-tracker-text'
                    : 'text-tracker-textMuted hover:text-tracker-text'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Owner Claim Context Banner */}
            {mode === 'claim' && hasUnclaimedOwner && (
              <div className="p-3.5 rounded-xl bg-tracker-accent/12 border border-tracker-accent/35 space-y-1">
                <p className="text-xs font-bold text-tracker-accent flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Lock Your Existing Progress to Your Account
                </p>
                <p className="text-xs text-tracker-textMuted leading-relaxed">
                  {ownerWorkoutCount > 0
                    ? `We found ${ownerWorkoutCount} existing workout ${ownerWorkoutCount === 1 ? 'session' : 'sessions'} in this database.`
                    : 'We found your existing exercises and rotation in this database.'}{' '}
                  Set your personal username and password below once — after claiming, this option disappears and every new visitor gets their own private account.
                </p>
              </div>
            )}

            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-tracker-text">
                {mode === 'claim'
                  ? 'Set up your owner account'
                  : mode === 'login'
                    ? 'Welcome back'
                    : 'Start your own log'}
              </h2>
              <p className="text-xs text-tracker-textMuted">
                {mode === 'claim'
                  ? 'Keep all your current workout logs and lock them behind your password.'
                  : mode === 'login'
                    ? 'Sign in with your username or email to access your workouts.'
                    : 'Create a free private account with starter Arms / Back / Legs templates.'}
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'login' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-tracker-textMuted block">
                    Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. conan or you@example.com"
                    className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                  />
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-tracker-textMuted block">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={32}
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. conan"
                      className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-tracker-textMuted block">
                      Email <span className="text-tracker-textDim">(optional)</span>
                    </label>
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                    />
                  </div>
                </>
              )}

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
                  placeholder={mode === 'login' ? 'Enter your password' : 'At least 6 characters'}
                  className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                />
              </div>

              {mode !== 'login' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-tracker-textMuted block">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                  />
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                icon={<ArrowRight className="w-4 h-4" />}
                className="w-full rounded-xl mt-2"
              >
                {mode === 'claim'
                  ? 'Claim Existing Progress & Sign In'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Private Account'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
