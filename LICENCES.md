# Third-party parts

| Part | Used for | Licence |
|---|---|---|
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | scheduling of reviews | MIT |
| [Preact](https://github.com/preactjs/preact) | interface | MIT |
| [Barlow](https://github.com/jpt/barlow), [Vazirmatn](https://github.com/rastikerdar/vazirmatn) | fonts | SIL Open Font License 1.1 |
| [Electron](https://github.com/electron/electron) | Windows shell | MIT, with Chromium's own licences in the installed folder |
| [Supertonic 3](https://github.com/supertone-inc/supertonic) | made the audio files (the model itself is not in the app) | model: OpenRAIL-M, code: MIT |

The audio in `app/audio` is machine-generated speech. The OpenRAIL-M licence of the voice model sets rules for how generated speech may be used (for example, no deception and no impersonation); keep to them if you reuse the files.

Build and checking tools, not part of the app: esbuild, electron-builder, sherpa-onnx, Whisper, LanguageTool.
