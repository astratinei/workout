// The training plan (My Training Plan, Dec 2026). Change exercises, cues or sets here.

// kind: 'load' = kg + reps, 'reps' = reps only, 'time' = seconds
// range: [bottom, top] of the rep (or seconds) range, used for the progress prompts
// inc: kg to add when every set hits the top of the range
export const EX = {
  ht_machine:  { name: 'Hip thrust machine', kind: 'load', range: [8, 15], inc: 5, glute: true,
    cue: 'Ribs down, chin tucked, tuck your pelvis at the top. Stop just short of the very top, hips level with your body.' },
  abduction:   { name: 'Abduction machine', kind: 'load', range: [12, 15], inc: 5, glute: true,
    cue: 'Back against the pad. Slow on the way back in.' },
  chest_press: { name: 'Chest press', kind: 'load', range: [8, 12], inc: 2.5,
    cue: 'Shoulder blades back and down.' },
  row:         { name: 'Chest-supported row', kind: 'load', range: [8, 12], inc: 2.5,
    cue: 'Pull your elbows to your hips and squeeze between your shoulder blades. This is what builds a deep back.' },
  leg_curl:    { name: 'Seated leg curl', kind: 'load', range: [10, 15], inc: 1,
    cue: 'Slow on the way back.' },
  leg_ext:     { name: 'Leg extension', kind: 'load', range: [12, 15], inc: 2,
    cue: 'Slow on the way down. Shorten the range if your knee complains.' },
  adduction:   { name: 'Adduction machine', kind: 'load', range: [12, 15], inc: 2.5,
    cue: 'Controlled, no bouncing at the open position.' },
  rear_delt:   { name: 'Rear delt fly', kind: 'load', range: [12, 20], inc: 1,
    cue: 'Light, no shrugging. Lead with your elbows.' },
  kickback:    { name: 'Kickback machine', kind: 'load', range: [10, 15], inc: 2.5, glute: true,
    cue: 'Torso pad higher so your hips start higher. Push through your heel, not your toes.' },
  smith_rdl:   { name: 'Smith machine RDL', kind: 'load', range: [8, 12], inc: 2.5, glute: true,
    cue: 'Light, top half of the range only. Back stays flat. Last exercise of the day.' },
  dead_bug:    { name: 'Dead bug', kind: 'reps', range: [6, 6], side: true,
    cue: '5 seconds a rep. Lower back stays down. If it lifts, shorten the leg reach.' },
  bb_ht:       { name: 'Barbell hip thrust', kind: 'load', range: [8, 15], inc: 5, max: 50, glute: true,
    cue: 'Upper back on the edge of the couch, feet high on a step or blocks, bar padded. Stop just short of the very top.' },
  bridge:      { name: 'Banded glute bridge', kind: 'reps', range: [12, 20], glute: true,
    cue: 'Band above your knees. Long exhale at the top, ribs down, no arch. When 20 is easy, switch to single-leg, 8–12 per side.' },
  clamshell:   { name: 'Clamshell or banded abduction', kind: 'reps', range: [15, 25], side: true, glute: true,
    cue: 'Slow, pause at the top.' },
  split_squat: { name: 'Split squat', kind: 'reps', range: [8, 12], side: true, glute: true,
    cue: 'Hand on the pole for balance. Shorter range if your knee complains.' },
  side_plank:  { name: 'Side plank from the knees', kind: 'time', range: [20, 30], side: true,
    cue: 'Straight line from your knees to your head.' },
};

// Stages of the ramp-up, counted in weeks from the plan start date.
export const STAGES = [
  { from: 1,  to: 2,  title: 'Weeks 1–2', text: 'Gym day at 3 sets, loads back to your old numbers. Two home sessions.' },
  { from: 3,  to: 4,  title: 'Weeks 3–4', text: 'A 4th set on hip thrust and abduction. Add a second hip thrust day.' },
  { from: 5,  to: 8,  title: 'Weeks 5–8', text: 'Kickback machine joins the gym day. A third home session is optional.' },
  { from: 9,  to: 12, title: 'Weeks 9–12', text: 'Light Smith machine RDL, top half only, as the last exercise.' },
  { from: 13, to: 999, title: 'Month 4 and on', text: 'Full-range Smith RDL. Think about a second gym day if everything has held.' },
];

