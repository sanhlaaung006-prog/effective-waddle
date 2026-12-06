# NovaDash — Personal Command Center

A hand-built, fully interactive dashboard written in **vanilla HTML, CSS and JavaScript** — no frameworks, no build step, no dependencies.

Built as a live demo of web development skills: real state management, DOM rendering, persistence, timers, charts and theming.

## Run it

```bash
# any static server works, e.g.:
python3 -m http.server 8000
# then open http://localhost:8000
```

Or simply open `index.html` in a browser.

## Features

| Area | What's implemented |
| --- | --- |
| **Tasks** | Add / complete / delete, priority badges, All–Active–Done filters, clear-completed, completion ring + progress bar |
| **Focus timer** | Pomodoro 25/5/15 modes, SVG progress ring, timestamp-based timing (accurate even in a throttled tab), Web Audio finish beep, session + minute tracking |
| **Expenses** | Add/delete expenses in MMK, live totals, per-category bar chart (pure CSS), colour-coded categories |
| **Habits** | Daily checklist that resets each day (keyed by date) |
| **Notes** | Autosave (debounced) with word count |
| **Theming** | Dark/light mode via CSS custom properties, persisted, respects `prefers-color-scheme` |
| **Clock** | Live Mandalay time (`Asia/Yangon`) via the Intl API, time-aware greeting, rotating daily quote |
| **Persistence** | Everything survives a refresh via `localStorage`, with safe JSON parsing and XSS-safe rendering (`textContent` escaping) |
| **Responsive** | Grid collapses gracefully on tablet/phone |

## Code structure

- `index.html` — semantic markup, sections for each panel
- `style.css` — CSS variables for theming, glassy cards, SVG ring styles, responsive breakpoints
- `app.js` — organized in sections: storage helpers → theme → clock → tasks → timer → expenses → habits/notes

## Skills demonstrated

HTML semantics · CSS custom properties · Flexbox/Grid · JavaScript DOM rendering · Event delegation · `localStorage` state · SVG stroke animations · Web Audio API · Intl date/number formatting · accessibility basics (labels, aria) · responsive design
