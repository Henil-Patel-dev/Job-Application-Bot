/**
 * sseManager.js
 *
 * Minimal SSE broker. The main API and the worker both use the same MongoDB,
 * so the worker writes task state → the worker calls notifyUser() via a thin
 * internal HTTP call, OR we use MongoDB change streams here in the API process.
 *
 * For MVP simplicity: the API exposes a NOTIFY endpoint (internal, not auth-gated
 * from outside but only called by the worker). In production, move to a change stream.
 */

// Map of userId → array of SSE response objects
const clients = new Map();

function addClient(userId, res) {
  if (!clients.has(userId)) {
    clients.set(userId, []);
  }
  clients.get(userId).push(res);
}

function removeClient(userId, res) {
  if (!clients.has(userId)) return;
  const filtered = clients.get(userId).filter(r => r !== res);
  if (filtered.length === 0) {
    clients.delete(userId);
  } else {
    clients.set(userId, filtered);
  }
}

function notifyUser(userId, data) {
  const userClients = clients.get(String(userId));
  if (!userClients || userClients.length === 0) return;
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  userClients.forEach(res => {
    try {
      res.write(payload);
    } catch (_) {
      // Client disconnected; stale reference — safe to ignore
    }
  });
}

module.exports = { addClient, removeClient, notifyUser };