export function stageFor(planStart, today = new Date()) {
  const start = new Date(planStart + 'T00:00:00');
  const week = Math.max(1, Math.floor((today - start) / (7 * 864e5)) + 1);
  const idx = STAGES.findIndex(s => week >= s.from && week <= s.to);
  return { week, idx: idx < 0 ? 0 : idx, ...STAGES[idx < 0 ? 0 : idx] };
}

const e = (key, sets) => ({ key, sets });

// Sessions you can start. `from` = stage index (0 = weeks 1–2) where it becomes available.
export function templates(stageIdx) {
  const four = stageIdx >= 1 ? 4 : 3;
  return [
    {
      id: 'gym', title: 'Gym day', color: 'crimson', minutes: '60–75 min', where: 'Gym, once a week',
      note: 'One machine at a time, hip thrusts first. Exercises on the same machine sit together. Rest 1.5–2 minutes.',
      warmup: ['10 minutes on the elliptical'],
      // Grouped by machine: abduction + adduction, leg curl + leg extension, chest press + rear delt fly.
      exercises: [
        e('ht_machine', four), e('abduction', four), e('adduction', 3),
        e('leg_curl', 3), e('leg_ext', 2),
        e('chest_press', 3), e('rear_delt', 3), e('row', 3),
        ...(stageIdx >= 2 ? [e('kickback', 3)] : []),
        ...(stageIdx >= 3 ? [e('smith_rdl', 2)] : []),
        e('dead_bug', 2),
      ],
    },
    {
      id: 'home', title: 'Home session', color: 'olive', minutes: '25 min', where: 'Home, twice a week',
      note: 'Bands and bodyweight. On a pole day, do this first or keep it to dead bugs, side planks and breathing.',
      warmup: ['2 minutes marching or jumping jacks, or dance to a song', 'Cat-cow × 8', 'Banded lateral walks, 2 × 10 steps each way', 'Band pull-aparts × 15'],
      finish: ['2 minutes of 90/90 breathing, feet on the couch'],
      exercises: [e('bridge', 3), e('clamshell', 3), e('split_squat', 3), e('dead_bug', 3), e('side_plank', 3)],
    },
    {
      id: 'short_gym', title: 'Short gym session', color: 'olive', minutes: '30 min', where: 'Gym, instead of a home session',
      note: 'Counts as a home session. Hip thrusts stay on your gym day and second hip thrust day.',
      warmup: ['5 minutes on the elliptical'],
      exercises: [e('abduction', 3), e('adduction', 2), e('split_squat', 3), e('dead_bug', 3), e('side_plank', 2)],
    },
    {
      id: 'home_bb', title: 'Home with barbell hip thrust', color: 'berry', minutes: '35 min', where: 'Home, counts as your second hip thrust day',
      second: true, from: 1,
      note: 'Barbell hip thrusts first, then the usual home session.',
      warmup: ['2 minutes marching or jumping jacks, or dance to a song', 'Cat-cow × 8', 'Banded lateral walks, 2 × 10 steps each way', 'Band pull-aparts × 15'],
      finish: ['2 minutes of 90/90 breathing, feet on the couch'],
      exercises: [e('bb_ht', 3), e('bridge', 3), e('clamshell', 3), e('split_squat', 3), e('dead_bug', 3), e('side_plank', 3)],
    },
    {
      id: 'ht_stop', title: 'Quick gym hip thrust stop', color: 'berry', minutes: '15 min', where: 'Gym before 3pm, your second hip thrust day',
      second: true, from: 1,
      note: 'In and out. Abductions only if the machine is free.',
      warmup: ['5 minutes on the elliptical'],
      exercises: [e('ht_machine', 3), e('abduction', 2)],
    },
  ];
}

export const ACTIVITIES = [
  { type: 'Pole', minutes: 60 }, { type: 'Stretching', minutes: 20 }, { type: 'Yoga', minutes: 30 },
  { type: 'Cardio', minutes: 30 }, { type: 'Walk', minutes: 45 }, { type: 'Other', minutes: 30 },
];

export const TAGS = ['Period', 'Back sore', 'Low energy', 'Bad sleep', 'Sick', 'Great session'];
