const fields = [
  ['title', 'a title', 'Name the troubleshooting action'],
  ['instruction', 'an instruction', 'Describe what to do'],
  ['expectedOutcome', 'an expected outcome', 'Describe the result to look for']
];

// Each check earns 25 points. Empty runbooks cannot pass any field check.
export function analyzeQuality(steps) {
  const items = Array.isArray(steps) ? steps : [];
  const needed = 3 - items.length;
  const checks = [{
    label: 'At least 3 troubleshooting steps',
    passed: needed <= 0,
    suggestion: needed > 0 ? `Add ${needed} more ${needed === 1 ? 'step' : 'steps'}.` : ''
  }];

  for (const [key, label, advice] of fields) {
    const missing = [];
    for (const [index, step] of items.entries()) {
      const value = step?.[key];
      if (typeof value !== 'string' || !value.trim()) missing.push(index + 1);
    }
    const passed = items.length > 0 && missing.length === 0;
    const target = items.length ? 'step' + (missing.length === 1 ? ' ' : 's ') + missing.join(', ') : 'each new step';
    checks.push({
      label: 'Every step has ' + label,
      passed,
      suggestion: passed ? '' : advice + ' for ' + target + '.'
    });
  }
  const pointsPerCheck = 25;
  return { score: checks.filter(check => check.passed).length * pointsPerCheck, pointsPerCheck, checks };
}
