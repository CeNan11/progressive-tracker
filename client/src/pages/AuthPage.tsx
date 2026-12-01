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
    <div className="min-h-screen bg-tracker-bg text-tracker-text flex items-center justify-center p-5">
      <div className="w-full max-w-[360px] space-y-6">
        {/* Minimal Brand Header */}
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-tracker-accent/15 border border-tracker-accent/30 flex items-center justify-center text-tracker-accent">
            <Dumbbell className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold tracking-tight text-tracker-text">
              {mode === 'claim'
                ? 'Claim your log'
                : mode === 'login'
                  ? 'Sign in to Overload'
                  : 'Create account'}
            </h1>
            {mode === 'claim' && hasUnclaimedOwner && (
              <p className="text-xs text-tracker-textMuted">
                {ownerWorkoutCount > 0
                  ? `${ownerWorkoutCount} saved workouts will be linked to this login.`
                  : 'Link your existing exercises to this login.'}
              </p>
            )}
          </div>
        </div>

        {/* Clean Form Card */}
        <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-6 space-y-4">
          {error && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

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
              className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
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
              className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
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
                className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
              />
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            className="w-full rounded-xl"
          >
            {mode === 'claim'
              ? 'Save & continue'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </Button>
        </form>

        {/* Quiet Footer Switcher */}
        <div className="flex items-center justify-center gap-4 text-xs text-tracker-textDim">
          {mode !== 'login' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="hover:text-tracker-text transition-colors"
            >
              Sign in
            </button>
          )}
          {mode !== 'register' && (
            <button
              type="button"
              onClick={() => switchMode('register')}
              className="hover:text-tracker-text transition-colors"
            >
              Create account
            </button>
          )}
          {hasUnclaimedOwner && mode !== 'claim' && (
            <button
              type="button"
              onClick={() => switchMode('claim')}
              className="text-tracker-accent hover:underline"
            >
              Claim existing log
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
