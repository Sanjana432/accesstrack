# AccessTrack

AccessTrack compares the accessibility evidence for two shipped versions of a component. It serves bundled HTML fixtures, measures their rendered layout and computed styles in real browser frames, and reports new findings at a chosen width.

## Run

Use Node.js 22 or newer.

~~~sh
node app.mjs serve
node --test
~~~

Open [the comparison](http://127.0.0.1:8210/). At 320 px the candidate introduces three findings. Its document scrolls to 470 px, its continue action is no longer in sequential focus, and its helper text has reduced contrast. Try 480 px to see the reflow finding clear while the other two remain. Press Tab in the baseline and candidate previews to inspect the known focus difference manually.

Select **Export capture** to save the snapshots. The CLI reproduces the comparison from the saved metadata.

~~~sh
node app.mjs diff accesstrack-capture.json
~~~

## Scope

- The reflow check detects horizontal document overflow inside the fixture. The default test width is 320 CSS px. [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
- The keyboard check evaluates sequential focus eligibility for annotated actions using the rendered DOM. Manual keyboard checks are still needed for behavior that changes as users interact. [W3C keyboard guidance](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html)
- The contrast check uses computed sRGB foreground and opaque ancestor background colors. It applies the 4.5:1 normal-text and 3:1 large-text thresholds. Unsupported paints are marked as skipped. [W3C contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

The fixtures are local, controlled components and scripts inside their frames are disabled. The measurements cover these three checks and annotated targets. They do not constitute a site-wide accessibility audit.

[Engineering walkthrough](ENGINEERING.md) covers a reproducible comparison, the expected evidence, and the model boundary.
