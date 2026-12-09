# Engineering walkthrough

## Reproduce the comparison

Use the [README setup](README.md) to start the bundled demo and run the checks.

Run the narrow reflow fixture at 320 px and 480 px. Focus a reported element with the keyboard and compare the reported width with the rendered viewport.

## Verify the result

An issue should link to a reproducible viewport and element. Raising the width clears the overflow case while keeping unrelated checks independent.

## Explain the tradeoff

Checks use the rendered DOM and computed styles. A static linter would miss layout overflow, while a complete accessibility review would also include a screen reader pass and interaction coverage.
