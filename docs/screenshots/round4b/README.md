# MaaYa · Round 4b

## Motion gallery

Each MP4 uses a 440 × 850 Chromium viewport and fictional data. The enhanced run uses simulated 8 GB memory and eight cores with software WebGL. Reduced motion uses the same settings plus the browser preference. The clock changes in the sky comparison are simulated.

| Interaction                   | Before                        | After                       | Reduced motion                  |
| ----------------------------- | ----------------------------- | --------------------------- | ------------------------------- |
| Cloth and pointer breeze      | [before](before/cloth.mp4)    | [after](after/cloth.mp4)    | [reduced](reduced/cloth.mp4)    |
| Scroll stitching              | [before](before/thread.mp4)   | [after](after/thread.mp4)   | [reduced](reduced/thread.mp4)   |
| Today parallax                | [before](before/sky.mp4)      | [after](after/sky.mp4)      | [reduced](reduced/sky.mp4)      |
| Four IST skies                | No variants                   | [after](after/periods.mp4)  | [reduced](reduced/periods.mp4)  |
| Reminder press, edit and drag | [before](before/reminder.mp4) | [after](after/reminder.mp4) | [reduced](reduced/reminder.mp4) |
| Complete a reminder           | [before](before/knot.mp4)     | [after](after/knot.mp4)     | [reduced](reduced/knot.mp4)     |
| Tab direction                 | [before](before/tabs.mp4)     | [after](after/tabs.mp4)     | [reduced](reduced/tabs.mp4)     |
| Child press, edit and drag    | [before](before/child.mp4)    | [after](after/child.mp4)    | [reduced](reduced/child.mp4)    |
| Mood lift and tint            | [before](before/mood.mp4)     | [after](after/mood.mp4)     | [reduced](reduced/mood.mp4)     |
| Journal save                  | [before](before/journal.mp4)  | [after](after/journal.mp4)  | [reduced](reduced/journal.mp4)  |

Compare PNGs in [before](before/), [after](after/) and [reduced](reduced/). The Today scenes show [morning](after/morning.png), [afternoon](after/afternoon.png), [evening](after/evening.png) and [night](after/night.png).

## Mobile Lighthouse

Production on loopback, Lighthouse 12.8.2 default mobile simulation. The public landing page used an anonymous session. Today and For Me used mocked authenticated sessions. Each number is a single lab run. The baseline is e3b7389.

| Route   | Performance before | Performance after | Final LCP | Final CLS | Accessibility / Best Practices before and after |
| ------- | -----------------: | ----------------: | --------: | --------: | ----------------------------------------------: |
| /       |                 73 |                92 |   2.414 s |  0.000254 |                                       100 / 100 |
| /today  |                 90 |                95 |   1.498 s |   0.00547 |                                       100 / 100 |
| /for-me |                 82 |                97 |   0.956 s |   0.00277 |                                       100 / 100 |

The earlier Round 4 landing audit measured LCP 4.9 s and CLS 0. The fresh baseline above retained category scores only. The final landing result meets the requested 85, 2.5 s and 0.05 limits. LCP has only 86 ms of headroom. Retest on representative phones and the deployed origin.

Hero contrast by sRGB luminance calculation is 7.54:1 for #1c2033 on #e3a72f. White headline and sign-in text over the dark overlay clear 4.5:1 even assuming a white fabric highlight behind the text at 62% overlay coverage. The automated audits supplement manual accessibility review.

## Rendering budget

- The build measured 94,575 bytes gzipped for the full deferred loom module including Fiber, Three core and the plane renderer. The build fails over 180,000 bytes. The public page delivers the poster first.
- With 4× CPU throttling and SwiftShader, the probe counted 22.1 draws/s over its measurement window including the switch to the [poster](after/profile.png). The slow-render fallback engaged. Sustained 45 fps on hardware remains unverified.
- Each separate reduced motion, Save-Data, 4 GB memory, four-core and missing WebGL probe stayed static with no loom request. Physical tilt permissions and vibration still need phone testing.

## Reproduce

Run `npm run poster` to regenerate the WebPs from the scene, then `npm run build`. For the Playwright production checks, leave ports 3197 and 54321 free. Install Playwright Chromium and Edge and put an H.264-capable FFmpeg on PATH or set FFMPEG_PATH. These PowerShell commands overwrite the corresponding captures.

```powershell
$env:MAAYA_BUILD_TEST='1'
$env:PROFILE_CLOTH='1'
npm run test:e2e -- profile.spec.ts --project=Edge
foreach ($phase in 'after','reduced') {
  $env:EFFECTS=$phase
  npm run test:e2e -- effects.spec.ts --project=Edge
}
Remove-Item Env:EFFECTS, Env:PROFILE_CLOTH, Env:MAAYA_BUILD_TEST
```

The Edge project starts the test server. The capture and profile specs launch their own controlled Chromium browser. The baseline clips belong to the earlier build.
