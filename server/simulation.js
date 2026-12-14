export function summarize(outcomes) {
  const total = outcomes.length;
  const blocked = outcomes.filter(value => value === 'Blocked').length;
  return { total, completed: total - blocked, blocked, status: blocked ? 'Blocked' : 'Completed' };
}
