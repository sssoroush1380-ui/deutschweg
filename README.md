# Deutschweg

An offline app for learning German from zero to the end of level A2, for Android and Windows. Help texts are in English, with Persian translations and grammar notes that can be switched off.

- 24 units (12 × A1, 12 × A2) with 1,870 words, 50 grammar lessons with 547 exercises, 24 dialogues, 24 stories, 201 phrases, writing and speaking tasks and unit tests
- three practice exams (one A1, two A2), a placement test and a small medical German section
- audio for every word, example, dialogue and story
- a daily plan of 15, 30 or 60 minutes with spaced repetition (FSRS)
- 12 trainers: articles, cases, verb endings, Perfekt, plurals, adjective endings, dictation, sentence building, numbers, clock, pairs, words in context
- no account, no ads, no network access; progress moves between devices with a backup file that is merged, not overwritten

Why it is built this way: [docs/RESEARCH.md](docs/RESEARCH.md).

## Install

Ready-made files are on the Releases page of this repository, once a version tag has been built.

- **Android 7 or newer:** open the `.apk` on the phone and allow the installation from this source. The app is not from the Play Store, so Android asks once.
- **Windows 10/11 (64 bit):** run `Deutschweg-Setup-….exe`, or `Deutschweg-Portable-….exe` without installing. The files are not signed with a paid certificate, so SmartScreen shows a warning: *More info → Run anyway*.

## Build it yourself

You need Node 22. For the Android app also JDK 17, the Android SDK (platform 35) and Gradle 8.13.

```bash
npm ci --ignore-scripts
npm run build
npm test
```

| What | Command |
|---|---|
| Try it in the browser | `npm run dev`, then open <http://localhost:8080> |
| Windows app | `npx electron-builder --win` |
| Android app | `cd android && gradle assembleRelease` |
| Browser test (needs Playwright) | `npm run test:ui` |

GitHub Actions does all of this on every push. A tag such as `v1.0.1` also creates a release with the finished files.

**Signing the Android app.** Android only installs an update over an old version when both have the same key. Store your keystore (alias `deutschweg`) as the repository secret `DW_KEYSTORE_BASE64` and its password as `DW_KEYSTORE_PASSWORD`. Without them, each build gets a throw-away debug key. Never commit the key.

## Where things are

| Folder | Content |
|---|---|
| `content/` | the course as text files, see [content/README.md](content/README.md) |
| `scripts/` | turn the course into `app/data/content.json`, make the audio, bundle the app |
| `app/src/` | the app (Preact); `store.js` holds progress and scheduling, `course.js` the plan, `drills.js` the exercises |
| `android/` | a thin Java shell with speech recognition, backup files and the daily reminder |
| `desktop/` | the Electron shell |
| `test/` | tests for the engine, the course data and the whole interface |

## Limits

- The voices are computer voices. Every clip was checked by speech recognition, not by a human ear. Listen to real people too.
- Speaking is checked by the phone's own speech service on Android; on Windows you compare your recording with the model.
- Free writing is not corrected by the app. It offers a model text, a checklist and a button that copies your text with a request for correction.
- The exams are original texts in the style of common A1 and A2 exams. They are not official.

## Licence

Code and course: MIT, see [LICENSE](LICENSE). Voices, fonts and libraries: [LICENCES.md](LICENCES.md).
