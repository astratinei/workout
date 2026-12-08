# Hourglass

> **Moved:** Hourglass now lives inside Cycle as the Workouts tab: https://astratinei.github.io/cycle/ . This standalone version is no longer updated.

A private workout log built around my training plan. It runs offline on my phone.
No account and no server. The data stays on the phone.

**Open it:** https://astratinei.github.io/workout/

## Install on iPhone
1. Open the link above in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open Hourglass from the Home Screen icon. After the first launch it works without internet.

> Use the Home Screen app every time, not the Safari tab. They keep separate data.

## What it does
- **Today:** the plan week and what's in this stage, glute sets this week against a target of 20, the sessions to start, and a next-morning lower-back check after glute sessions.
- **Sessions:** Gym day, Home session, Home with barbell hip thrust and the Quick gym hip thrust stop (the last two unlock in week 3). Kickback machine joins the gym day in week 5 and Smith machine RDL in week 9.
- **Logging:** kg and reps with big steppers, last time's numbers filled in, a cue for every exercise, a warm-up checklist, tags and notes. The screen stays on during a session.
- **Progress prompts:** when every set hit the top of the rep range last time, it suggests the next weight. At the 50 kg home barbell limit it suggests holds or single-leg work instead.
- **Rest timer:** starts when you tick a set, with −15 / +15 / Skip. The default is set in Settings.
- **History:** month calendar, session details, edit and delete.
- **Backup:** CSV export and import (old Hourglass tracker CSVs import too) and a full JSON backup.

## Changing the plan
Exercises, cues, rep ranges and sessions live in `js/plan.js`.
After changing any file, bump `VERSION` in `sw.js` so the phone picks up the update.
