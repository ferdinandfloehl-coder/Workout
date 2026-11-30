# Working Set

A local hypertrophy workout planner and training log for phones, iPads, and desktop browsers. Data stays in browser storage for the current origin. Reopen the same address and browser profile to resume.

## Run locally

With Node.js 20 or newer:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To use a phone or iPad on the same trusted network, run `npm run dev -- --host 0.0.0.0` and open the Network URL on that device. Use `npm test` for the training and storage checks and `npm run build` for the production build.

Open **Settings** to enter your training days and equipment and preview your split. **Week** is where you review volume and edit or swap scheduled lifts. **Today** lets you override a recommendation before starting and logs working sets, warm-ups, trials, and skips. **History** shows the prescription captured at the start of each completed workout alongside the actual entries.

## Training logic

The ACSM overview found that higher weekly volume can enhance hypertrophy and that reaching momentary failure did not consistently improve it. Robinson et al. found that hypertrophy tended to improve with training closer to failure in an exploratory meta-regression using estimated reps in reserve. The exact dose–response remains uncertain. [ACSM 2026, PMID 41843416](https://pubmed.ncbi.nlm.nih.gov/41843416/) · [Robinson et al., PMID 38970765](https://pubmed.ncbi.nlm.nih.gov/38970765/)

The app defaults to two sets, 8–12 reps, and 2 RIR, with 75 seconds of rest for isolation work and 120 for other lifts. Session length guides the number of exercises. Priority muscles train earlier and can get one extra set per eligible session. The app counts indirect sets separately without weighting them as direct sets. Working sets with at least one completed rep are counted. Height and body weight never determine a starting dumbbell or barbell load. Pull-ups log external load separately and display combined system load. A first-session trial starts at the lightest inventory option and uses completed reps and estimated effort to guide the next trial or working set.

Double progression adds a rep where the prior set shows room at the intended effort. It recommends the smallest available increase only after all prescribed sets at the same load reach the top of the range with recorded RIR at least within one rep of the effort target and no failed attempts. Incomplete sessions and unknown effort hold the prescription. Two comparable exposures with a below-range set at the target effort or harder can trigger a reduction. The 10% ceiling for automatic increases is an app default. Larger jumps suggest extending the range or trying the next load after a warm-up. Pull-up loads can be entered manually when you have a way to attach weight. Changes to weekly set count are manual and independent of load.

## Extend the app

| Change | File |
| --- | --- |
| Add an exercise | `src/domain/exercises.ts` |
| Add a split | `src/domain/splits.ts` |
| Change progression or calibration | `src/domain/progression.ts` |
| Change selection or weekly volume | `src/domain/planner.ts` |
| Add a screen | `src/views/` and the navigation/rendering in `src/App.tsx` |
| Add a save-format migration | `src/storage.ts` |

For example, add this entry to the `exercises` array.

```ts
{
  id: 'db-rear-delt-fly',
  name: 'Bent-over dumbbell reverse fly',
  pattern: 'pull',
  direct: 'Shoulders',
  indirect: ['Back'],
  equipment: ['dumbbells'],
  load: 'per hand',
  isolation: true,
}
```

The planner can select it for a pull-pattern session, and eligible pull exercise swap menus include it automatically. Stable IDs connect exercises to history. Session records store their own target and exercise snapshots so changing a split or catalog entry keeps the original prescription readable.
