import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { WORKOUTS, DEFAULT_REST, getEffectiveWorkouts, getMuscles } from './data/workouts';
import { nextWorkoutId, bestsByExercise, estimate1RM, isWorking } from './lib/training';
import { unlockAudio, vibrate } from './lib/sound';
import { googleStatus, googleConnect, googleDisconnect, fetchWorkoutHealth, fetchReadiness, cachedReadiness, ERROR_TEXT } from './lib/googleHealth';
import { useAuth } from './hooks/useAuth';
import { useWorkoutStorage } from './hooks/useWorkoutStorage';
import { useWorkoutCustomizations } from './hooks/useWorkoutCustomizations';
import { useRestTimer } from './hooks/useRestTimer';
import { useSettings } from './hooks/useSettings';
import { useWakeLock } from './hooks/useWakeLock';
import { useLiveHeartRate } from './hooks/useLiveHeartRate';
import { summarizeSamples } from './lib/heartRate';
import { SplashScreen } from './components/SplashScreen';
import { LoginView } from './components/LoginView';
import { HomeView } from './components/HomeView';
import { HistoryView } from './components/HistoryView';
import { WorkoutView } from './components/WorkoutView';
import { SummaryView } from './components/SummaryView';
import { ProgressView } from './components/ProgressView';
import { ExerciseProgress } from './components/ExerciseProgress';
import { MoreView } from './components/MoreView';
import { EditExercises } from './components/EditExercises';
import { RestBar } from './components/RestBar';
import { PlateCalculator } from './components/PlateCalculator';
import { TabBar, Toast } from './components/ui';

