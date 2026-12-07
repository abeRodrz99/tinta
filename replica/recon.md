# Recon map: palette generator + saved palettes

Scope (from the user): the palette generation and palette saving features of a
popular online colour-palette tool. Written from public, user-level behaviour
only. No code, copy, icons or assets from the original.

## Screens

| ID  | Screen            | Purpose                                             | Key states |
|-----|-------------------|-----------------------------------------------------|------------|
| S01 | Generator         | Full-screen row of colour columns; make new palettes fast | default, some locked, 2 colours (min), 10 colours (max), shades open, hex editing, invalid hex, mobile (stacked) |
| S02 | Save dialog       | Name + tags for the current palette                 | empty name error, long name, saving, saved |
| S03 | Export dialog     | Hand the palette off: link, CSS vars, JSON, hex list | copied |
| S05 | Explore           | Premade palettes to browse, filter, open or save    | all, filtered, no matches, saved |
| S04 | Saved palettes    | Library of the user's palettes                      | loading, empty, filled, search no-results, error, long names |

## Flows

- F1 Generate: open generator → press space (or button) → new palette; locked columns stay.
- F2 Tweak: lock a colour, edit a hex, pick a shade, add/remove/reorder columns, undo/redo.
- F3 Save: Save → name + tags → stored → appears in library.
- F4 Reuse: library → open palette in generator (URL holds the colours) → tweak → save as new / update.
- F5 Manage: rename, delete (undo), copy link, export.

## Components

Swatch column (hex, approximate name, lock, copy, shades, move, remove), toolbar,
dialog, text field, tag chips, toast, palette card, skeleton card, empty state.

## Data model (inferred)

palette { id, name, colors[hex], tags[string], createdAt, updatedAt }
