# Round 4c · Signed-in screens

Each pair shows the same fictional profile and records using a mocked session. Times and relative dates come from the run clock in India. The captures use reduced motion and extend the viewport vertically for a full-page view.

| Screen        | English 375 px                                                                      | Marathi 375 px                                                                      | English 1280 px                                                                       | Marathi 1280 px                                                                       |
| ------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Today         | [Before](before/en-375-today.png) · [After](after/en-375-today.png)                 | [Before](before/mr-375-today.png) · [After](after/mr-375-today.png)                 | [Before](before/en-1280-today.png) · [After](after/en-1280-today.png)                 | [Before](before/mr-1280-today.png) · [After](after/mr-1280-today.png)                 |
| For me        | [Before](before/en-375-for-me.png) · [After](after/en-375-for-me.png)               | [Before](before/mr-375-for-me.png) · [After](after/mr-375-for-me.png)               | [Before](before/en-1280-for-me.png) · [After](after/en-1280-for-me.png)               | [Before](before/mr-1280-for-me.png) · [After](after/mr-1280-for-me.png)               |
| My little one | [Before](before/en-375-my-little-one.png) · [After](after/en-375-my-little-one.png) | [Before](before/mr-375-my-little-one.png) · [After](after/mr-375-my-little-one.png) | [Before](before/en-1280-my-little-one.png) · [After](after/en-1280-my-little-one.png) | [Before](before/mr-1280-my-little-one.png) · [After](after/mr-1280-my-little-one.png) |
| Little rewind | [Before](before/en-375-little-rewind.png) · [After](after/en-375-little-rewind.png) | [Before](before/mr-375-little-rewind.png) · [After](after/mr-375-little-rewind.png) | [Before](before/en-1280-little-rewind.png) · [After](after/en-1280-little-rewind.png) | [Before](before/mr-1280-little-rewind.png) · [After](after/mr-1280-little-rewind.png) |
| My village    | [Before](before/en-375-my-village.png) · [After](after/en-375-my-village.png)       | [Before](before/mr-375-my-village.png) · [After](after/mr-375-my-village.png)       | [Before](before/en-1280-my-village.png) · [After](after/en-1280-my-village.png)       | [Before](before/mr-1280-my-village.png) · [After](after/mr-1280-my-village.png)       |

## Verification

The production build ran on loopback with a mocked signed-in session. Both routes reached the expected URL under Lighthouse 12.8.2 default mobile simulation. The final run measured the following.

| Route   | Performance | Accessibility |     LCP | CLS |
| ------- | ----------: | ------------: | ------: | --: |
| /today  |          98 |           100 | 1.149 s |   0 |
| /for-me |          96 |           100 | 1.141 s |   0 |

The first build scored 37 and 40 for performance, with 100 accessibility on both routes. Windows reported severe CPU throttling. The revised build renders the clock, ghost knots and mood picker before private data arrives. Today's measured layout shift fell from 0.088 to zero. CPU conditions also changed (Today Lighthouse benchmark index 75 to 882.5), so these two runs cannot isolate the effect of the code changes. These numbers are local measurements with empty accounts. Production traffic and physical phones remain unmeasured.

To recapture on Windows after a production build, set MAAYA_BUILD_TEST to 1 and ROUND4C to after, then run npm run test:e2e -- review4c.spec.ts --project=Edge. The opt-in capture spec checks all five routes at 360 px in English, Hindi and Marathi. The original before captures belong to 0454f09. The localized interface keeps the mock user's names, reminder titles and journal text in their original language.
