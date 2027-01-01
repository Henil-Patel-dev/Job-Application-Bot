/** Picks up to `max` tasks, taking one per user in turn (oldest first within a user). */
function selectBatch(tasks, max) {
  const byUser = new Map();
  for (const t of tasks) {
    const uid = String(t.user?._id || t.user);
    if (!byUser.has(uid)) byUser.set(uid, []);
    byUser.get(uid).push(t);
  }
  const queues = [...byUser.values()];
  const picked = [];
  for (let round = 0; picked.length < max && queues.some((q) => q.length > round); round += 1) {
    for (const q of queues) {
      if (q[round] && picked.length < max) picked.push(q[round]);
    }
  }
  return picked;
}

module.exports = { selectBatch };
