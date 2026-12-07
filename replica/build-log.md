# Build log

| Screen | Date | Status | Missing | Harder than expected |
|---|---|---|---|---|
| Shell | 2026-12-07 | done | — | Python's static server lets the browser cache CSS/JS; hard-refresh while developing |
| S01 Generator | 2026-12-07 | done | drag reorder, insert between colours, picking a harmony scheme, real colour names | Keeping keyboard focus where it was across full re-renders (hex edit, shades, move) |
| S02 Save dialog | 2026-12-07 | done | — | — |
| S03 Export dialog | 2026-12-07 | done | PDF | Adobe .ase is a binary format; written by hand, not checked in an Adobe app |
| S04 Saved palettes | 2026-12-07 | done | saved single colours (accounts dropped by choice) | — |
| S05 Explore | 2026-12-07 | done | — | — |

Notes
- Data layer is fake (localStorage, 250 ms delay) behind async functions in `app/js/data.js`.
- No reference screenshots of the original exist in `replica/`, so screens were laid out from the recon notes. `clone-screens/` has desktop (1440 wide, captured scaled) and 390px shots.