const emptySet = (type) => ({ weight: '', reps: '', done: false, ...(type ? { type } : {}) });

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const { user, login, signup, logout } = useAuth();
  const [settings, updateSettings] = useSettings();

  const userId = user?.userId || null;
  const { data, persist, update } = useWorkoutStorage(userId);
  const { customs, saveCustoms, resetCustoms, replaceAllCustoms } = useWorkoutCustomizations(userId);
  const workouts = useMemo(() => getEffectiveWorkouts(customs), [customs]);
  const rest = useRestTimer({ sound: settings.sound, haptics: settings.vibrate });

  const [tab, setTab] = useState('home');
  const [progressTab, setProgressTab] = useState('muscles');
  const [exerciseId, setExerciseId] = useState(null);
  const [currentWorkoutId, setCurrentWorkoutId] = useState(null);
  const [summaryId, setSummaryId] = useState(null);
  const [editingWorkoutId, setEditingWorkoutId] = useState(null);
  const [plates, setPlates] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [google, setGoogle] = useState({ checked: false, configured: false, connected: false });
  const [healthSync, setHealthSync] = useState({}); // finishedAt -> { status, error }
  const [readiness, setReadiness] = useState(cachedReadiness);
  const [readinessLoading, setReadinessLoading] = useState(false);

  const history = data.history || [];
  const bodyweight = data.bodyweight || [];
  const exerciseNotes = data.exerciseNotes || {};
  const upNext = useMemo(() => nextWorkoutId(history, Object.keys(workouts)), [history, workouts]);
  const bests = useMemo(() => bestsByExercise(history), [history]);

  const inWorkout = !!(currentWorkoutId && data.active?.[currentWorkoutId]);
  useWakeLock(settings.wakeLock && inWorkout);

  // Heart rate follows the open workout, or any running one if you stepped back to Today.
  const runningStart = (currentWorkoutId && data.active?.[currentWorkoutId]?.startedAt)
    || Object.values(data.active || {}).map((a) => a.startedAt).filter(Boolean).sort().pop() || null;

  const showToast = useCallback((t) => {
    clearTimeout(toastTimer.current);
    setToast({ ...t, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), t.ms || 2800);
  }, []);

  // ---- Google Health ----
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get('google');
    if (result) {
      window.history.replaceState(null, '', window.location.pathname);
      if (result === 'connected') showToast({ icon: '⌚', title: 'Google Health connected', body: 'Watch data will be added when you finish a workout' });
      else showToast({ icon: '⚠️', title: 'Could not connect Google Health', body: ERROR_TEXT[params.get('reason')] || params.get('reason'), ms: 5000 });
    }
    googleStatus().then((r) => setGoogle({ checked: true, configured: !!r.configured, connected: !!r.connected, reason: r.reason }));
  }, [user, showToast]);

  const loadReadiness = useCallback(async (force = false) => {
    setReadinessLoading(true);
    const r = await fetchReadiness({ force });
    setReadinessLoading(false);
    if (!r.ok && (r.error === 'reconnect' || r.error === 'not_connected')) {
      setGoogle((g) => ({ ...g, connected: false, reason: r.error }));
      return;
    }
    setReadiness(r.ok ? r : (prev) => prev || { error: r.error });
  }, []);

  // Load on open, and again whenever the app comes back to the foreground.
  useEffect(() => {
    if (!google.connected) return;
    loadReadiness();
    const onVisible = () => document.visibilityState === 'visible' && loadReadiness();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [google.connected, loadReadiness]);

  const liveHr = useLiveHeartRate({ startedAt: runningStart, visible: inWorkout, googleConnected: google.connected });

  const syncHealth = useCallback(async (session, { retryIfEmpty = false } = {}) => {
    const key = session.finishedAt;
    setHealthSync((m) => ({ ...m, [key]: { status: 'loading' } }));
    const r = await fetchWorkoutHealth(session.startedAt || session.finishedAt - 3600000, session.finishedAt);
    if (!r.ok) {
      if (r.error === 'reconnect' || r.error === 'not_connected') setGoogle((g) => ({ ...g, connected: false, reason: r.error }));
      setHealthSync((m) => ({ ...m, [key]: { status: 'done', error: r.error } }));
      return;
    }
    const { ok, ...health } = r;
    update((prev) => ({
      ...prev,
      history: (prev.history || []).map((h) => (h.finishedAt === key && (health.synced || !h.health?.synced) ? { ...h, health } : h)),
    }));
    setHealthSync((m) => ({ ...m, [key]: { status: 'done' } }));
    // Watches usually upload a little after the workout ends: try once more.
    if (!health.synced && retryIfEmpty) setTimeout(() => syncHealth(session), 90000);
  }, [update]);

  const connectGoogle = () => googleConnect();
  const disconnectGoogle = async () => {
    if (!confirm('Disconnect Google Health? Watch data already saved stays.')) return;
    await googleDisconnect();
    setGoogle((g) => ({ ...g, connected: false }));
  };

  // ---- in-progress workout edits ----
  const updateActive = (workoutId, fn) => {
    const active = data.active?.[workoutId];
    if (!active) return;
    persist({ ...data, active: { ...data.active, [workoutId]: fn(active) } });
  };

  const exerciseSets = (workoutId, active, exId) => {
    const ex = workouts[workoutId].exercises.find((e) => e.id === exId);
    return active.sets[exId] || Array.from({ length: ex?.sets || 0 }, () => emptySet());
  };

  const writeSets = (workoutId, exId, fn) =>
    updateActive(workoutId, (active) => ({
      ...active,
      sets: { ...active.sets, [exId]: fn(exerciseSets(workoutId, active, exId)) },
    }));

  const startWorkout = (workoutId) => {
    unlockAudio();
    if (!data.active?.[workoutId]) {
      const sets = {};
      workouts[workoutId].exercises.forEach((ex) => {
        sets[ex.id] = Array.from({ length: ex.sets }, () => emptySet());
      });
      persist({ ...data, active: { ...(data.active || {}), [workoutId]: { startedAt: Date.now(), sets, notes: '' } } });
    }
    setCurrentWorkoutId(workoutId);
    window.scrollTo(0, 0);
  };

  const logSet = (ex, idx, vals) => {
    const wid = currentWorkoutId;
    const active = data.active[wid];
    const sets = exerciseSets(wid, active, ex.id);
    const set = { ...sets[idx], ...vals, done: true };

    unlockAudio();
    if (settings.vibrate) vibrate(30);
    writeSets(wid, ex.id, (arr) => arr.map((s, i) => (i === idx ? set : s)));

    // Live PR check against history and earlier sets this session.
    const prior = bests[ex.id];
    if (prior && isWorking(set)) {
      const session = sets.filter((s, i) => i !== idx && isWorking(s));
      const bestW = Math.max(prior.weight, ...session.map((s) => parseFloat(s.weight) || 0));
      const bestE = Math.max(prior.e1rm, ...session.map((s) => estimate1RM(s.weight, s.reps)));
      const w = parseFloat(set.weight) || 0;
      const e = estimate1RM(set.weight, set.reps);
      if (w > bestW) showToast({ kind: 'pr', icon: '🏆', title: `Weight PR · ${w} lb`, body: ex.name, ms: 3500 });
      else if (e > bestE) showToast({ kind: 'pr', icon: '🔥', title: `Est. 1RM PR · ${e} lb`, body: `${ex.name} · ${set.weight}×${set.reps}`, ms: 3500 });
    }

    if (settings.autoRest && set.type !== 'drop') {
      const secs = set.type === 'warmup' ? 60 : ex.restTime || DEFAULT_REST;
      rest.start(secs);
    }
  };

  const finishWorkout = (workoutId) => {
    const active = data.active[workoutId];
    if (!active) return;
    const exs = workouts[workoutId].exercises;
    const finishedAt = Date.now();

    // Snapshot names and muscles so history stays correct after edits.
    const session = {
      workoutId,
      startedAt: active.startedAt,
      finishedAt,
      sets: active.sets,
      notes: active.notes || '',
      exerciseNames: Object.fromEntries(exs.map((e) => [e.id, e.name])),
      exerciseMuscles: Object.fromEntries(exs.map((e) => [e.id, getMuscles(e)])),
    };
    // Heart rate recorded live during the workout. Google's full data replaces it on sync.
    const heartRate = summarizeSamples(liveHr.samplesFor(active.startedAt), active.startedAt);
    if (heartRate) session.health = { synced: true, source: 'live', fetchedAt: finishedAt, heartRate, exercise: null, calories: null };

    // "Last time" uses straight working sets only, so set N lines up with set N.
    const lastSession = { ...data.lastSession };
    Object.entries(active.sets).forEach(([exId, arr]) => {
      const done = arr.filter((s) => s.done && !s.type && s.reps);
      if (done.length) lastSession[exId] = done.map((s) => ({ weight: s.weight, reps: s.reps }));
    });

    const newActive = { ...data.active };
    delete newActive[workoutId];
    persist({ ...data, history: [session, ...history].slice(0, 1000), lastSession, active: newActive });

    rest.stop();
    setCurrentWorkoutId(null);
    setSummaryId(finishedAt);
    window.scrollTo(0, 0);
    if (google.connected) syncHealth(session, { retryIfEmpty: true });
  };

  const cancelWorkout = (workoutId) => {
    const newActive = { ...data.active };
    delete newActive[workoutId];
    persist({ ...data, active: newActive });
    rest.stop();
    setCurrentWorkoutId(null);
  };

  const deleteSession = (finishedAt) => persist({ ...data, history: history.filter((h) => h.finishedAt !== finishedAt) });

  const logBodyweight = (weight) => {
    const today = new Date().toDateString();
    const rest = bodyweight.filter((e) => new Date(e.date).toDateString() !== today);
    persist({ ...data, bodyweight: [...rest, { date: Date.now(), weight }].sort((a, b) => a.date - b.date) });
    showToast({ icon: '⚖️', title: `Logged ${weight} lb` });
  };

  const setSetupNote = (exId, text) => persist({ ...data, exerciseNotes: { ...exerciseNotes, [exId]: text } });

  // ---- backup ----
  const exportBackup = () => {
    const backup = { app: 'workout-tracker', version: 2, exportedAt: new Date().toISOString(), data, customs, settings };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `workout-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = async (file) => {
    try {
      const backup = JSON.parse(await file.text());
      if (backup?.app !== 'workout-tracker' || !Array.isArray(backup.data?.history)) {
        alert('That file is not a workout tracker backup.');
        return;
      }
      if (!confirm(`Replace all your data with this backup (${backup.data.history.length} sessions)? This can't be undone.`)) return;
      persist({ history: [], lastSession: {}, active: {}, prs: {}, bodyweight: [], exerciseNotes: {}, ...backup.data });
      replaceAllCustoms(backup.customs || {});
      if (backup.settings) updateSettings(backup.settings);
      showToast({ icon: '✅', title: 'Backup restored' });
    } catch {
      alert('Could not read that file.');
    }
  };

  if (showSplash) return <SplashScreen onComplete={() => setShowSplash(false)} />;
  if (!user) return <LoginView onLogin={login} onSignup={signup} />;

  // Label for the rest bar: the next set waiting in the current workout.
  let nextUp = null;
  if (inWorkout) {
    const active = data.active[currentWorkoutId];
    for (const ex of workouts[currentWorkoutId].exercises) {
      const sets = exerciseSets(currentWorkoutId, active, ex.id);
      const i = sets.findIndex((s) => !s.done);
      if (i !== -1) {
        const n = sets.slice(0, i + 1).filter((s) => s.type !== 'warmup').length;
        nextUp = `${ex.name} · ${sets[i].type === 'warmup' ? 'warm-up' : `set ${n}`}`;
        break;
      }
    }
  }

  const goTab = (t) => {
    setTab(t);
    setExerciseId(null);
    window.scrollTo(0, 0);
  };

  const summarySession = summaryId && history.find((h) => h.finishedAt === summaryId);
  let content;
  let viewKey;
  let showTabs = true;

  if (inWorkout) {
    const wid = currentWorkoutId;
    showTabs = false;
    viewKey = `w-${wid}`;
    content = (
      <WorkoutView
        workoutId={wid}
        workout={workouts[wid]}
        active={data.active[wid]}
        lastSession={data.lastSession || {}}
        bests={bests}
        exerciseNotes={exerciseNotes}
        settings={settings}
        heartRate={liveHr}
        onMaxHr={(maxHr) => updateSettings({ maxHr })}
        onConnectGoogle={google.configured && !google.connected ? connectGoogle : null}
        onBack={() => setCurrentWorkoutId(null)}
        onLogSet={logSet}
        onUpdateSet={(exId, idx, patch) => writeSets(wid, exId, (arr) => arr.map((s, i) => (i === idx ? { ...s, ...patch } : s)))}
        onAddSet={(exId, type) => writeSets(wid, exId, (arr) => [...arr, emptySet(type)])}
        onRemoveSet={(exId) => writeSets(wid, exId, (arr) => (arr.length > 1 ? arr.slice(0, -1) : arr))}
        onAddWarmups={(exId, warmups) => writeSets(wid, exId, (arr) => [...warmups, ...arr])}
        onSetupNote={setSetupNote}
        onNotesChange={(notes) => updateActive(wid, (a) => ({ ...a, notes }))}
        onFinish={() => finishWorkout(wid)}
        onCancel={() => cancelWorkout(wid)}
        onEditExercises={() => setEditingWorkoutId(wid)}
        onPlates={(target) => setPlates({ target })}
      />
    );
  } else if (summarySession) {
    showTabs = false;
    viewKey = 'summary';
    content = (
      <SummaryView
        session={summarySession}
        history={history}
        workouts={workouts}
        google={google}
        sync={healthSync[summarySession.finishedAt]}
        onSync={() => syncHealth(summarySession)}
        onDone={() => { setSummaryId(null); goTab('home'); }}
      />
    );
  } else if (tab === 'history') {
    viewKey = 'history';
    content = <HistoryView history={history} workouts={workouts} onDelete={deleteSession} google={google} healthSync={healthSync} onSync={syncHealth} />;
  } else if (tab === 'progress' && exerciseId) {
    viewKey = `ex-${exerciseId}`;
    content = <ExerciseProgress exerciseId={exerciseId} history={history} workouts={workouts} onBack={() => setExerciseId(null)} />;
  } else if (tab === 'progress') {
    viewKey = 'progress';
    content = (
      <ProgressView
        history={history}
        workouts={workouts}
        bodyweight={bodyweight}
        tab={progressTab}
        onTab={setProgressTab}
        onOpenExercise={(id) => { setExerciseId(id); window.scrollTo(0, 0); }}
        onDeleteBodyweight={(date) => persist({ ...data, bodyweight: bodyweight.filter((e) => e.date !== date) })}
      />
    );
  } else if (tab === 'more') {
    viewKey = 'more';
    content = (
      <MoreView
        user={user}
        workouts={workouts}
        settings={settings}
        onSettings={updateSettings}
        onEditProgram={setEditingWorkoutId}
        onPlates={(target) => setPlates({ target })}
        onExport={exportBackup}
        onImport={importBackup}
        onLogout={logout}
        google={google}
        onConnectGoogle={connectGoogle}
        onDisconnectGoogle={disconnectGoogle}
      />
    );
  } else {
    viewKey = 'home';
    content = (
      <HomeView
        user={user}
        active={data.active || {}}
        history={history}
        workouts={workouts}
        upNext={upNext}
        bodyweight={bodyweight}
        onStart={startWorkout}
        onLogBodyweight={logBodyweight}
        google={google}
        readiness={readiness}
        readinessLoading={readinessLoading}
        onRefreshReadiness={() => loadReadiness(true)}
        onConnectGoogle={connectGoogle}
        onOpenProgress={() => { setProgressTab('muscles'); goTab('progress'); }}
        onOpenHistory={() => goTab('history')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-glow text-zinc-100 font-sans">
      <div key={viewKey} className="animate-viewEnter">{content}</div>

      {showTabs && <TabBar tab={tab} onChange={goTab} />}

      {rest.active && !summarySession && (
        <RestBar
          seconds={rest.seconds}
          initial={rest.initial}
          aboveTabs={showTabs}
          nextUp={nextUp}
          heartRate={runningStart ? liveHr : null}
          maxHr={settings.maxHr}
          onDismiss={rest.stop}
          onAdd={() => rest.adjust(30)}
          onSub={() => rest.adjust(-15)}
        />
      )}

      {plates && <PlateCalculator initialTarget={plates.target} onClose={() => setPlates(null)} />}

      {editingWorkoutId && (
        <EditExercises
          workoutName={workouts[editingWorkoutId].name}
          exercises={workouts[editingWorkoutId].exercises}
          defaultExercises={WORKOUTS[editingWorkoutId].exercises}
          onSave={(exercises) => { saveCustoms(editingWorkoutId, exercises); setEditingWorkoutId(null); }}
          onReset={() => { resetCustoms(editingWorkoutId); setEditingWorkoutId(null); }}
          onClose={() => setEditingWorkoutId(null)}
        />
      )}

      <Toast toast={toast} />
    </div>
  );
}
