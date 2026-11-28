import React, { useEffect, useState } from 'react';
import { 
  Play, 
  Pause, 
  CheckCircle2, 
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
  Moon
} from 'lucide-react';
import { api } from '../services/api';
import { 
  Exercise, 
  WorkoutTemplate, 
} from '../types';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { getLocalDateString, formatDaysAgo } from '../utils/date';

interface ActiveSet {
  set_number: number;
  repetitions: number | '';
  previous_reps?: number;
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
  sets: ActiveSet[];
  previous_sets?: { set_number: number; repetitions: number }[];
  previous_weight?: number;
  previous_total?: number;
  previous_date?: string;
  previous_last_set_reps?: number | null;
  personal_record?: number;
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
  
  // Workout timer
  const [durationSeconds, setDurationSeconds] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(true);
  
  // Loading & Saving states
  const [loading, setLoading] = useState<boolean>(true);
  const [switchingRoutine, setSwitchingRoutine] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [showAddExerciseModal, setShowAddExerciseModal] = useState<boolean>(false);
  const [saveSuccessSummary, setSaveSuccessSummary] = useState<any | null>(null);

  // Timer interval
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setDurationSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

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
      sets,
      previous_sets: prevSets,
      previous_weight: prev.previous?.weight_used,
      previous_total: prev.previous?.total_reps,
      previous_date: prev.previous?.workout_date,
      previous_last_set_reps: prev.previous?.last_set_reps ?? (prevSets.length > 0 ? prevSets[prevSets.length - 1].repetitions : null),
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
      templateData = allTemplatesList.find(t => t.id === targetTplId) || null;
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
      initialList = await Promise.all(templateData.exercises.map(te => buildActiveExercise(te)));
    } else {
      const matched = allExercisesList
        .filter(e => (targetType ? e.muscle_group.toLowerCase() === targetType.toLowerCase() : true))
        .slice(0, 4);
      initialList = await Promise.all(matched.map(ex => buildActiveExercise(ex)));
    }

    setExercises(initialList);
  };

  // Load template, exercises and historical data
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

        // If no template/type passed, pick next suggested workout from rotation (never trap user on Rest)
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
    setExercises(updated);
  };

  const stepRep = (exerciseIdx: number, setIdx: number, delta: number) => {
    setValidationError(null);
    const updated = [...exercises];
    const current = updated[exerciseIdx].sets[setIdx].repetitions;
    const prevReps = updated[exerciseIdx].sets[setIdx].previous_reps;
    let nextVal: number;
    if (current === '') {
      nextVal = Math.max(0, (prevReps ?? 8) + delta);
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
    setExercises(updated);
  };

  const handleWeightChange = (exerciseIdx: number, val: string) => {
    const updated = [...exercises];
    const parsed = parseFloat(val) || 0;
    updated[exerciseIdx].weight_used = parsed;
    setExercises(updated);
  };

  const addSet = (exerciseIdx: number) => {
    const updated = [...exercises];
    const ex = updated[exerciseIdx];
    const newSetNum = ex.sets.length + 1;
    const prevSet = ex.previous_sets?.find(ps => ps.set_number === newSetNum);
    ex.sets.push({
      set_number: newSetNum,
      repetitions: '',
      previous_reps: prevSet ? prevSet.repetitions : undefined,
    });
    setExercises(updated);
  };

  const removeSet = (exerciseIdx: number, setIdx: number) => {
    const updated = [...exercises];
    if (updated[exerciseIdx].sets.length <= 1) return;
    updated[exerciseIdx].sets.splice(setIdx, 1);
    updated[exerciseIdx].sets.forEach((s, idx) => {
      s.set_number = idx + 1;
      const prevSet = updated[exerciseIdx].previous_sets?.find(ps => ps.set_number === idx + 1);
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
    const validSets = ex.sets.filter(s => typeof s.repetitions === 'number' && s.repetitions >= 0);
    const currentTotal = validSets.reduce((sum, s) => sum + (s.repetitions as number), 0);
    const prevTotal = ex.previous_total;

    // Compare against matching sets if still mid-exercise, or full previous total once all sets are entered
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

    return {
      currentTotal,
      prevTotal,
      delta,
      percent,
      state,
      isPR,
      weightIncreased,
      allPrevSetsCovered,
      hasInput: validSets.length > 0,
    };
  };

  // Workout-wide summary calculations
  const totalWorkoutReps = exercises
    .filter(e => !e.skipped)
    .reduce((sum, e) => {
      const eStats = calculateExerciseStats(e);
      return sum + eStats.currentTotal;
    }, 0);

  const completedSetsCount = exercises
    .filter(e => !e.skipped)
    .reduce((sum, e) => {
      return sum + e.sets.filter(s => typeof s.repetitions === 'number').length;
    }, 0);

  // Save workout
  const handleSaveWorkout = async () => {
    try {
      setValidationError(null);
      const isRest = workoutType.toLowerCase() === 'rest';

      const payloadExerciseLogs = isRest
        ? []
        : exercises
            .filter(e => !e.skipped)
            .map((e) => {
              const enteredSets = e.sets
                .filter(s => typeof s.repetitions === 'number')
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
            .filter(e => e.sets.length > 0)
            .map((e, idx) => ({
              ...e,
              exercise_order: idx + 1,
            }));

      if (!isRest && payloadExerciseLogs.length === 0) {
        setValidationError('Enter reps for at least one set before saving, or switch to Rest Day.');
        return;
      }

      setSaving(true);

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
      
      // Calculate summary for congratulatory modal
      let prs = 0;
      let improvements = 0;
      exercises.forEach(e => {
        if (!e.skipped) {
          const stats = calculateExerciseStats(e);
          if (stats.hasInput) {
            if (stats.isPR) prs++;
            if (stats.state === 'improved' || stats.weightIncreased) improvements++;
          }
        }
      });

      setSaveSuccessSummary({
        sessionId: result.id,
        workoutType,
        totalReps: totalWorkoutReps,
        duration: Math.round(durationSeconds / 60),
        prs,
        improvements,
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
    <div className="bg-tracker-surface border border-tracker-border rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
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

      {/* Optional Date Picker for irregular / backdated logging */}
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

  // Rest Day Logging Interface (with switcher so user is never stuck!)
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

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-24">
      {/* Session Top Bar: Timer & Actions */}
      <div className="sticky top-20 z-20 bg-tracker-bg/95 backdrop-blur-md py-3.5 border-b border-tracker-border/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (completedSetsCount > 0) setShowExitConfirm(true);
              else onCancel();
            }}
            className="p-2 rounded-xl bg-tracker-surface border border-tracker-border hover:bg-tracker-surfaceLight text-tracker-textMuted hover:text-tracker-text transition-colors"
            title="Leave workout"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-tracker-text">{workoutType} Workout</h2>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
            <div className="flex items-center gap-2 text-xs text-tracker-textMuted">
              <span className="font-mono-numbers font-semibold text-tracker-accent">
                {formatTimer(durationSeconds)}
              </span>
              <button
                onClick={() => setIsTimerRunning(!isTimerRunning)}
                className="hover:text-tracker-text"
                title={isTimerRunning ? 'Pause timer' : 'Resume timer'}
              >
                {isTimerRunning ? <Pause className="w-3 h-3 inline" /> : <Play className="w-3 h-3 inline" />}
              </button>
              <span>•</span>
              <span className="font-mono-numbers">{totalWorkoutReps} reps logged</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowAddExerciseModal(true)}
          >
            Add Exercise
          </Button>

          <Button
            variant="primary"
            size="md"
            icon={<CheckCircle2 className="w-4 h-4" />}
            onClick={handleSaveWorkout}
            loading={saving}
          >
            Finish Workout
          </Button>
        </div>
      </div>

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

      {/* Exercises List */}
      <div className="space-y-5">
        {exercises.map((ex, exIdx) => {
          const exStats = calculateExerciseStats(ex);

          return (
            <div
              key={`${ex.exercise_id}-${exIdx}`}
              className={`
                rounded-2xl border transition-all p-4 sm:p-5 
                ${ex.skipped 
                  ? 'bg-tracker-surface/40 border-tracker-border/40 opacity-60' 
                  : 'bg-tracker-surface border-tracker-border shadow-sm'
                }
              `}
            >
              {/* Exercise Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-tracker-border/70">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-tracker-bg border border-tracker-border flex items-center justify-center text-tracker-accent font-bold text-xs shrink-0 mt-0.5">
                    {exIdx + 1}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className={`text-base font-bold ${ex.skipped ? 'line-through text-tracker-textDim' : 'text-tracker-text'}`}>
                        {ex.name}
                      </h3>
                      <Badge variant="default" size="sm">{ex.muscle_group}</Badge>
                      {ex.personal_record !== undefined && ex.personal_record > 0 && (
                        <Badge variant="gold" size="sm" icon={<Trophy className="w-3 h-3 text-amber-400" />}>
                          PR: {ex.personal_record} reps
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-tracker-textMuted mt-0.5">
                      Target: {ex.target_min_reps}–{ex.target_max_reps} reps/set
                    </p>
                  </div>
                </div>

                {/* Exercise Controls & Weight Setting */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 bg-tracker-bg border border-tracker-border rounded-xl px-3 py-1.5 text-xs">
                    <span className="text-tracker-textDim font-medium">Weight:</span>
                    <input
                      type="number"
                      step="0.5"
                      value={ex.weight_used}
                      onChange={(e) => handleWeightChange(exIdx, e.target.value)}
                      disabled={ex.skipped}
                      className="w-14 bg-transparent font-bold text-tracker-accent font-mono-numbers focus:outline-none text-right"
                    />
                    <span className="text-tracker-textMuted font-semibold">kg</span>
                  </div>

                  <button
                    onClick={() => toggleSkip(exIdx)}
                    className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-tracker-border/70 text-tracker-textMuted hover:text-tracker-text hover:bg-tracker-surfaceLight"
                  >
                    {ex.skipped ? 'Restore' : 'Skip'}
                  </button>
                </div>
              </div>

              {!ex.skipped && (
                <>
                  {/* Last Session / Progressive Overload Reference Banner */}
                  <div className="my-3 px-3 py-2.5 rounded-xl bg-tracker-bg/80 border border-tracker-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    {ex.previous_total !== undefined && ex.previous_sets && ex.previous_sets.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2 text-tracker-textMuted">
                          <History className="w-3.5 h-3.5 text-tracker-accent shrink-0" />
                          <span className="font-semibold text-tracker-text">
                            Last ({formatDaysAgo(ex.previous_date)}):
                          </span>
                          <span className="font-mono-numbers text-tracker-accent font-bold">
                            {ex.previous_weight} kg
                          </span>
                          <span>•</span>
                          <span className="font-mono-numbers">
                            {ex.previous_sets.map(s => s.repetitions).join(' / ')}
                          </span>
                          <span className="text-tracker-textDim">
                            (Total: <strong className="text-tracker-text">{ex.previous_total}</strong>)
                          </span>
                        </div>

                        <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5 shrink-0">
                          <Flame className="w-3.5 h-3.5 text-amber-400" />
                          <span>
                            Beat {ex.previous_total} reps
                            {ex.previous_last_set_reps !== null && ex.previous_last_set_reps !== undefined
                              ? ` (last set was ${ex.previous_last_set_reps})`
                              : ''}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2 text-tracker-textMuted text-xs sm:text-[13px] leading-relaxed">
                        <Sparkles className="w-4 h-4 text-tracker-accent shrink-0" />
                        <span>First session for {ex.name} — log your reps to set your progressive overload baseline.</span>
                      </div>
                    )}
                  </div>

                  {/* Sets Input Grid */}
                  <div className="space-y-2.5 mb-4">
                    <div className="grid grid-cols-12 gap-2 text-xs font-semibold text-tracker-textDim uppercase tracking-wider px-2">
                      <div className="col-span-2 sm:col-span-1 text-center">Set</div>
                      <div className="col-span-3 sm:col-span-3 text-center">Last Reps</div>
                      <div className="col-span-5 sm:col-span-5 text-center">Current Reps</div>
                      <div className="col-span-2 sm:col-span-3 text-right sm:text-left">Delta</div>
                    </div>

                    {ex.sets.map((set, setIdx) => {
                      const curReps = typeof set.repetitions === 'number' ? set.repetitions : 0;
                      const hasCurrentInput = typeof set.repetitions === 'number';
                      const prevReps = set.previous_reps;
                      const setDelta = hasCurrentInput && prevReps !== undefined ? curReps - prevReps : null;

                      return (
                        <div
                          key={`${set.set_number}-${setIdx}`}
                          className="grid grid-cols-12 gap-1.5 sm:gap-2 items-center bg-tracker-bg/50 border border-tracker-border/60 rounded-xl p-2 sm:p-2.5"
                        >
                          {/* Set Number */}
                          <div className="col-span-2 sm:col-span-1 text-center font-bold text-xs text-tracker-textMuted">
                            #{set.set_number}
                          </div>

                          {/* Previous Reps Display + Quick Fill */}
                          <div className="col-span-3 sm:col-span-3 flex flex-col items-center justify-center gap-1">
                            {prevReps !== undefined ? (
                              <>
                                <span className="inline-block px-2 py-0.5 rounded-lg bg-tracker-surfaceLight text-tracker-text text-xs font-bold font-mono-numbers border border-tracker-border/50">
                                  {prevReps} reps
                                </span>
                                {!hasCurrentInput && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => quickFillRep(exIdx, setIdx, prevReps)}
                                      className="text-xs px-2 py-0.5 rounded bg-tracker-surface hover:bg-tracker-surfaceLight text-tracker-textMuted border border-tracker-border/60 transition-colors"
                                      title={`Match last (${prevReps} reps)`}
                                    >
                                      ={prevReps}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => quickFillRep(exIdx, setIdx, prevReps + 1)}
                                      className="text-xs px-2 py-0.5 rounded bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-700/50 font-bold transition-colors"
                                      title={`Progressive overload: +1 rep (${prevReps + 1})`}
                                    >
                                      +1
                                    </button>
                                  </div>
                                )}
                              </>
                            ) : (
                              <span className="text-xs text-tracker-textDim italic">--</span>
                            )}
                          </div>

                          {/* Current Reps Input with Stepper */}
                          <div className="col-span-5 sm:col-span-5 flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => stepRep(exIdx, setIdx, -1)}
                              className="w-7 h-9 sm:w-8 sm:h-10 rounded-lg bg-tracker-surface border border-tracker-border hover:bg-tracker-surfaceLight text-tracker-textMuted hover:text-tracker-text flex items-center justify-center transition-colors"
                              title="Decrease reps"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min="0"
                              max="99"
                              placeholder={prevReps !== undefined ? `${prevReps}` : '0'}
                              value={set.repetitions}
                              onChange={(e) => handleRepChange(exIdx, setIdx, e.target.value)}
                              className="w-14 sm:w-20 h-10 text-center font-extrabold text-base rounded-xl bg-tracker-surface border-2 border-tracker-border focus:border-tracker-accent focus:bg-tracker-surfaceLight text-tracker-text font-mono-numbers transition-colors shadow-inner"
                            />
                            <button
                              type="button"
                              onClick={() => stepRep(exIdx, setIdx, 1)}
                              className="w-7 h-9 sm:w-8 sm:h-10 rounded-lg bg-tracker-surface border border-tracker-border hover:bg-tracker-surfaceLight text-tracker-accent hover:text-tracker-text flex items-center justify-center transition-colors"
                              title="Increase reps"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Live Delta & Set Actions (visible on all screen sizes) */}
                          <div className="col-span-2 sm:col-span-3 flex items-center justify-end sm:justify-between gap-1">
                            <div>
                              {setDelta !== null && hasCurrentInput ? (
                                setDelta > 0 ? (
                                  <span className="text-[11px] sm:text-xs font-bold text-emerald-400 bg-emerald-950/40 border border-emerald-700/40 px-1.5 sm:px-2 py-0.5 rounded-md inline-flex items-center gap-0.5">
                                    <TrendingUp className="w-3 h-3 hidden sm:inline" /> +{setDelta}
                                  </span>
                                ) : setDelta === 0 ? (
                                  <span className="text-[11px] sm:text-xs font-semibold text-tracker-textMuted bg-tracker-surfaceLight px-1.5 sm:px-2 py-0.5 rounded-md">
                                    =
                                  </span>
                                ) : (
                                  <span className="text-[11px] sm:text-xs font-semibold text-stone-400 bg-stone-900/60 border border-stone-700/40 px-1.5 sm:px-2 py-0.5 rounded-md">
                                    {setDelta}
                                  </span>
                                )
                              ) : null}
                            </div>

                            <button
                              type="button"
                              onClick={() => removeSet(exIdx, setIdx)}
                              disabled={ex.sets.length <= 1}
                              className="p-1 rounded text-tracker-textDim hover:text-red-300 disabled:opacity-0 transition-colors"
                              title="Delete set"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Progressive Overload Summary for this exercise */}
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

                      {/* Overload badge indicator */}
                      {exStats.hasInput && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {exStats.isPR && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                              <Trophy className="w-3.5 h-3.5 text-amber-400" />
                              New PR!
                            </span>
                          )}

                          {exStats.weightIncreased && ex.previous_weight !== undefined && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-tracker-accent/20 text-tracker-accent border border-tracker-accent/40">
                              +{(ex.weight_used - ex.previous_weight).toFixed(1).replace(/\.0$/, '')} kg weight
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
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Workout Notes */}
      <Card title="Workout Notes" subtitle="Optional reflections, energy levels, dumbbell feel">
        <textarea
          rows={3}
          value={workoutNotes}
          onChange={(e) => setWorkoutNotes(e.target.value)}
          placeholder="How did this workout feel? Form notes, fatigue, tempo..."
          className="w-full bg-tracker-bg border border-tracker-border rounded-xl p-3 text-xs text-tracker-text placeholder:text-tracker-textDim focus:outline-none focus:border-tracker-accent resize-none"
        />
      </Card>

      {/* Bottom Save Bar */}
      <div className="flex items-center justify-between pt-4">
        <Button
          variant="outline"
          size="md"
          onClick={() => {
            if (completedSetsCount > 0) setShowExitConfirm(true);
            else onCancel();
          }}
        >
          Cancel Workout
        </Button>

        <Button
          variant="primary"
          size="lg"
          icon={<CheckCircle2 className="w-5 h-5" />}
          onClick={handleSaveWorkout}
          loading={saving}
          className="px-8 shadow-lg shadow-tracker-accent/30"
        >
          Finish &amp; Save Workout
        </Button>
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
            const alreadyAdded = exercises.some(e => e.exercise_id === ae.id && !e.skipped);

            return (
              <div
                key={ae.id}
                className="flex items-center justify-between p-3 rounded-xl bg-tracker-bg border border-tracker-border hover:border-tracker-accent/50 transition-colors"
              >
                <div>
                  <h4 className="text-sm font-bold text-tracker-text">{ae.name}</h4>
                  <p className="text-xs text-tracker-textMuted">
                    {ae.muscle_group} • {ae.last_performance
                      ? `Last: ${ae.last_performance.sets.map(s => s.repetitions).join('/')} (${ae.last_performance.total_reps} reps @ ${ae.last_performance.weight_used} kg)`
                      : `Default ${ae.default_weight} kg • Target: ${ae.target_min_reps}–${ae.target_max_reps} reps`
                    }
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

      {/* Workout Complete Congratulatory Modal */}
      {saveSuccessSummary && (
        <Modal
          isOpen={true}
          onClose={onFinishWorkout}
          title="Workout Completed!"
          maxWidth="md"
        >
          <div className="text-center py-4 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-tracker-accent/20 border border-tracker-accent/40 text-tracker-accent mx-auto flex items-center justify-center">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>

            <h3 className="text-xl font-extrabold text-tracker-text">
              Great Session, Athlete!
            </h3>

            <p className="text-sm text-tracker-textMuted max-w-sm mx-auto leading-relaxed">
              Your repetition performance has been saved. Next time you train these exercises, these reps will be your target to beat!
            </p>

            <div className="grid grid-cols-3 gap-2.5 py-2">
              <div className="p-3.5 rounded-xl bg-tracker-bg border border-tracker-border space-y-1">
                <p className="text-xs text-tracker-textDim uppercase font-bold tracking-wider">Total Reps</p>
                <p className="text-lg font-extrabold text-tracker-text font-mono-numbers">
                  {saveSuccessSummary.totalReps}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-tracker-bg border border-tracker-border space-y-1">
                <p className="text-xs text-tracker-textDim uppercase font-bold tracking-wider">Overloaded</p>
                <p className="text-lg font-extrabold text-emerald-400 font-mono-numbers">
                  {saveSuccessSummary.improvements} ex
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-tracker-bg border border-tracker-border space-y-1">
                <p className="text-xs text-tracker-textDim uppercase font-bold tracking-wider">New PRs</p>
                <p className="text-lg font-extrabold text-amber-400 font-mono-numbers">
                  {saveSuccessSummary.prs} 🏆
                </p>
              </div>
            </div>

            <div className="pt-2">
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
