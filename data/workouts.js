export const DEFAULT_REST = 90;

// Hex values are used for glows and charts; class strings for Tailwind.
export const WORKOUT_COLORS = {
  'upper-a': { hex: '#60a5fa', dot: 'bg-blue-400', text: 'text-blue-400', border: 'border-blue-400/40', bar: 'bg-blue-400', bg: 'bg-blue-400/10' },
  'lower-a': { hex: '#34d399', dot: 'bg-emerald-400', text: 'text-emerald-400', border: 'border-emerald-400/40', bar: 'bg-emerald-400', bg: 'bg-emerald-400/10' },
  'upper-b': { hex: '#c084fc', dot: 'bg-purple-400', text: 'text-purple-400', border: 'border-purple-400/40', bar: 'bg-purple-400', bg: 'bg-purple-400/10' },
  'lower-b': { hex: '#fbbf24', dot: 'bg-amber-400', text: 'text-amber-400', border: 'border-amber-400/40', bar: 'bg-amber-400', bg: 'bg-amber-400/10' },
};

// Weekly working-set targets. 10–20 hard sets per muscle per week is the
// commonly cited hypertrophy range; smaller muscles that get indirect work
// from compounds start lower.
export const MUSCLES = {
  chest: { label: 'Chest', target: [10, 20] },
  back: { label: 'Back', target: [10, 20] },
  shoulders: { label: 'Side/Front Delts', target: [8, 20] },
  rearDelts: { label: 'Rear Delts', target: [6, 16] },
  biceps: { label: 'Biceps', target: [8, 20] },
  triceps: { label: 'Triceps', target: [8, 20] },
  quads: { label: 'Quads', target: [10, 20] },
  hamstrings: { label: 'Hamstrings', target: [8, 16] },
  glutes: { label: 'Glutes', target: [8, 16] },
  calves: { label: 'Calves', target: [8, 16] },
  abs: { label: 'Abs', target: [6, 16] },
};

// muscles: primary = 1 set, secondary = 0.5 set toward weekly volume.
export const WORKOUTS = {
  'upper-a': {
    name: 'Upper A',
    subtitle: 'Strength + Upper Chest',
    exercises: [
      { id: 'ua-1', name: 'Incline DB Press', sets: 4, reps: '6–8', note: 'Better ROM than barbell', restTime: 180, muscles: { chest: 1, shoulders: 0.5, triceps: 0.5 } },
      { id: 'ua-2', name: 'Weighted / Assisted Pull-Ups', sets: 3, reps: '6–8', restTime: 180, muscles: { back: 1, biceps: 0.5 } },
      { id: 'ua-3', name: 'Flat Machine Press', sets: 3, reps: '8–10', note: 'Stable = push harder', restTime: 120, muscles: { chest: 1, triceps: 0.5 } },
      { id: 'ua-4', name: 'Chest-Supported Row (Heavy)', sets: 3, reps: '6–8', restTime: 150, muscles: { back: 1, rearDelts: 0.5, biceps: 0.5 } },
      { id: 'ua-5', name: 'Seated DB Shoulder Press', sets: 3, reps: '8–10', restTime: 120, muscles: { shoulders: 1, triceps: 0.5 } },
      { id: 'ua-6', name: 'Cable Triceps Pushdown', sets: 3, reps: '10–12', restTime: 60, muscles: { triceps: 1 } },
      { id: 'ua-7', name: 'Incline DB Curl', sets: 3, reps: '10–12', restTime: 60, muscles: { biceps: 1 } },
    ],
  },
  'lower-a': {
    name: 'Lower A',
    subtitle: 'Glutes + Hamstrings',
    exercises: [
      { id: 'la-1', name: 'Hack / Pendulum Squat', sets: 4, reps: '6–8', note: 'Main quad driver', restTime: 180, muscles: { quads: 1, glutes: 0.5 } },
      { id: 'la-2', name: 'Romanian Deadlift', sets: 3, reps: '8', note: 'DB or BB', restTime: 180, muscles: { hamstrings: 1, glutes: 0.5 } },
      { id: 'la-3', name: 'Leg Press (Feet high)', sets: 3, reps: '10', note: 'Glute bias', restTime: 120, muscles: { glutes: 1, quads: 0.5, hamstrings: 0.5 } },
      { id: 'la-4', name: 'Seated Leg Curl', sets: 3, reps: '12–15', restTime: 90, muscles: { hamstrings: 1 } },
      { id: 'la-5', name: 'Standing Calf Raise', sets: 4, reps: '12–15', restTime: 60, muscles: { calves: 1 } },
      { id: 'la-6', name: 'Hanging Leg Raises', sets: 3, reps: '12–15', restTime: 60, muscles: { abs: 1 } },
    ],
  },
  'upper-b': {
    name: 'Upper B',
    subtitle: 'Hypertrophy / Aesthetics',
    exercises: [
      { id: 'ub-1', name: 'Incline Machine Press / Cable Fly', sets: 3, reps: '10–12', restTime: 90, muscles: { chest: 1, shoulders: 0.5 } },
      { id: 'ub-2', name: 'Lat Pulldown', sets: 3, reps: '10–12', note: 'Neutral or wide', restTime: 90, muscles: { back: 1, biceps: 0.5 } },
      { id: 'ub-3', name: 'Lateral Raises', sets: 4, reps: '12–20', note: 'Slow + controlled', restTime: 60, muscles: { shoulders: 1 } },
      { id: 'ub-4', name: 'Rear Delt Fly (Machine)', sets: 3, reps: '15–20', restTime: 60, muscles: { rearDelts: 1 } },
      { id: 'ub-5', name: 'Overhead Cable Tri Ext', sets: 3, reps: '12–15', restTime: 60, muscles: { triceps: 1 } },
      { id: 'ub-6', name: 'Preacher / Cable Curl', sets: 3, reps: '12–15', restTime: 60, muscles: { biceps: 1 } },
      { id: 'ub-7', name: 'Face Pulls', sets: 2, reps: '15–20', restTime: 60, muscles: { rearDelts: 1, back: 0.5 } },
    ],
  },
  'lower-b': {
    name: 'Lower B',
    subtitle: 'Quad Focus + Glute Finish',
    exercises: [
      { id: 'lb-1', name: 'Hack Squat (higher reps)', sets: 3, reps: '10–12', restTime: 150, muscles: { quads: 1, glutes: 0.5 } },
      { id: 'lb-2', name: 'Leg Press (Feet low)', sets: 3, reps: '12–15', restTime: 120, muscles: { quads: 1, glutes: 0.5 } },
      { id: 'lb-3', name: 'Hip Thrust', sets: 3, reps: '10–12', note: 'Machine or BB', restTime: 120, muscles: { glutes: 1, hamstrings: 0.5 } },
      { id: 'lb-4', name: 'Leg Extension', sets: 3, reps: '12–15', note: 'Pause at top', restTime: 90, muscles: { quads: 1 } },
      { id: 'lb-5', name: 'Seated Calf Raise', sets: 4, reps: '12–15', restTime: 60, muscles: { calves: 1 } },
      { id: 'lb-6', name: 'Cable Crunch', sets: 3, reps: '15', restTime: 60, muscles: { abs: 1 } },
    ],
  },
};

