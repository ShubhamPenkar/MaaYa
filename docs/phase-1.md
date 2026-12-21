# Phase 1 decisions

## Sample media

Only permanent signed-in owners may run scans. Gemini calls use the existing server key. Local Playwright uses a loopback mock, with no fallback to the provider. The development experience requires the user to confirm synthetic material. Outside development, the server refuses media unless the sample feature is explicitly enabled. Keep it disabled for real families. Consent is a manual safeguard and cannot verify that a file is synthetic.

MaaYa uses memory for capture, conversion and inference. It writes no user files, media bytes, transcripts or model responses to storage. Provider processing is external and provider retention is outside MaaYa’s control. Never use real cards or recordings with this demo. The committed evaluation fixtures and predictions are synthetic.

JPEG, PNG and HEIC input is limited to 8 MiB. The browser decodes locally, draws a canvas up to 1600 px on the long edge and encodes a fresh JPEG under 900 KB. HEIC conversion loads on demand. A protected database function reserves one of ten per-owner slots per India date before inference. Failed provider calls consume a slot. No image or vaccine names go into the quota table. Slots have no automatic cleanup yet.

Date-only history stays under explicit user control. Unknown codes become custom suggestions. Existing completion dates are unchecked even for confident matches. A single transaction checks the owner’s current birth date and the previously reviewed dates. Stale updates roll back. The rolling reminder refreshes after save through the existing tracker.

The [scan evaluation](../data-science/card-scan/results.md) measures the synthetic fixture set only. Test images use styled text, not human handwriting. Review the four date errors before considering any broader use.
