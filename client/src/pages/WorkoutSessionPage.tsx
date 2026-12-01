import React, { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  CheckCircle2,
  Check,
  Plus,
  Minus,
  Trash2,
  Trophy,
  Flame,
  ArrowLeft,
  AlertCircle,
  TrendingUp,
  Calendar,
  History,
  Sparkles,
  Moon,
  Timer,
  ChevronDown,
  ChevronUp,
  Info,
  X,
  RotateCcw,
} from 'lucide-react';
import { api } from '../services/api';
import { Exercise, WorkoutTemplate } from '../types';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { getLocalDateString, formatDaysAgo } from '../utils/date';

interface ActiveSet {
  set_number: number;
  repetitions: number | '';
  previous_reps?: number;
  completed?: boolean;
}

interface ActiveExercise {
  exercise_id: number;
  name: string;
  muscle_group: string;
  weight_used: number;
  target_min_reps: number;
  target_max_reps: number;
  notes?: string;
  skipped: boolean;
  collapsed?: boolean;
  sets: ActiveSet[];
  previous_sets?: { set_number: number; repetitions: number }[];
  previous_weight?: number;
  previous_total?: number;
  previous_date?: string;
  previous_last_set_reps?: number | null;
  personal_record?: number;
}

interface SessionSummaryExercise {
  name: string;
  weight: number;
  sets: number[];
  totalReps: number;
  isPR: boolean;
  delta: number | null;
}

interface SaveSuccessSummary {
  sessionId: number;
  workoutType: string;
  totalReps: number;
  totalSets: number;
  exercisesCount: number;
  duration: number;
  prs: number;
  improvements: number;
  recaps: SessionSummaryExercise[];
}

interface WorkoutSessionPageProps {
  initialTemplateId?: number;
  initialWorkoutType?: string;
  onFinishWorkout: () => void;
  onCancel: () => void;
}

