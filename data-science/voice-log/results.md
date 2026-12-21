# Synthetic baby log evaluation

| Style | Intent | Side on feeds | Minutes MAE | Baseline other |
|---|---:|---:|---:|---:|
| en | 15/15 | 9/9 | 0.00 | 2/15 |
| hi | 13/15 | 5/9 | 0.00 | 1/15 |
| mr | 10/15 | 0/9 | 1.73 | 2/15 |
| hinglish | 15/15 | 9/9 | 2.93 | 0/15 |
| All | 53/60 | 23/36 | 1.17 | 5/60 |

Gemini 3.1 Flash-Lite received 60 in-memory eSpeak NG samples in batches of five with the app schema per item. Single-call trials hit temporary service failures. Batch results alone are scored. Batch context may affect recognition, whereas the app processes one utterance at a time. These are simulated voices, templated feeds, sleep starts and nappies with 0, 5 or 20 minute offsets. Hinglish uses phonetic Devanagari for Hindi TTS. No wake, noise or real-family evaluation is included.

The prior pilot’s Char SVC is refit on all 160 synthetic examples with seed 42 and run on Gemini transcripts. It has no baby-care labels and cannot extract side or time. The last column counts fallback classifications, not comparable intent accuracy. Exact baby-log intent coverage by that label set is 0/60. This evaluation checks extraction, not safety or production accuracy.

Run from the repository root with the data-science virtual environment, espeakng-loader and the existing server key. Use `node --env-file=.env.local --experimental-strip-types data-science/voice-log/evaluate.mjs` to resume missing batches, then execute evaluation.ipynb. Audio is piped in memory only.
