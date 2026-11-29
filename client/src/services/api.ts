import {
  DashboardSummary,
  Exercise,
  ExerciseStats,
  OverloadComparison,
  ScheduledWorkoutItem,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { localStore } from './localStore';

const envApiUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL;
const API_BASE = envApiUrl ? envApiUrl.replace(/\/$/, '') : '/api';

let backendCheckPromise: Promise<boolean> | null = null;

/**
 * Probes /api/health once to detect whether the Express + SQLite backend is reachable.
 * Static deployments (like Vercel without a backend server) fall back to browser localStorage.
 */
async function isRemoteBackendAvailable(): Promise<boolean> {
  if (!backendCheckPromise) {
    backendCheckPromise = (async () => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
        clearTimeout(timeout);
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          return false;
        }
        const data = await res.json();
        return data?.status === 'ok';
      } catch {
        return false;
      }
    })();
  }
  return backendCheckPromise;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    const errorBody = contentType.includes('application/json')
      ? await res.json().catch(() => ({ error: res.statusText }))
      : { error: res.statusText };
    throw new Error(errorBody.error || `HTTP ${res.status}: ${res.statusText}`);
  }
  return res.json();
}

async function withBackend<T>(remoteCall: () => Promise<T>, localCall: () => T): Promise<T> {
  if (await isRemoteBackendAvailable()) {
    return remoteCall();
  }
  return localCall();
}

