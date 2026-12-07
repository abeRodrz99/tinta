# Design tokens

Source of truth: `app/css/tokens.css`. Components in `app/css/app.css` use `var(--…)` only.
Own palette (ink, warm greys, indigo accent), system font stack, 4px spacing grid, pill buttons.
Accent #3b3bd1 on white: 7.7:1 contrast. Muted text #64636b on white: 5.9:1.
Swatch text colour is chosen per colour by contrast ratio (`inkFor` in color.js).
