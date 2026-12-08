function luminance(color) {
  const [r, g, b] = color.map((part) => {
    const normal = part / 255;
    return normal <= 0.04045 ? normal / 12.92 : ((normal + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

export function contrast(foreground, background) {
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

function isColor(value) {
  return Array.isArray(value) && value.length === 3 && value.every((part) => Number.isInteger(part) && part >= 0 && part <= 255);
}

function validate(snapshot) {
  const { width, scrollWidth, targets } = snapshot ?? {};
  if (!Number.isInteger(width) || width < 240 || width > 1600 || !Number.isInteger(scrollWidth)
    || scrollWidth < 0 || scrollWidth > 50_000 || !Array.isArray(targets) || targets.length > 128) {
    throw new Error('Invalid fixture dimensions or target count.');
  }
  const ids = new Set();
  for (const target of targets) {
    if (!target || typeof target.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(target.id)
      || ids.has(target.id) || typeof target.label !== 'string' || target.label.length > 120
      || typeof target.action !== 'boolean' || typeof target.focusable !== 'boolean'
      || typeof target.text !== 'boolean' || !Number.isFinite(target.fontSize)
      || !Number.isFinite(target.fontWeight)) throw new Error('Invalid fixture target.');
    ids.add(target.id);
  }
}

export function audit(snapshot) {
  validate(snapshot);
  const failures = [];
  const skipped = [];
  if (snapshot.scrollWidth > snapshot.width + 1) {
    failures.push({ key: 'layout:reflow', check: 'Reflow', target: 'Fixture layout',
      evidence: snapshot.scrollWidth + ' px of document width in a ' + snapshot.width + ' px viewport.' });
  }
  for (const target of snapshot.targets) {
    if (target.action && !target.focusable) {
      failures.push({ key: target.id + ':keyboard', check: 'Keyboard', target: target.label,
        evidence: 'The annotated action is missing from sequential focus.' });
    }
    if (!target.text) continue;
    if (!isColor(target.foreground) || !isColor(target.background)) {
      skipped.push({ key: target.id + ':contrast', check: 'Contrast', target: target.label,
        evidence: 'This capture has no supported opaque foreground/background pair.' });
      continue;
    }
    const large = target.fontSize >= 24 || (target.fontSize >= 14 * 4 / 3 && target.fontWeight >= 700);
    const required = large ? 3 : 4.5;
    const ratio = contrast(target.foreground, target.background);
    if (ratio < required) {
      failures.push({ key: target.id + ':contrast', check: 'Contrast', target: target.label,
        evidence: ratio.toFixed(2) + ':1 measured, ' + required + ':1 required for this text.' });
    }
  }
  return { failures, skipped };
}

export function diff(baseline, candidate) {
  const before = audit(baseline);
  const after = audit(candidate);
  const previous = new Set(before.failures.map(({ key }) => key));
  const current = new Set(after.failures.map(({ key }) => key));
  return { before, after, added: after.failures.filter(({ key }) => !previous.has(key)),
    fixed: before.failures.filter(({ key }) => !current.has(key)) };
}
