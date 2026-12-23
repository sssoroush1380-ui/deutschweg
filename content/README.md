# Course files

`scripts/build_content.py` turns these files into `app/data/content.json` and reports every line it does not understand.

| File | Content |
|---|---|
| `units/*.txt` | the 24 units: goals, grammar, dialogue, story, phrases, writing, speaking |
| `book-vocab.json`, `wortkasten.json`, `vocab-extra.txt` | word lists; `scripts/build_vocab.py` joins them into `vocab.json` |
| `verbs.json` | verb forms, made by `scripts/build_verbs.py` |
| `exams.txt`, `placement.txt`, `medical.txt` | practice exams, placement test, medical phrases |

## Exercises

A line starting with `?` is an exercise. ` | ` separates the parts and ` >> ` starts an explanation.

```
? mc: Ich ___ Anna. | *bin | ist | bist >> ich → bin
? gap: Wir ___ in Leipzig. (wohnen) | wohnen
? ord: Morgen fahre ich nach Köln. | I'm going to Cologne tomorrow.
? tr: I'm tired. | Ich bin müde.
? tf: Mina kommt aus Köln. | falsch >> Sie kommt aus dem Iran.
```

`*` marks the right option in `mc`; the app shuffles the options. In `gap` and `tr`, further right answers follow after ` | `; in `ord`, other right word orders follow after ` // `. `**bold**` and `*German*` work in all explanations.

## After a change

```bash
npm run content
```

```bash
npm test
```

The test lists every line that has no audio yet. `python3 scripts/audio_texts.py > clips.tsv` writes the list of all clips, and `scripts/make_audio.py` makes the missing ones.