const DEFAULT_BY_ID = Object.fromEntries(
  Object.values(WORKOUTS).flatMap((w) => w.exercises.map((e) => [e.id, e]))
);

// Best-effort guess for custom exercises, checked in order (first match wins).
const KEYWORDS = [
  [/rear delt|reverse fly|face pull/i, { rearDelts: 1 }],
  [/lateral|side raise|upright row/i, { shoulders: 1 }],
  [/shoulder press|overhead press|ohp|military|arnold/i, { shoulders: 1, triceps: 0.5 }],
  [/curl/i, /leg curl|hamstring curl|nordic/i, { hamstrings: 1 }, { biceps: 1 }],
  [/tricep|pushdown|skull|dip|extension/i, /leg ext|quad ext/i, { quads: 1 }, { triceps: 1 }],
  [/bench|chest|pec|fly|push-?up|press/i, /leg press/i, { quads: 1, glutes: 0.5 }, { chest: 1, triceps: 0.5 }],
  [/row|pull-?up|chin|pulldown|lat\b|pullover/i, { back: 1, biceps: 0.5 }],
  [/rdl|romanian|stiff|good morning|hamstring/i, { hamstrings: 1, glutes: 0.5 }],
  [/hip thrust|glute|kickback|abduct/i, { glutes: 1 }],
  [/squat|lunge|split|step-?up|quad/i, { quads: 1, glutes: 0.5 }],
  [/deadlift/i, { hamstrings: 0.5, glutes: 0.5, back: 0.5 }],
  [/calf/i, { calves: 1 }],
  [/crunch|ab\b|abs|plank|leg raise|core/i, { abs: 1 }],
];

export function inferMuscles(name = '') {
  for (const rule of KEYWORDS) {
    if (rule.length === 2) {
      if (rule[0].test(name)) return rule[1];
    } else {
      const [match, exception, exceptionMuscles, muscles] = rule;
      if (exception.test(name)) return exceptionMuscles;
      if (match.test(name)) return muscles;
    }
  }
  return {};
}

export function getMuscles(exercise) {
  if (!exercise) return {};
  return exercise.muscles || DEFAULT_BY_ID[exercise.id]?.muscles || inferMuscles(exercise.name);
}

export function getEffectiveWorkouts(customizations = {}) {
  const result = {};
  for (const [id, workout] of Object.entries(WORKOUTS)) {
    result[id] = customizations[id]?.exercises ? { ...workout, exercises: customizations[id].exercises } : workout;
  }
  return result;
}