export const WorkoutSessionPage: React.FC<WorkoutSessionPageProps> = ({
  initialTemplateId,
  initialWorkoutType,
  onFinishWorkout,
  onCancel,
}) => {
  const [workoutType, setWorkoutType] = useState<string>(initialWorkoutType || 'Arms');
  const [templateId, setTemplateId] = useState<number | null>(initialTemplateId || null);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [exercises, setExercises] = useState<ActiveExercise[]>([]);
  const [availableExercises, setAvailableExercises] = useState<Exercise[]>([]);
  const [workoutNotes, setWorkoutNotes] = useState<string>('');
  const [workoutDate, setWorkoutDate] = useState<string>(getLocalDateString());
  const [validationError, setValidationError] = useState<string | null>(null);

  // Workout elapsed timer
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(true);

  // Dual-metric Rest Timer (inspired by MyFit & lifttrace)
  const [restActive, setRestActive] = useState<boolean>(false);
  const [restSeconds, setRestSeconds] = useState<number>(0);
  const [restTargetSeconds, setRestTargetSeconds] = useState<number>(90);

  // Loading & Saving states
  const [loading, setLoading] = useState<boolean>(true);
  const [switchingRoutine, setSwitchingRoutine] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [showAddExerciseModal, setShowAddExerciseModal] = useState<boolean>(false);
  const [saveSuccessSummary, setSaveSuccessSummary] = useState<SaveSuccessSummary | null>(null);

  // Main session timer
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setDurationSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning]);

  // Rest timer (counts up "Since set" alongside target cue)
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (restActive) {
      interval = setInterval(() => {
        setRestSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [restActive]);

  const startRestTimer = () => {
    setRestSeconds(0);
    setRestActive(true);
  };

  const buildActiveExercise = async (
    ex: {
      id: number;
      name: string;
      muscle_group: string;
      default_weight: number;
      target_min_reps: number;
      target_max_reps: number;
      notes?: string | null;
      default_sets?: number;
    }
  ): Promise<ActiveExercise> => {
    const prev = await api.getExercisePrevious(ex.id).catch(() => ({ previous: null, personal_record: 0 }));
    const prevSets: { set_number: number; repetitions: number }[] = prev.previous?.sets || [];
    const defaultSetsCount = Math.max(ex.default_sets || 3, prevSets.length || 0, 1);

    const sets: ActiveSet[] = [];
    for (let i = 1; i <= defaultSetsCount; i++) {
      const prevSet = prevSets.find((ps) => ps.set_number === i);
      sets.push({
        set_number: i,
        repetitions: '',
        previous_reps: prevSet ? prevSet.repetitions : undefined,
        completed: false,
      });
    }

    return {
      exercise_id: ex.id,
      name: ex.name,
      muscle_group: ex.muscle_group,
      weight_used: prev.previous?.weight_used ?? ex.default_weight ?? 10,
      target_min_reps: ex.target_min_reps || 8,
      target_max_reps: ex.target_max_reps || 12,
      notes: ex.notes || undefined,
      skipped: false,
      collapsed: false,
      sets,
      previous_sets: prevSets,
      previous_weight: prev.previous?.weight_used,
      previous_total: prev.previous?.total_reps,
      previous_date: prev.previous?.workout_date,
      previous_last_set_reps:
        prev.previous?.last_set_reps ?? (prevSets.length > 0 ? prevSets[prevSets.length - 1].repetitions : null),
      personal_record: prev.personal_record,
    };
  };

  const loadRoutineExercises = async (
    targetTplId: number | null | undefined,
    targetType: string | undefined,
    allExercisesList: Exercise[],
    allTemplatesList: WorkoutTemplate[]
  ) => {
    setValidationError(null);
    setRestActive(false);
    setRestSeconds(0);

    if (targetType?.toLowerCase() === 'rest') {
      setWorkoutType('Rest');
      setTemplateId(null);
      setExercises([]);
      return;
    }

    if (targetType?.toLowerCase() === 'custom') {
      setWorkoutType('Custom');
      setTemplateId(null);
      setExercises([]);
      setShowAddExerciseModal(true);
      return;
    }

    setWorkoutType(targetType || 'Workout');
    setTemplateId(targetTplId || null);

    let templateData: WorkoutTemplate | null = null;
    if (targetTplId) {
      templateData = allTemplatesList.find((t) => t.id === targetTplId) || null;
      if (!templateData || !templateData.exercises) {
        try {
          templateData = await api.getTemplate(targetTplId);
        } catch {
          templateData = null;
        }
      }
    }

    let initialList: ActiveExercise[] = [];
    if (templateData && templateData.exercises && templateData.exercises.length > 0) {
      initialList = await Promise.all(templateData.exercises.map((te) => buildActiveExercise(te)));
    } else {
      const matched = allExercisesList
        .filter((e) => (targetType ? e.muscle_group.toLowerCase() === targetType.toLowerCase() : true))
        .slice(0, 4);
      initialList = await Promise.all(matched.map((ex) => buildActiveExercise(ex)));
    }

    setExercises(initialList);
  };

  useEffect(() => {
    const initSession = async () => {
      try {
        setLoading(true);
        const [allExercises, allTemplates] = await Promise.all([
          api.getExercises(),
          api.getTemplates(),
        ]);
        setAvailableExercises(allExercises);
        setTemplates(allTemplates);

        let targetTplId: number | null | undefined = initialTemplateId;
        let targetType = initialWorkoutType;

        if (!targetTplId && !targetType) {
          const today = await api.getTodaySchedule().catch(() => null);
          if (today?.scheduled_item && today.scheduled_item.workout_type?.toLowerCase() !== 'rest') {
            targetTplId = today.scheduled_item.template_id;
            targetType = today.scheduled_item.workout_type;
          } else if (allTemplates.length > 0) {
            targetTplId = allTemplates[0].id;
            targetType = allTemplates[0].name;
          }
        }

        await loadRoutineExercises(targetTplId, targetType, allExercises, allTemplates);
      } catch (err) {
        console.error('Failed to init session:', err);
      } finally {
        setLoading(false);
      }
    };

    initSession();
  }, [initialTemplateId, initialWorkoutType]);

  const handleSwitchRoutine = async (tpl: WorkoutTemplate | null, typeName: string) => {
    if (completedSetsCount > 0) {
      const confirmed = window.confirm('Switch routine? Current entered sets in this session will be cleared.');
      if (!confirmed) return;
    }
    try {
      setSwitchingRoutine(true);
      await loadRoutineExercises(tpl?.id ?? null, typeName, availableExercises, templates);
    } finally {
      setSwitchingRoutine(false);
    }
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleRepChange = (exerciseIdx: number, setIdx: number, val: string) => {
    setValidationError(null);
    const updated = [...exercises];
    const parsed = val === '' ? '' : Math.max(0, parseInt(val, 10) || 0);
    updated[exerciseIdx].sets[setIdx].repetitions = parsed;
    if (parsed === '') {
      updated[exerciseIdx].sets[setIdx].completed = false;
    }
    setExercises(updated);
  };

  const stepRep = (exerciseIdx: number, setIdx: number, delta: number) => {
    setValidationError(null);
    const updated = [...exercises];
    const current = updated[exerciseIdx].sets[setIdx].repetitions;
    const prevReps = updated[exerciseIdx].sets[setIdx].previous_reps;
    let nextVal: number;
    if (current === '') {
      nextVal = Math.max(0, (prevReps ?? updated[exerciseIdx].target_min_reps ?? 8) + delta);
    } else {
      nextVal = Math.max(0, current + delta);
    }
    updated[exerciseIdx].sets[setIdx].repetitions = nextVal;
    setExercises(updated);
  };

  const quickFillRep = (exerciseIdx: number, setIdx: number, value: number) => {
    setValidationError(null);
    const updated = [...exercises];
    updated[exerciseIdx].sets[setIdx].repetitions = Math.max(0, value);
    updated[exerciseIdx].sets[setIdx].completed = true;
    setExercises(updated);
    startRestTimer();
  };

  const toggleSetCompleted = (exerciseIdx: number, setIdx: number) => {
    setValidationError(null);
    const updated = [...exercises];
    const ex = updated[exerciseIdx];
    const set = ex.sets[setIdx];

    if (set.completed) {
      set.completed = false;
    } else {
      // Auto-fill from ghost value (last reps or target min reps) if empty
      if (set.repetitions === '') {
        set.repetitions = set.previous_reps ?? ex.target_min_reps ?? 8;
      }
      set.completed = true;
      startRestTimer();
    }
    setExercises(updated);
  };

  const toggleCollapse = (exerciseIdx: number) => {
    const updated = [...exercises];
    updated[exerciseIdx].collapsed = !updated[exerciseIdx].collapsed;
    setExercises(updated);
  };

  const handleWeightChange = (exerciseIdx: number, val: string) => {
    const updated = [...exercises];
    const parsed = parseFloat(val) || 0;
    updated[exerciseIdx].weight_used = parsed;
    setExercises(updated);
  };

  const stepWeight = (exerciseIdx: number, delta: number) => {
    const updated = [...exercises];
    updated[exerciseIdx].weight_used = Math.max(
      0,
      Math.round((updated[exerciseIdx].weight_used + delta) * 10) / 10
    );
    setExercises(updated);
  };

  const addSet = (exerciseIdx: number) => {
    const updated = [...exercises];
    const ex = updated[exerciseIdx];
    const newSetNum = ex.sets.length + 1;
    const prevSet = ex.previous_sets?.find((ps) => ps.set_number === newSetNum);
    ex.sets.push({
      set_number: newSetNum,
      repetitions: '',
      previous_reps: prevSet ? prevSet.repetitions : undefined,
      completed: false,
    });
    ex.collapsed = false;
    setExercises(updated);
  };

  const removeSet = (exerciseIdx: number, setIdx: number) => {
    const updated = [...exercises];
    if (updated[exerciseIdx].sets.length <= 1) return;
    updated[exerciseIdx].sets.splice(setIdx, 1);
    updated[exerciseIdx].sets.forEach((s, idx) => {
      s.set_number = idx + 1;
      const prevSet = updated[exerciseIdx].previous_sets?.find((ps) => ps.set_number === idx + 1);
      s.previous_reps = prevSet ? prevSet.repetitions : undefined;
    });
    setExercises(updated);
  };

  const toggleSkip = (exerciseIdx: number) => {
    const updated = [...exercises];
    updated[exerciseIdx].skipped = !updated[exerciseIdx].skipped;
    setExercises(updated);
  };

  const addExerciseToSession = async (exercise: Exercise) => {
    const newActiveEx = await buildActiveExercise(exercise);
    setExercises([...exercises, newActiveEx]);
    setShowAddExerciseModal(false);
  };

  const calculateExerciseStats = (ex: ActiveExercise) => {
    const validSets = ex.sets.filter((s) => typeof s.repetitions === 'number' && s.repetitions >= 0);
    const checkedSets = ex.sets.filter((s) => s.completed || typeof s.repetitions === 'number');
    const allSetsDone = ex.sets.length > 0 && ex.sets.every((s) => s.completed);
    const currentTotal = validSets.reduce((sum, s) => sum + (s.repetitions as number), 0);
    const prevTotal = ex.previous_total;

    const allPrevSetsCovered =
      ex.previous_sets && ex.previous_sets.length > 0
        ? validSets.length >= ex.previous_sets.length
        : true;

    const baselineForProgress = allPrevSetsCovered
      ? prevTotal
      : validSets.reduce((sum, s) => sum + (s.previous_reps ?? 0), 0);

    let delta: number | null = null;
    let percent: number | null = null;
    let state: 'improved' | 'maintained' | 'decreased' | 'first_time' = 'first_time';

    if (prevTotal !== undefined && prevTotal !== null && validSets.length > 0) {
      if (allPrevSetsCovered) {
        delta = currentTotal - prevTotal;
        percent = prevTotal > 0 ? Math.round((delta / prevTotal) * 100 * 10) / 10 : 0;
      } else if (baselineForProgress !== undefined) {
        delta = currentTotal - baselineForProgress;
        percent = baselineForProgress > 0 ? Math.round((delta / baselineForProgress) * 100 * 10) / 10 : 0;
      }

      if (delta !== null) {
        if (delta > 0) state = 'improved';
        else if (delta === 0) state = 'maintained';
        else state = 'decreased';
      }
    }

    const weightIncreased =
      ex.previous_weight !== undefined && ex.weight_used > ex.previous_weight && currentTotal > 0;
    const isPR =
      currentTotal > 0 &&
      ex.personal_record !== undefined &&
      ex.personal_record > 0 &&
      currentTotal > ex.personal_record;

    // Rule-based NEXT progression prescription (inspired by openGym & LiftShift)
    const prevHitMaxAllSets =
      ex.previous_sets &&
      ex.previous_sets.length > 0 &&
      ex.previous_sets.every((s) => s.repetitions >= ex.target_max_reps);

    let prescriptionText = `Aim for ${ex.target_min_reps}–${ex.target_max_reps} reps/set to set your baseline.`;
    let prescriptionBadge = `Target ${ex.target_min_reps}–${ex.target_max_reps}`;
    if (prevHitMaxAllSets && prevTotal) {
      prescriptionBadge = `Top of Range (${ex.target_max_reps}+)`;
      prescriptionText = `You hit ${ex.target_max_reps}+ on every set last time — push past ${prevTotal} reps or add a set / heavier dumbbell.`;
    } else if (prevTotal && prevTotal > 0) {
      prescriptionBadge = `NEXT: ${prevTotal + 1}+ reps`;
      prescriptionText = `Beat last session's ${prevTotal} total reps${
        ex.previous_last_set_reps != null ? ` (last set was ${ex.previous_last_set_reps} — aim for ${ex.previous_last_set_reps + 1})` : ''
      }.`;
    }

    return {
      currentTotal,
      prevTotal,
      delta,
      percent,
      state,
      isPR,
      weightIncreased,
      allPrevSetsCovered,
      allSetsDone,
      checkedSetsCount: checkedSets.length,
      hasInput: validSets.length > 0,
      prescriptionText,
      prescriptionBadge,
    };
  };

  // Workout-wide summary calculations
  const activeExercises = exercises.filter((e) => !e.skipped);
  const totalPlannedSets = activeExercises.reduce((sum, e) => sum + e.sets.length, 0);
  const totalWorkoutReps = activeExercises.reduce((sum, e) => sum + calculateExerciseStats(e).currentTotal, 0);
  const completedSetsCount = activeExercises.reduce(
    (sum, e) => sum + e.sets.filter((s) => typeof s.repetitions === 'number').length,
    0
  );
  const sessionProgressPct =
    totalPlannedSets > 0 ? Math.min(100, Math.round((completedSetsCount / totalPlannedSets) * 100)) : 0;

  // Determine the first exercise with uncompleted sets (active focus exercise)
  const firstActiveExIdx = exercises.findIndex(
    (e) => !e.skipped && e.sets.some((s) => !s.completed)
  );

  // Save workout
  const handleSaveWorkout = async () => {
    try {
      setValidationError(null);
      const isRest = workoutType.toLowerCase() === 'rest';

      const payloadExerciseLogs = isRest
        ? []
        : exercises
            .filter((e) => !e.skipped)
            .map((e) => {
              const enteredSets = e.sets
                .filter((s) => typeof s.repetitions === 'number')
                .map((s, idx) => ({
                  set_number: idx + 1,
                  repetitions: s.repetitions as number,
                }));
              return {
                exercise_id: e.exercise_id,
                weight_used: e.weight_used,
                notes: e.notes || null,
                sets: enteredSets,
              };
            })
            .filter((e) => e.sets.length > 0)
            .map((e, idx) => ({
              ...e,
              exercise_order: idx + 1,
            }));

      if (!isRest && payloadExerciseLogs.length === 0) {
        setValidationError('Enter reps for at least one set before saving, or switch to Rest Day.');
        return;
      }

      setSaving(true);
      setRestActive(false);

      const payload = {
        template_id: templateId,
        workout_type: workoutType,
        workout_date: workoutDate,
        duration_minutes: Math.max(1, Math.round(durationSeconds / 60)),
        status: isRest ? 'rest' : 'completed',
        notes: workoutNotes,
        exercise_logs: payloadExerciseLogs,
      };

      const result = await api.saveWorkout(payload);

      let prs = 0;
      let improvements = 0;
      const recaps: SessionSummaryExercise[] = [];

      exercises.forEach((e) => {
        if (!e.skipped) {
          const stats = calculateExerciseStats(e);
          if (stats.hasInput) {
            if (stats.isPR) prs++;
            if (stats.state === 'improved' || stats.weightIncreased) improvements++;
            recaps.push({
              name: e.name,
              weight: e.weight_used,
              sets: e.sets
                .filter((s) => typeof s.repetitions === 'number')
                .map((s) => s.repetitions as number),
              totalReps: stats.currentTotal,
              isPR: stats.isPR,
              delta: stats.delta,
            });
          }
        }
      });

      setSaveSuccessSummary({
        sessionId: result.id,
        workoutType,
        totalReps: totalWorkoutReps,
        totalSets: completedSetsCount,
        exercisesCount: recaps.length,
        duration: Math.max(1, Math.round(durationSeconds / 60)),
        prs,
        improvements,
        recaps,
      });
    } catch (err: any) {
      setValidationError(err.message || 'Error saving workout');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="animate-spin w-8 h-8 border-3 border-tracker-accent border-t-transparent rounded-full" />
        <p className="text-sm text-tracker-textMuted">Loading workout &amp; last rep history...</p>
      </div>
    );
  }

  const RoutineSwitcherBar = () => (
    <div className="bg-tracker-surface border border-tracker-border/80 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold uppercase tracking-wider text-tracker-textDim mr-1">
          Split:
        </span>
        {templates.map((tpl) => {
          const isSelected = templateId === tpl.id && workoutType.toLowerCase() !== 'rest';
          return (
            <button
              key={tpl.id}
              onClick={() => handleSwitchRoutine(tpl, tpl.name)}
              disabled={switchingRoutine}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                isSelected
                  ? 'bg-tracker-accent text-tracker-accentText font-bold shadow-sm'
                  : 'bg-tracker-bg text-tracker-textMuted hover:text-tracker-text border border-tracker-border/60'
              }`}
            >
              {tpl.name}
            </button>
          );
        })}
        <button
          onClick={() => handleSwitchRoutine(null, 'Custom')}
          disabled={switchingRoutine}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            workoutType.toLowerCase() === 'custom'
              ? 'bg-tracker-accent text-tracker-accentText font-bold shadow-sm'
              : 'bg-tracker-bg text-tracker-textMuted hover:text-tracker-text border border-tracker-border/60'
          }`}
        >
          Custom
        </button>
        <button
          onClick={() => handleSwitchRoutine(null, 'Rest')}
          disabled={switchingRoutine}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
            workoutType.toLowerCase() === 'rest'
              ? 'bg-purple-600/80 text-white font-bold shadow-sm'
              : 'bg-tracker-bg text-tracker-textMuted hover:text-tracker-text border border-tracker-border/60'
          }`}
        >
          Rest Day
        </button>
      </div>

      {/* Optional Date Picker */}
      <div className="flex items-center gap-2 text-xs">
        <Calendar className="w-3.5 h-3.5 text-tracker-textDim" />
        <label htmlFor="session-date" className="text-tracker-textDim font-semibold">
          Date:
        </label>
        <input
          id="session-date"
          type="date"
          value={workoutDate}
          onChange={(e) => setWorkoutDate(e.target.value || getLocalDateString())}
          className="bg-tracker-bg border border-tracker-border rounded-lg px-2 py-1 text-xs text-tracker-text font-mono-numbers focus:outline-none focus:border-tracker-accent"
        />
      </div>
    </div>
  );

  // Rest Day Logging Interface
  if (workoutType.toLowerCase() === 'rest') {
    return (
      <div className="max-w-3xl mx-auto py-4 space-y-5">
        <RoutineSwitcherBar />

        <Card className="text-center p-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-purple-950/40 border border-purple-800/40 text-purple-300 mx-auto flex items-center justify-center">
            <Moon className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-tracker-text">Rest &amp; Recovery Day</h2>
          <p className="text-sm text-tracker-textMuted max-w-md mx-auto leading-relaxed">
            Want to work out instead? Pick any split above (like Arms, Back, or Legs). Or log a rest day to keep your rotation moving.
          </p>
          <div className="pt-4 flex justify-center gap-3">
            <Button variant="secondary" onClick={onCancel}>
              Back
            </Button>
            <Button variant="primary" onClick={handleSaveWorkout} loading={saving}>
              Record Rest Day
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const restReachedTarget = restSeconds >= restTargetSeconds;

  return (
    <div className="space-y-5 w-full pb-20">
      {/* ─── Sticky Session Rail ─── */}
      <div className="sticky top-14 z-20 bg-tracker-bg/95 backdrop-blur-sm pt-3 pb-3 border-b border-tracker-border space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (completedSetsCount > 0) setShowExitConfirm(true);
                else onCancel();
              }}
              className="p-2 rounded-lg bg-tracker-surface border border-tracker-border hover:bg-tracker-surfaceLight text-tracker-textMuted hover:text-tracker-text transition-colors"
              title="Leave workout"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-tracker-text">
                  {workoutType} Workout
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-tracker-textMuted font-mono-numbers">
                <span className="font-medium text-tracker-text">
                  {formatTimer(durationSeconds)}
                </span>
                <button
                  onClick={() => setIsTimerRunning(!isTimerRunning)}
                  className="hover:text-tracker-text"
                  title={isTimerRunning ? 'Pause timer' : 'Resume timer'}
                >
                  {isTimerRunning ? <Pause className="w-3 h-3 inline" /> : <Play className="w-3 h-3 inline" />}
                </button>
                <span>·</span>
                <span className="text-tracker-text font-semibold">
                  {completedSetsCount}/{totalPlannedSets} sets
                </span>
                <span>·</span>
                <span>{totalWorkoutReps} reps</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (restActive ? setRestActive(false) : startRestTimer())}
              className={`px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                restActive
                  ? restReachedTarget
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-tracker-accent/15 border-tracker-accent/45 text-tracker-accent'
                  : 'bg-tracker-surface border-tracker-border text-tracker-textMuted hover:text-tracker-text'
              }`}
              title="Toggle rest timer"
            >
              <Timer className="w-3.5 h-3.5" />
              <span className="font-mono-numbers">
                {restActive ? formatTimer(restSeconds) : 'Rest'}
              </span>
            </button>

            <Button
              variant="secondary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setShowAddExerciseModal(true)}
            >
              <span className="hidden sm:inline">Add Exercise</span>
              <span className="sm:hidden">Add</span>
            </Button>

            <Button
              variant="primary"
              size="md"
              icon={<CheckCircle2 className="w-4 h-4" />}
              onClick={handleSaveWorkout}
              loading={saving}
            >
              Finish ({completedSetsCount}/{totalPlannedSets})
            </Button>
          </div>
        </div>

        {/* Live Session Completion Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-tracker-surfaceLight overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ease-out ${
              sessionProgressPct >= 100 ? 'bg-emerald-400' : 'bg-tracker-accent'
            }`}
            style={{ width: `${sessionProgressPct}%` }}
          />
        </div>
      </div>

      {/* ─── Dual-Metric Rest Timer Pill (MyFit & lifttrace inspired) ─── */}
      {restActive && (
        <div
          className={`
            rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-all
            ${restReachedTarget
              ? 'bg-emerald-950/35 border-emerald-500/50'
              : 'bg-tracker-surface border-tracker-accent/45'
            }
          `}
        >
          <div className="flex items-center gap-4">
            <div
              className={`p-2 rounded-xl border ${
                restReachedTarget
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-tracker-accent/15 border-tracker-accent/35 text-tracker-accent'
              }`}
            >
              <Timer className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-5">
              <div>
                <p className="type-kicker text-tracker-textDim">Since Set</p>
                <p
                  className={`font-display text-lg font-bold font-mono-numbers leading-tight ${
                    restReachedTarget ? 'text-emerald-300' : 'text-tracker-text'
                  }`}
                >
                  {formatTimer(restSeconds)}{' '}
                  <span className="text-xs font-normal text-tracker-textDim">
                    / {formatTimer(restTargetSeconds)}
                  </span>
                </p>
              </div>
              <div className="hidden sm:block pl-4 border-l border-tracker-border/60">
                <p className="type-kicker text-tracker-textDim">Total Session</p>
                <p className="font-display text-lg font-bold font-mono-numbers text-tracker-textMuted leading-tight">
                  {formatTimer(durationSeconds)}
                </p>
              </div>
              {restReachedTarget && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-xs font-bold text-emerald-300">
                  Ready for next set!
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setRestTargetSeconds(sec)}
                className={`px-2 py-1 rounded-lg text-[11px] font-mono-numbers font-semibold border transition-colors ${
                  restTargetSeconds === sec
                    ? 'bg-tracker-accent text-tracker-accentText border-tracker-accent font-bold'
                    : 'bg-tracker-bg border-tracker-border text-tracker-textMuted hover:text-tracker-text'
                }`}
              >
                {sec}s
              </button>
            ))}
            <button
              type="button"
              onClick={() => setRestSeconds(0)}
              className="p-1.5 rounded-lg bg-tracker-bg border border-tracker-border text-tracker-textMuted hover:text-tracker-text"
              title="Reset rest timer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setRestActive(false)}
              className="p-1.5 rounded-lg bg-tracker-bg border border-tracker-border text-tracker-textMuted hover:text-tracker-text"
              title="Dismiss rest timer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Flexible Split Switcher & Optional Date */}
      <RoutineSwitcherBar />

      {validationError && (
        <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-700/50 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Empty state for Custom workout */}
      {exercises.length === 0 && (
        <Card className="text-center py-12 space-y-3">
          <Sparkles className="w-8 h-8 text-tracker-accent mx-auto" />
          <h3 className="text-base font-bold text-tracker-text">No exercises in this session yet</h3>
          <p className="text-xs text-tracker-textMuted max-w-md mx-auto">
            Add any exercises you want to train today. Your last recorded reps and weight for each exercise will load automatically.
          </p>
          <Button
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAddExerciseModal(true)}
          >
            Add Exercises
          </Button>
        </Card>
      )}

      {/* ─── Exercises List + Side Notes Rail on Wide Screens ─── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 space-y-4">
        {exercises.map((ex, exIdx) => {
          const exStats = calculateExerciseStats(ex);
          const isCurrentFocus = exIdx === firstActiveExIdx;
          const isCompletedCard = !ex.skipped && exStats.allSetsDone;
          const activeSetIndex = ex.sets.findIndex((s) => !s.completed);

          return (
            <div
              key={`${ex.exercise_id}-${exIdx}`}
              className={`
                rounded-xl border transition-colors p-4 sm:p-5
                ${ex.skipped
                  ? 'bg-tracker-surface/40 border-tracker-border/50 opacity-55'
                  : isCompletedCard
                    ? 'bg-tracker-surface border-emerald-500/35'
                    : isCurrentFocus
                      ? 'bg-tracker-surface border-tracker-border border-l-2 border-l-tracker-accent'
                      : 'bg-tracker-surface border-tracker-border'
                }
              `}
            >
              {/* Exercise Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                      isCompletedCard
                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                        : isCurrentFocus
                          ? 'bg-tracker-accent text-tracker-accentText border-tracker-accent'
                          : 'bg-tracker-bg border-tracker-border text-tracker-accent'
                    }`}
                  >
                    {isCompletedCard ? <Check className="w-4 h-4" /> : exIdx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`font-display text-base font-semibold ${
                          ex.skipped ? 'line-through text-tracker-textDim' : 'text-tracker-text'
                        }`}
                      >
                        {ex.name}
                      </h3>
                      <Badge variant="default" size="sm">
                        {ex.muscle_group}
                      </Badge>
                      {ex.personal_record !== undefined && ex.personal_record > 0 && (
                        <Badge
                          variant="gold"
                          size="sm"
                          className="font-mono-numbers"
                          icon={<Trophy className="w-3 h-3 text-amber-400" />}
                        >
                          PR {ex.personal_record}
                        </Badge>
                      )}
                      {isCompletedCard && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-[11px] font-bold text-emerald-300 font-mono-numbers">
                          {ex.sets.length}/{ex.sets.length} sets · {exStats.currentTotal} reps ✓
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-tracker-textMuted mt-0.5 font-mono-numbers">
                      Target: {ex.target_min_reps}–{ex.target_max_reps} reps/set
                      {ex.collapsed && exStats.hasInput && (
                        <span className="ml-2 text-tracker-accent font-semibold">
                          · {ex.weight_used} kg ({ex.sets.filter((s) => typeof s.repetitions === 'number').map((s) => s.repetitions).join('·')})
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Exercise Controls & Weight Stepper */}
                <div className="flex items-center gap-2 shrink-0">
                  {!ex.skipped && (
                    <div className="flex items-center gap-1 bg-tracker-bg border border-tracker-border rounded-xl px-2 py-1 text-xs">
                      <button
                        type="button"
                        onClick={() => stepWeight(exIdx, -1)}
                        className="w-6 h-6 rounded-md hover:bg-tracker-surfaceLight text-tracker-textMuted hover:text-tracker-text flex items-center justify-center"
                        title="Decrease weight (-1 kg)"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        step="0.5"
                        value={ex.weight_used}
                        onChange={(e) => handleWeightChange(exIdx, e.target.value)}
                        className="w-11 bg-transparent font-bold text-tracker-accent font-mono-numbers focus:outline-none text-center"
                      />
                      <span className="text-tracker-textDim font-semibold mr-0.5">kg</span>
                      <button
                        type="button"
                        onClick={() => stepWeight(exIdx, 1)}
                        className="w-6 h-6 rounded-md hover:bg-tracker-surfaceLight text-tracker-accent hover:text-tracker-text flex items-center justify-center"
                        title="Increase weight (+1 kg)"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {!ex.skipped && (
                    <button
                      type="button"
                      onClick={() => toggleCollapse(exIdx)}
                      className="p-2 rounded-lg border border-tracker-border/70 text-tracker-textMuted hover:text-tracker-text hover:bg-tracker-surfaceLight"
                      title={ex.collapsed ? 'Expand exercise' : 'Collapse exercise'}
                    >
                      {ex.collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                    </button>
                  )}

                  <button
                    onClick={() => toggleSkip(exIdx)}
                    className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-tracker-border/70 text-tracker-textMuted hover:text-tracker-text hover:bg-tracker-surfaceLight"
                  >
                    {ex.skipped ? 'Restore' : 'Skip'}
                  </button>
                </div>
              </div>

              {!ex.skipped && !ex.collapsed && (
                <div className="mt-3.5 pt-3.5 border-t border-tracker-border/60">
                  {/* Pinned Form Cue Banner (inspired by MyFit) */}
                  {ex.notes && (
                    <div className="mb-3 px-3 py-2 rounded-xl bg-tracker-surfaceLight/50 border border-tracker-border/60 flex items-start gap-2 text-xs text-tracker-textMuted">
                      <Info className="w-3.5 h-3.5 text-tracker-accent shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-tracker-text font-semibold">Form Cue:</strong> {ex.notes}
                      </span>
                    </div>
                  )}

                  {/* Last Session + Explicit NEXT Prescription Verdict Banner (inspired by openGym & LiftShift) */}
                  <div className="mb-3.5 px-3 py-2.5 rounded-xl bg-tracker-bg/80 border border-tracker-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    {ex.previous_total !== undefined && ex.previous_sets && ex.previous_sets.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2 text-tracker-textMuted">
                          <History className="w-3.5 h-3.5 text-tracker-accent shrink-0" />
                          <span className="font-semibold text-tracker-text">
                            LAST ({formatDaysAgo(ex.previous_date)}):
                          </span>
                          <span className="font-mono-numbers text-tracker-accent font-bold">
                            {ex.previous_weight} kg
                          </span>
                          <span>•</span>
                          <span className="font-mono-numbers">
                            {ex.previous_sets.map((s) => s.repetitions).join(' / ')}
                          </span>
                          <span className="text-tracker-textDim">
                            (Total: <strong className="text-tracker-text">{ex.previous_total}</strong>)
                          </span>
                        </div>

                        <div
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/12 border border-amber-500/30 text-amber-300 font-semibold shrink-0"
                          title={exStats.prescriptionText}
                        >
                          <Flame className="w-3.5 h-3.5 text-amber-400" />
                          <span>{exStats.prescriptionBadge}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2 text-tracker-textMuted text-xs">
                        <Sparkles className="w-4 h-4 text-tracker-accent shrink-0" />
                        <span>{exStats.prescriptionText}</span>
                      </div>
                    )}
                  </div>

                  {/* Sets Input Grid */}
                  <div className="space-y-2 mb-4">
                    <div className="grid grid-cols-12 gap-2 type-kicker text-tracker-textDim px-2">
                      <div className="col-span-1 text-center">Set</div>
                      <div className="col-span-3 text-center">Last</div>
                      <div className="col-span-5 text-center">Current Reps</div>
                      <div className="col-span-3 text-right pr-1">Done / Delta</div>
                    </div>

                    {ex.sets.map((set, setIdx) => {
                      const curReps = typeof set.repetitions === 'number' ? set.repetitions : 0;
                      const hasCurrentInput = typeof set.repetitions === 'number';
                      const prevReps = set.previous_reps;
                      const setDelta = hasCurrentInput && prevReps !== undefined ? curReps - prevReps : null;
                      const isActiveSetRow = isCurrentFocus && setIdx === activeSetIndex;

                      return (
                        <div
                          key={`${set.set_number}-${setIdx}`}
                          className={`
                            grid grid-cols-12 gap-1.5 sm:gap-2 items-center rounded-xl p-2 sm:p-2.5 border transition-all duration-150
                            ${set.completed
                              ? 'bg-emerald-950/25 border-emerald-500/35'
                              : isActiveSetRow
                                ? 'bg-tracker-accent/8 border-tracker-accent/55 ring-1 ring-tracker-accent/25'
                                : 'bg-tracker-bg/50 border-tracker-border/60'
                            }
                          `}
                        >
                          {/* Set Number Pill */}
                          <div className="col-span-1 flex justify-center">
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs font-mono-numbers ${
                                set.completed
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : isActiveSetRow
                                    ? 'bg-tracker-accent text-tracker-accentText'
                                    : 'text-tracker-textMuted'
                              }`}
                            >
                              {set.set_number}
                            </span>
                          </div>

                          {/* Previous Reps Reference + One-Tap Overload Quick Fill */}
                          <div className="col-span-3 flex flex-col items-center justify-center gap-1">
                            {prevReps !== undefined ? (
                              <>
                                <span className="inline-block px-2 py-0.5 rounded-lg bg-tracker-surfaceLight text-tracker-text text-xs font-bold font-mono-numbers border border-tracker-border/50">
                                  {prevReps} r
                                </span>
                                {!hasCurrentInput && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => quickFillRep(exIdx, setIdx, prevReps)}
                                      className="text-[11px] px-1.5 py-0.5 rounded bg-tracker-surface hover:bg-tracker-surfaceLight text-tracker-textMuted border border-tracker-border/60 transition-colors"
                                      title={`Match last (${prevReps} reps)`}
                                    >
                                      ={prevReps}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => quickFillRep(exIdx, setIdx, prevReps + 1)}
                                      className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-600/50 font-bold transition-colors"
                                      title={`Progressive overload: +1 rep (${prevReps + 1})`}
                                    >
                                      ↑+1
                                    </button>
                                  </div>
                                )}
                              </>
                            ) : (
                              <span className="text-xs text-tracker-textDim italic">--</span>
                            )}
                          </div>

                          {/* Current Reps Input with Touch-Friendly Stepper Capsule */}
                          <div className="col-span-5 flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => stepRep(exIdx, setIdx, -1)}
                              className="w-8 h-10 sm:w-9 sm:h-10 rounded-xl bg-tracker-surface border border-tracker-border hover:bg-tracker-surfaceLight text-tracker-textMuted hover:text-tracker-text flex items-center justify-center transition-colors"
                              title="Decrease reps"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min="0"
                              max="99"
                              placeholder={prevReps !== undefined ? `${prevReps}` : `${ex.target_min_reps}`}
                              value={set.repetitions}
                              onChange={(e) => handleRepChange(exIdx, setIdx, e.target.value)}
                              className="w-14 sm:w-20 h-10 text-center font-extrabold text-base rounded-xl bg-tracker-surface border-2 border-tracker-border focus:border-tracker-accent focus:bg-tracker-surfaceLight text-tracker-text placeholder:text-tracker-textDim/50 font-mono-numbers transition-colors shadow-inner"
                            />
                            <button
                              type="button"
                              onClick={() => stepRep(exIdx, setIdx, 1)}
                              className="w-8 h-10 sm:w-9 sm:h-10 rounded-xl bg-tracker-surface border border-tracker-border hover:bg-tracker-surfaceLight text-tracker-accent hover:text-tracker-text flex items-center justify-center transition-colors"
                              title="Increase reps"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Delta Pill + Tactile Checkbutton (lifttrace) + Delete */}
                          <div className="col-span-3 flex items-center justify-end gap-1.5">
                            {setDelta !== null && hasCurrentInput && (
                              <span
                                className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md font-mono-numbers ${
                                  setDelta > 0
                                    ? 'text-emerald-300 bg-emerald-500/20 border border-emerald-500/40'
                                    : setDelta === 0
                                      ? 'text-tracker-textMuted bg-tracker-surfaceLight'
                                      : 'text-stone-400 bg-stone-900/60 border border-stone-700/40'
                                }`}
                              >
                                {setDelta > 0 ? `↑+${setDelta}` : setDelta === 0 ? '=' : setDelta}
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => toggleSetCompleted(exIdx, setIdx)}
                              className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all shrink-0 ${
                                set.completed
                                  ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-md shadow-emerald-500/25 scale-105'
                                  : 'bg-tracker-surface border-tracker-border hover:border-emerald-500/60 text-tracker-textMuted hover:text-emerald-400'
                              }`}
                              title={set.completed ? 'Mark set incomplete' : 'Complete set & start rest timer'}
                            >
                              <Check className="w-4 h-4 stroke-[2.5]" />
                            </button>

                            <button
                              type="button"
                              onClick={() => removeSet(exIdx, setIdx)}
                              disabled={ex.sets.length <= 1}
                              className="p-1 rounded text-tracker-textDim hover:text-red-300 disabled:opacity-0 transition-colors hidden sm:inline-flex"
                              title="Delete set"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Progressive Overload Footer Summary */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-tracker-border/60 text-xs">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => addSet(exIdx)}
                      >
                        Add Set
                      </Button>

                      {isCompletedCard && (
                        <button
                          type="button"
                          onClick={() => toggleCollapse(exIdx)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold hover:bg-emerald-500/25 transition-colors"
                        >
                          Collapse Done ✓
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="font-mono-numbers">
                        <span className="text-tracker-textDim">Total Reps: </span>
                        <span className="font-bold text-tracker-text text-sm">{exStats.currentTotal}</span>
                        {exStats.prevTotal !== undefined && (
                          <span className="text-tracker-textMuted text-[11px] ml-1">
                            (Last: {exStats.prevTotal})
                          </span>
                        )}
                      </div>

                      {exStats.hasInput && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {exStats.isPR && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              <Trophy className="w-3 h-3 text-amber-400" />
                              New PR
                            </span>
                          )}

                          {exStats.weightIncreased && ex.previous_weight !== undefined && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-tracker-accent/20 text-tracker-accent border border-tracker-accent/40">
                              +{(ex.weight_used - ex.previous_weight).toFixed(1).replace(/\.0$/, '')} kg
                            </span>
                          )}

                          {exStats.state === 'improved' && exStats.delta !== null && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-600/50">
                              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                              +{exStats.delta} reps
                              {exStats.allPrevSetsCovered && exStats.percent !== null ? ` (+${exStats.percent}%)` : ' so far'}
                            </span>
                          )}

                          {exStats.state === 'maintained' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-tracker-surfaceLight text-tracker-textMuted border border-tracker-border">
                              {exStats.allPrevSetsCovered ? 'Matched last' : 'On pace'}
                            </span>
                          )}

                          {exStats.state === 'decreased' && exStats.delta !== null && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-stone-900/60 text-stone-300 border border-stone-600/40">
                              {exStats.delta} reps{exStats.allPrevSetsCovered ? '' : ' so far'}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Right Rail on Wide Screens: Session Summary, Notes & Actions */}
      <div className="xl:col-span-4 xl:sticky xl:top-36 space-y-4">
        <Card title="Session Summary" subtitle="Live progress for this workout">
          <div className="grid grid-cols-3 gap-2 text-center mb-4">
            <div className="p-2.5 rounded-lg bg-tracker-bg border border-tracker-border">
              <p className="text-[11px] text-tracker-textDim">Sets</p>
              <p className="text-base font-semibold text-tracker-text font-mono-numbers mt-0.5">
                {completedSetsCount}/{totalPlannedSets}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-tracker-bg border border-tracker-border">
              <p className="text-[11px] text-tracker-textDim">Reps</p>
              <p className="text-base font-semibold text-tracker-text font-mono-numbers mt-0.5">
                {totalWorkoutReps}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-tracker-bg border border-tracker-border">
              <p className="text-[11px] text-tracker-textDim">Time</p>
              <p className="text-base font-semibold text-tracker-text font-mono-numbers mt-0.5">
                {formatTimer(durationSeconds)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-tracker-textMuted block">
              Workout Notes
            </label>
            <textarea
              rows={4}
              value={workoutNotes}
              onChange={(e) => setWorkoutNotes(e.target.value)}
              placeholder="How did this workout feel? Form notes, fatigue, tempo..."
              className="w-full bg-tracker-bg border border-tracker-border rounded-lg p-3 text-xs text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent resize-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-4 mt-4 border-t border-tracker-border/80">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (completedSetsCount > 0) setShowExitConfirm(true);
                else onCancel();
              }}
            >
              Cancel
            </Button>

            <Button
              variant="primary"
              size="md"
              icon={<CheckCircle2 className="w-4 h-4" />}
              onClick={handleSaveWorkout}
              loading={saving}
              className="flex-1"
            >
              Finish &amp; Save
            </Button>
          </div>
        </Card>
      </div>
      </div>

      {/* Modal: Add Exercise during workout */}
      <Modal
        isOpen={showAddExerciseModal}
        onClose={() => setShowAddExerciseModal(false)}
        title="Add Exercise to Workout"
        maxWidth="lg"
      >
        <div className="space-y-3 max-h-[60vh] overflow-y-auto">
          {availableExercises.map((ae) => {
            const alreadyAdded = exercises.some((e) => e.exercise_id === ae.id && !e.skipped);

            return (
              <div
                key={ae.id}
                className="flex items-center justify-between p-3 rounded-xl bg-tracker-bg border border-tracker-border hover:border-tracker-accent/50 transition-colors"
              >
                <div>
                  <h4 className="text-sm font-bold text-tracker-text">{ae.name}</h4>
                  <p className="text-xs text-tracker-textMuted">
                    {ae.muscle_group} •{' '}
                    {ae.last_performance
                      ? `Last: ${ae.last_performance.sets.map((s) => s.repetitions).join('/')} (${ae.last_performance.total_reps} reps @ ${ae.last_performance.weight_used} kg)`
                      : `Default ${ae.default_weight} kg • Target: ${ae.target_min_reps}–${ae.target_max_reps} reps`}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={alreadyAdded ? 'secondary' : 'primary'}
                  disabled={alreadyAdded}
                  onClick={() => addExerciseToSession(ae)}
                >
                  {alreadyAdded ? 'Added' : 'Add to Workout'}
                </Button>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Confirmation Modal for Exit */}
      <Modal
        isOpen={showExitConfirm}
        onClose={() => setShowExitConfirm(false)}
        title="Discard Workout Session?"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-tracker-textMuted">
            You have active sets logged. Exiting without finishing will discard this workout session.
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setShowExitConfirm(false)}>
              Keep Working Out
            </Button>
            <Button variant="danger" size="sm" onClick={onCancel}>
              Discard Workout
            </Button>
          </div>
        </div>
      </Modal>

      {/* ─── Upgraded Post-Workout Celebration Summary Sheet (lifttrace inspired) ─── */}
      {saveSuccessSummary && (
        <Modal
          isOpen={true}
          onClose={onFinishWorkout}
          title={`${saveSuccessSummary.workoutType} Completed!`}
          maxWidth="md"
        >
          <div className="space-y-4 py-2">
            <div className="text-center space-y-2.5">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/40 mx-auto flex items-center justify-center shadow-lg shadow-amber-500/10">
                <Trophy className="w-8 h-8 text-amber-400" />
              </div>

              <h3 className="font-display text-xl font-bold text-tracker-text">
                Session Saved!
              </h3>

              {/* Glowing Highlight Pills */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {saveSuccessSummary.prs > 0 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-bold text-amber-300">
                    🏆 {saveSuccessSummary.prs} New {saveSuccessSummary.prs === 1 ? 'PR' : 'PRs'}
                  </span>
                )}
                {saveSuccessSummary.improvements > 0 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-xs font-bold text-emerald-300">
                    <Flame className="w-3.5 h-3.5 text-emerald-400" />
                    {saveSuccessSummary.improvements} Overloaded
                  </span>
                )}
              </div>
            </div>

            {/* 4-Card Summary Bento */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-tracker-bg border border-tracker-border text-center space-y-0.5">
                <p className="type-kicker text-tracker-textDim">Total Reps</p>
                <p className="font-display text-lg font-bold text-tracker-accent font-mono-numbers">
                  {saveSuccessSummary.totalReps}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-tracker-bg border border-tracker-border text-center space-y-0.5">
                <p className="type-kicker text-tracker-textDim">Sets</p>
                <p className="font-display text-lg font-bold text-tracker-text font-mono-numbers">
                  {saveSuccessSummary.totalSets}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-tracker-bg border border-tracker-border text-center space-y-0.5">
                <p className="type-kicker text-tracker-textDim">Exercises</p>
                <p className="font-display text-lg font-bold text-tracker-text font-mono-numbers">
                  {saveSuccessSummary.exercisesCount}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-tracker-bg border border-tracker-border text-center space-y-0.5">
                <p className="type-kicker text-tracker-textDim">Duration</p>
                <p className="font-display text-lg font-bold text-tracker-text font-mono-numbers">
                  {saveSuccessSummary.duration}m
                </p>
              </div>
            </div>

            {/* Compact Single-Line Exercise Recaps */}
            {saveSuccessSummary.recaps.length > 0 && (
              <div className="rounded-xl bg-tracker-bg/80 border border-tracker-border/70 divide-y divide-tracker-border/50 max-h-48 overflow-y-auto">
                {saveSuccessSummary.recaps.map((recap, idx) => (
                  <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-tracker-text truncate flex items-center gap-1.5">
                        {recap.name}
                        {recap.isPR && <Trophy className="w-3 h-3 text-amber-400 shrink-0" />}
                      </p>
                      <p className="text-[11px] text-tracker-textDim font-mono-numbers">
                        {recap.weight} kg · {recap.sets.join(' · ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono-numbers">
                      <span className="font-bold text-tracker-text">{recap.totalReps} r</span>
                      {recap.delta !== null && recap.delta > 0 && (
                        <span className="ml-1.5 text-emerald-400 font-bold">↑+{recap.delta}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-1">
              <Button variant="primary" size="lg" className="w-full" onClick={onFinishWorkout}>
                View Dashboard &amp; Progress
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
