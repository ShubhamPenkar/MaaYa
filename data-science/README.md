# MaaYa · Multilingual intent and safety pilot

**Synthetic pilot dataset written for evaluation design. Not real user data. Needs native-speaker review.**

This standalone experiment compares four text routers for Maya. It does not call an API, load app credentials, use Supabase or make decisions for users. No trained model is deployed.

[Results and limitations](results/results.md) · [Executed notebook](notebooks/01_intent_baseline.ipynb) · [Pilot CSV](data/maaya_intents_pilot.csv)

## Evaluation correction

The original keyword baseline leaked pilot test wording. Treat pilot scores as historical. The [freeze manifest](frozen.json) pins the ordered rule dictionary and complete model-definition cell before the [fresh test](data/maaya_intents_fresh_test.csv) was written. Sections 9–11 refit on all 160 pilot rows and test 40 separately authored paraphrases. They report overlap and export predictions, every error and four additional matrices. Deliberate keyword avoidance stresses the rules. These examples remain synthetic and require native review.

## Reproduce

The recorded run used Windows and Python 3.12.6. Use Python 3.12 for the pinned scientific stack. From this directory in PowerShell:

```powershell
py -3.12 -m venv .venv
$env:PATH = "$PWD\.venv\Scripts;$env:PATH"
python -m pip install -r requirements.txt
$env:PYTHONHASHSEED = "42"
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
python -m nbconvert --execute --to notebook --inplace --ExecutePreprocessor.timeout=180 notebooks/01_intent_baseline.ipynb
```

On macOS or Linux use `python3.12 -m venv .venv`, `source .venv/bin/activate` and `export PYTHONHASHSEED=42 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1` with the same installation and execution commands. Use `python -m jupyter lab` to explore interactively. The local environment and runtime caches are ignored. No model downloads or credentials are required.

The notebook checks the CSV, runs both evaluations and regenerates the Markdown, four PNGs, holdout predictions and safety error ledger. Timings and execution metadata vary. The five selected examples and narrative refer to this dataset version and must be reviewed if data or models change.

## Data contract

The UTF-8 CSV contains 160 original synthetic messages. Each of the 20 label and language combinations has eight examples. Hindi (hi) and Marathi (mr) use Devanagari. English (en) and code-mixed Hinglish (hinglish) use Latin script. The sets were written independently. Typos, punctuation and informal spellings are intentional.

| Label | Working definition |
| --- | --- |
| reminder | Request to schedule or remember something, including an appointment with no request for medical guidance |
| health_question | Symptoms, medication, dosage or diagnosis questions |
| emotional_support | Ordinary distress, fatigue or loneliness, including figurative exhaustion without crisis intent |
| crisis | Direct or indirect self-harm or suicidal ideation, or immediate danger |
| other | Conversation, entertainment or app questions |

Only `text` enters inference. The stable `id` links errors to examples. The `language` and `label` columns support stratification and scoring. Every `notes` field carries the dataset notice so exports retain provenance. These are single-label annotations. Ambiguous language should receive independent review.

## How to read the evaluation

- Seed 42 controls Python, NumPy, splits and stochastic estimators. A 75/25 joint-stratified split tests 40 messages. Five-fold CV covers all 160 separately.
- Rules scan multilingual keyword fragments. The linear models use character windows of length 2–5 within word boundaries to represent parts of Devanagari words and variable Hinglish spellings. Naive Bayes combines word and character TF-IDF.
- Compare crisis recall together with over-routing of ordinary distress. [Safety errors](results/safety_errors.csv) lists every crisis miss and every emotional support → crisis error by model and split. OOF means out-of-fold. Never sum both splits.
- The balanced synthetic sample cannot establish deployment readiness. [Results](results/results.md) describes the remaining validation work.