function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const api = {
  // Dashboard
  async getDashboard(): Promise<DashboardSummary> {
    return withBackend(
      async () => handleResponse<DashboardSummary>(await fetch(`${API_BASE}/stats/dashboard`)),
      () => localStore.getDashboard()
    );
  },

  // Schedule
  async getSchedule(): Promise<ScheduledWorkoutItem[]> {
    return withBackend(
      async () => handleResponse<ScheduledWorkoutItem[]>(await fetch(`${API_BASE}/schedule`)),
      () => localStore.getSchedule()
    );
  },

  async getTodaySchedule(): Promise<any> {
    return withBackend(
      async () => handleResponse<any>(await fetch(`${API_BASE}/schedule/today`)),
      () => localStore.getTodaySchedule()
    );
  },

  async updateSchedule(items: { cycle_order: number; workout_type: string; template_id: number | null }[]): Promise<ScheduledWorkoutItem[]> {
    return withBackend(
      async () =>
        handleResponse<ScheduledWorkoutItem[]>(
          await fetch(`${API_BASE}/schedule`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items }),
          })
        ),
      () => localStore.updateSchedule(items)
    );
  },

  // Templates
  async getTemplates(): Promise<WorkoutTemplate[]> {
    return withBackend(
      async () => handleResponse<WorkoutTemplate[]>(await fetch(`${API_BASE}/templates`)),
      () => localStore.getTemplates()
    );
  },

  async getTemplate(id: number): Promise<WorkoutTemplate> {
    return withBackend(
      async () => handleResponse<WorkoutTemplate>(await fetch(`${API_BASE}/templates/${id}`)),
      () => localStore.getTemplate(id)
    );
  },

  async createTemplate(data: Partial<WorkoutTemplate>): Promise<WorkoutTemplate> {
    return withBackend(
      async () =>
        handleResponse<WorkoutTemplate>(
          await fetch(`${API_BASE}/templates`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
        ),
      () => localStore.createTemplate(data)
    );
  },

  async updateTemplate(id: number, data: Partial<WorkoutTemplate>): Promise<WorkoutTemplate> {
    return withBackend(
      async () =>
        handleResponse<WorkoutTemplate>(
          await fetch(`${API_BASE}/templates/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
        ),
      () => localStore.updateTemplate(id, data)
    );
  },

  async deleteTemplate(id: number): Promise<{ message: string }> {
    return withBackend(
      async () => handleResponse<{ message: string }>(await fetch(`${API_BASE}/templates/${id}`, { method: 'DELETE' })),
      () => localStore.deleteTemplate(id)
    );
  },

  // Exercises
  async getExercises(muscleGroup?: string): Promise<Exercise[]> {
    const url = muscleGroup && muscleGroup !== 'All'
      ? `${API_BASE}/exercises?muscle_group=${encodeURIComponent(muscleGroup)}`
      : `${API_BASE}/exercises`;
    return withBackend(
      async () => handleResponse<Exercise[]>(await fetch(url)),
      () => localStore.getExercises(muscleGroup)
    );
  },

  async getExercise(id: number, rangeDays?: number): Promise<ExerciseStats> {
    const url = rangeDays ? `${API_BASE}/exercises/${id}?range=${rangeDays}` : `${API_BASE}/exercises/${id}`;
    return withBackend(
      async () => handleResponse<ExerciseStats>(await fetch(url)),
      () => localStore.getExercise(id, rangeDays)
    );
  },

  async getExercisePrevious(id: number, beforeSessionId?: number): Promise<{ previous: any; personal_record: number }> {
    const url = beforeSessionId
      ? `${API_BASE}/exercises/${id}/previous?beforeSessionId=${beforeSessionId}`
      : `${API_BASE}/exercises/${id}/previous`;
    return withBackend(
      async () => handleResponse(await fetch(url)),
      () => localStore.getExercisePrevious(id, beforeSessionId)
    );
  },

  async createExercise(data: Partial<Exercise>): Promise<Exercise> {
    return withBackend(
      async () =>
        handleResponse<Exercise>(
          await fetch(`${API_BASE}/exercises`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
        ),
      () => localStore.createExercise(data)
    );
  },

  async updateExercise(id: number, data: Partial<Exercise>): Promise<Exercise> {
    return withBackend(
      async () =>
        handleResponse<Exercise>(
          await fetch(`${API_BASE}/exercises/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
        ),
      () => localStore.updateExercise(id, data)
    );
  },

  async deleteExercise(id: number): Promise<{ message: string }> {
    return withBackend(
      async () => handleResponse<{ message: string }>(await fetch(`${API_BASE}/exercises/${id}`, { method: 'DELETE' })),
      () => localStore.deleteExercise(id)
    );
  },

  // Workouts
  async getWorkouts(filters?: { type?: string; status?: string; limit?: number; offset?: number }): Promise<WorkoutSession[]> {
    const params = new URLSearchParams();
    if (filters?.type && filters.type !== 'All') params.set('type', filters.type);
    if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters?.limit) params.set('limit', filters.limit.toString());
    if (filters?.offset) params.set('offset', filters.offset.toString());

    return withBackend(
      async () => handleResponse<WorkoutSession[]>(await fetch(`${API_BASE}/workouts?${params.toString()}`)),
      () => localStore.getWorkouts(filters)
    );
  },

  async getWorkout(id: number): Promise<WorkoutSession> {
    return withBackend(
      async () => handleResponse<WorkoutSession>(await fetch(`${API_BASE}/workouts/${id}`)),
      () => localStore.getWorkout(id)
    );
  },

  async saveWorkout(data: any): Promise<{ id: number; message: string }> {
    return withBackend(
      async () =>
        handleResponse<{ id: number; message: string }>(
          await fetch(`${API_BASE}/workouts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
        ),
      () => localStore.saveWorkout(data)
    );
  },

  async updateWorkout(id: number, data: any): Promise<{ id: number; message: string }> {
    return withBackend(
      async () =>
        handleResponse<{ id: number; message: string }>(
          await fetch(`${API_BASE}/workouts/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
        ),
      () => localStore.updateWorkout(id, data)
    );
  },

  async deleteWorkout(id: number): Promise<{ message: string }> {
    return withBackend(
      async () => handleResponse<{ message: string }>(await fetch(`${API_BASE}/workouts/${id}`, { method: 'DELETE' })),
      () => localStore.deleteWorkout(id)
    );
  },

  async compareWorkout(data: { exercise_id: number; weight_used: number; sets: any[]; session_id?: number }): Promise<OverloadComparison> {
    return withBackend(
      async () =>
        handleResponse<OverloadComparison>(
          await fetch(`${API_BASE}/workouts/compare`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          })
        ),
      () => localStore.compareWorkout(data)
    );
  },

  // Settings & Exports
  async exportJson(): Promise<void> {
    if (await isRemoteBackendAvailable()) {
      window.open(`${API_BASE}/settings/export`, '_blank');
      return;
    }
    const { filename, content } = localStore.exportJson();
    triggerFileDownload(filename, content, 'application/json');
  },

  async exportCsv(): Promise<void> {
    if (await isRemoteBackendAvailable()) {
      window.open(`${API_BASE}/settings/export-csv`, '_blank');
      return;
    }
    const { filename, content } = localStore.exportCsv();
    triggerFileDownload(filename, content, 'text/csv;charset=utf-8;');
  },

  async importJson(payload: unknown): Promise<{ message: string }> {
    return withBackend(
      async () =>
        handleResponse<{ message: string }>(
          await fetch(`${API_BASE}/settings/import`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        ),
      () => localStore.importJson(payload)
    );
  },

  async resetData(mode: 'history_only' | 'factory_reset'): Promise<{ message: string }> {
    return withBackend(
      async () =>
        handleResponse<{ message: string }>(
          await fetch(`${API_BASE}/settings/reset`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode }),
          })
        ),
      () => localStore.resetData(mode)
    );
  },

  async seedDemo(): Promise<{ message: string }> {
    return withBackend(
      async () => handleResponse<{ message: string }>(await fetch(`${API_BASE}/settings/seed-demo`, { method: 'POST' })),
      () => localStore.seedDemo()
    );
  },
};
