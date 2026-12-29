# Contributing

Issues and pull requests are welcome, especially from taxonomy groups using
the program.

- The renderer is plain JavaScript with no build step: `renderer/core.js`
  holds shared state and helpers, `renderer/views*.js` one screen area each,
  `renderer/i18n.js` and `renderer/i18n_help.js` the English strings.
- Keep every user-visible string translatable: add Korean text to the `I18N`
  dictionary, or wrap composed strings with `tEN() ? … : …`.
- `main.js` holds every IPC handler; `preload.js` exposes them with `:`
  replaced by `_`.
- Run `npm start` and check the console for errors before opening a PR.
