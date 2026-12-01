import React, { useState, useEffect, useRef } from 'react';
import { 
  Settings as SettingsIcon, 
  Download, 
  Upload,
  FileText, 
  Database, 
  AlertTriangle, 
  Check, 
  Dumbbell, 
  Calendar,
  Sparkles,
  Cloud,
  CloudOff,
  RefreshCw,
  User,
  LogOut,
  Shield,
} from 'lucide-react';
import { api, BackendStatus } from '../services/api';
import { WorkoutTemplate } from '../types';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { PageHeader } from '../components/common/PageHeader';
import { useTheme, THEME_DEFINITIONS, THEME_ORDER } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

interface SettingsPageProps {
  onNavigateToSchedule: () => void;
  onNavigateToExercises: () => void;
  onDataReset: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  onNavigateToSchedule,
  onNavigateToExercises,
  onDataReset,
}) => {
  const { theme, setTheme } = useTheme();
  const { user, logout, updateProfile } = useAuth();
  const [profileUsername, setProfileUsername] = useState(user?.username || '');
  const [profileEmail, setProfileEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileUsername(user.username);
      setProfileEmail(user.email || '');
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      const msg = await updateProfile({
        username: profileUsername,
        email: profileEmail,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      setMessage({ type: 'success', text: msg });
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Failed to update account.' });
    } finally {
      setSavingProfile(false);
    }
  };
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [backendStatus, setBackendStatus] = useState<BackendStatus | null>(null);
  const [localSessionCount, setLocalSessionCount] = useState<number>(0);
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [checkingSync, setCheckingSync] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  
  // Reset confirmation modals
  const [resetModalMode, setResetModalMode] = useState<'history_only' | 'factory_reset' | null>(null);
  const [resetting, setResetting] = useState(false);

  const loadTemplates = async () => {
    try {
      const data = await api.getTemplates();
      setTemplates(data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadSyncStatus = async (force = false) => {
    try {
      setCheckingSync(true);
      const status = await api.getBackendStatus(force);
      setBackendStatus(status);
      setLocalSessionCount(api.getLocalBrowserSessionCount());
    } finally {
      setCheckingSync(false);
    }
  };

  useEffect(() => {
    loadTemplates();
    loadSyncStatus();
  }, []);

  const handleUploadLocalToCloud = async () => {
    try {
      setSyncingLocal(true);
      const res = await api.uploadLocalBrowserDataToCloud();
      setMessage({ type: 'success', text: res.message });
      await loadTemplates();
      onDataReset();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err?.message || 'Failed to upload browser workouts to cloud.',
      });
    } finally {
      setSyncingLocal(false);
    }
  };

  const handleExportJson = () => {
    void api.exportJson();
  };

  const handleExportCsv = () => {
    void api.exportCsv();
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setImporting(true);
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const res = await api.importJson(parsed);
      setMessage({ type: 'success', text: res.message });
      await loadTemplates();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err?.message || 'Failed to import JSON backup. Please verify the file format.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleSeedDemoData = async () => {
    try {
      setLoading(true);
      const res = await api.seedDemo();
      setMessage({ type: 'success', text: res.message });
      onDataReset();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to seed sample data' });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!resetModalMode) return;
    try {
      setResetting(true);
      const res = await api.resetData(resetModalMode);
      setMessage({ type: 'success', text: res.message });
      setResetModalMode(null);
      onDataReset();
      loadTemplates();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to reset data' });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        kicker="Preferences"
        title="Settings & Data"
        description="Themes, templates, JSON/CSV backups, and data controls."
        icon={<SettingsIcon className="w-6 h-6" />}
      />

      {message && (
        <div className={`p-4 rounded-xl border flex items-center gap-3 text-xs ${
          message.type === 'success' 
            ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-300' 
            : 'bg-red-950/40 border-red-700/50 text-red-300'
        }`}>
          <Check className="w-4 h-4 shrink-0" />
          <span>{message.text}</span>
        </div>
      )}

      {/* Account & Security (Multi-User Profile) */}
      {user && (
        <Card
          title={
            <span className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-tracker-accent" />
              Account &amp; Security
            </span>
          }
          subtitle="Your workouts, PRs, and templates are private to this account"
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={<LogOut className="w-3.5 h-3.5" />}
              onClick={() => void logout()}
            >
              Sign Out
            </Button>
          }
        >
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-tracker-textMuted flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-tracker-textDim" />
                  Username
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  value={profileUsername}
                  onChange={(e) => setProfileUsername(e.target.value)}
                  className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-tracker-text focus:outline-none focus:border-tracker-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-tracker-textMuted block">
                  Email <span className="text-tracker-textDim">(optional)</span>
                </label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-tracker-textMuted block">
                  Current Password <span className="text-tracker-textDim">(only if changing password)</span>
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-tracker-textMuted block">
                  New Password <span className="text-tracker-textDim">(min 6 chars)</span>
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="w-full bg-[#0F1117] border border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="sm" loading={savingProfile}>
                Save Account Changes
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Multi-Device Cloud Sync Status */}
      <Card
        title="Multi-Device Cloud Sync"
        subtitle="Live database connection status across your devices"
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className={`w-3.5 h-3.5 ${checkingSync ? 'animate-spin' : ''}`} />}
            onClick={() => loadSyncStatus(true)}
            disabled={checkingSync}
          >
            Re-check
          </Button>
        }
      >
        <div className="space-y-3">
          <div
            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              backendStatus?.mode === 'cloud_postgres'
                ? 'bg-emerald-950/25 border-emerald-700/40'
                : backendStatus?.mode === 'local_sqlite'
                  ? 'bg-sky-950/25 border-sky-700/40'
                  : 'bg-amber-950/25 border-amber-700/40'
            }`}
          >
            <div className="flex items-start gap-3">
              {backendStatus?.mode === 'cloud_postgres' ? (
                <Cloud className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : backendStatus?.mode === 'local_sqlite' ? (
                <Database className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              ) : (
                <CloudOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-tracker-text">
                    {backendStatus?.mode === 'cloud_postgres'
                      ? 'Cloud PostgreSQL Active'
                      : backendStatus?.mode === 'local_sqlite'
                        ? 'Local SQLite Server Active'
                        : 'Browser-Only Storage (Not Synced)'}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      backendStatus?.mode === 'cloud_postgres'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : backendStatus?.mode === 'local_sqlite'
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {backendStatus?.database || 'checking...'}
                  </span>
                </div>
                <p className="text-xs text-tracker-textMuted mt-1">
                  {backendStatus?.message || 'Checking backend connection...'}
                </p>
              </div>
            </div>
          </div>

          {backendStatus?.mode === 'cloud_postgres' && localSessionCount > 0 && (
            <div className="p-3.5 rounded-xl bg-tracker-bg border border-tracker-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-tracker-textMuted">
                Found <strong className="text-tracker-text">{localSessionCount}</strong> workout session(s) saved earlier in this browser&apos;s local storage. Upload them to your shared cloud database if you haven&apos;t yet.
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={<Upload className="w-4 h-4 text-emerald-400" />}
                onClick={handleUploadLocalToCloud}
                loading={syncingLocal}
                className="shrink-0"
              >
                Upload Browser Data to Cloud
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Visual Identity & Theme Appearance */}
      <Card
        title="Visual Theme & Color Palette"
        subtitle="Choose from athletic dark-mode palettes designed for crisp readability"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {THEME_ORDER.map((themeKey) => {
            const def = THEME_DEFINITIONS[themeKey];
            const isActive = theme === themeKey;
            const swatches = [
              { color: def.colors.bg, label: `${def.colors.bg} Main background` },
              { color: def.colors.surface, label: `${def.colors.surface} Surface card` },
              { color: def.colors.accent, label: `${def.colors.accent} Primary accent` },
              { color: def.colors.text, label: `${def.colors.text} Primary text` },
            ];

            return (
              <button
                key={themeKey}
                onClick={() => setTheme(themeKey)}
                className={`
                  p-4 rounded-xl border text-left transition-all duration-200 ease-out relative hover:-translate-y-0.5 hover:shadow-lg hover:shadow-tracker-accent/10
                  ${isActive
                    ? 'bg-tracker-surfaceLight border-tracker-accent shadow-md ring-1 ring-tracker-accent/40'
                    : 'bg-tracker-bg border-tracker-border hover:border-tracker-accent/50'
                  }
                `}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display font-semibold text-[15px] text-tracker-text flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full inline-block shrink-0 border border-white/20"
                      style={{ backgroundColor: def.colors.accent }}
                    />
                    {def.name}
                  </span>
                  {isActive && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-tracker-accent text-tracker-accentText">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-[13px] text-tracker-textMuted mb-3.5 leading-relaxed">
                  {def.description}
                </p>
                <div className="flex items-center gap-2">
                  {swatches.map((swatch) => (
                    <span
                      key={swatch.label}
                      className="w-6 h-6 rounded-lg border border-white/15 shadow-inner"
                      style={{ backgroundColor: swatch.color }}
                      title={swatch.label}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Routine & Exercise Shortcuts */}
      <Card
        title="Workout Configuration"
        subtitle="Quick links to customize your training splits and dumbbell exercises"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-tracker-bg border border-tracker-border/70 flex items-start justify-between">
            <div>
              <h4 className="text-sm font-bold text-tracker-text flex items-center gap-2">
                <Calendar className="w-4 h-4 text-tracker-accent" />
                Workout Routine Schedule
              </h4>
              <p className="text-xs text-tracker-textMuted mt-1">
                Customize your repeating 6-day split (Arms, Back, Legs, Rest, Arms, Back).
              </p>
              <div className="mt-3">
                <Button variant="secondary" size="sm" onClick={onNavigateToSchedule}>
                  Configure Schedule
                </Button>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-tracker-bg border border-tracker-border/70 flex items-start justify-between">
            <div>
              <h4 className="text-sm font-bold text-tracker-text flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-tracker-accent" />
                Exercise Database
              </h4>
              <p className="text-xs text-tracker-textMuted mt-1">
                Update default dumbbell weights, rep targets (e.g. 8–12 reps), and cues.
              </p>
              <div className="mt-3">
                <Button variant="secondary" size="sm" onClick={onNavigateToExercises}>
                  Manage Exercises
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Active Workout Templates */}
      <Card
        title="Workout Templates"
        subtitle="Reusable exercise templates linked to your routine days"
      >
        <div className="space-y-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="p-3.5 rounded-xl bg-tracker-bg border border-tracker-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <h4 className="text-sm font-bold text-tracker-text flex items-center gap-2">
                  {tpl.name}
                </h4>
                <p className="text-xs text-tracker-textMuted mt-0.5">
                  {tpl.description || 'Standard workout template'}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {tpl.exercises?.map((e) => (
                    <span
                      key={e.id}
                      className="px-2.5 py-0.5 rounded-md bg-tracker-surface text-xs text-tracker-textMuted border border-tracker-border/50"
                    >
                      {e.name} ({e.default_sets} sets)
                    </span>
                  ))}
                </div>
              </div>

              <span className="text-xs text-tracker-accent font-semibold shrink-0">
                {tpl.exercises?.length || 0} exercises
              </span>
            </div>
          ))}
        </div>
      </Card>

      {/* Data Export & Backup */}
      <Card
        title="Data Backup, Export & Import"
        subtitle="Transfer workout logs between localhost and Vercel or download open backups"
      >
        <div className="space-y-3 text-xs text-tracker-textMuted">
          <p>
            When connected to Cloud PostgreSQL on Vercel, all workout sessions automatically sync across every device you open the link on. You can also export or import JSON/CSV backups anytime.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="w-4 h-4 text-tracker-accent" />}
              onClick={handleExportJson}
            >
              Export Full Database (JSON)
            </Button>

            <Button
              variant="secondary"
              size="sm"
              icon={<Upload className="w-4 h-4 text-sky-400" />}
              onClick={() => fileInputRef.current?.click()}
              loading={importing}
            >
              Import Backup (JSON)
            </Button>

            <Button
              variant="secondary"
              size="sm"
              icon={<FileText className="w-4 h-4 text-emerald-400" />}
              onClick={handleExportCsv}
            >
              Export Workout Logs (CSV)
            </Button>
          </div>
        </div>
      </Card>

      {/* Sample Demo Generator (for easy testing & visual demonstration) */}
      <Card
        title="Demo Progressive Overload Data"
        subtitle="Instantly populate realistic progressive repetition records"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-tracker-textMuted">
            Generates realistic dumbbell sessions showing rep increases (e.g. Bicep Curl 25 reps → 31 reps, +6 reps PR) across Arms, Back, Legs, and Rest cycles.
          </p>

          <Button
            variant="outline"
            size="sm"
            icon={<Sparkles className="w-4 h-4 text-amber-400" />}
            onClick={handleSeedDemoData}
            loading={loading}
            className="shrink-0"
          >
            Load Sample Data
          </Button>
        </div>
      </Card>

      {/* Danger Zone: Reset Data */}
      <Card
        title="Danger Zone"
        subtitle="Irreversible operations on your database"
        className="border-red-900/40 bg-red-950/10"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-red-900/20">
            <div>
              <h4 className="text-sm font-bold text-red-200">Clear Workout History</h4>
              <p className="text-xs text-tracker-textMuted mt-0.5">
                Deletes all completed sessions and set logs while keeping exercises and templates.
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setResetModalMode('history_only')}
            >
              Clear History
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-red-200">Factory Reset</h4>
              <p className="text-xs text-tracker-textMuted mt-0.5">
                Completely resets everything to initial fresh state and default 6-day split.
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setResetModalMode('factory_reset')}
            >
              Factory Reset
            </Button>
          </div>
        </div>
      </Card>

      {/* Reset Confirmation Dialog */}
      <Modal
        isOpen={!!resetModalMode}
        onClose={() => setResetModalMode(null)}
        title="Confirm Reset Operation"
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs text-tracker-textMuted">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-red-950/30 border border-red-800/40 text-red-300">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <p>
              {resetModalMode === 'history_only'
                ? 'This will delete all completed workout sessions and set records permanently.'
                : 'This will reset the entire database to the factory initial configuration.'}
            </p>
          </div>

          <p className="text-tracker-text">
            Are you sure you wish to proceed? This action cannot be undone.
          </p>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setResetModalMode(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmReset} loading={resetting}>
              Yes, Reset Data
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
