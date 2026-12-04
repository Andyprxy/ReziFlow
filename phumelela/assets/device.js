// A retry belongs to one response in one tab. Completed captures leave no draft.
const pendingKey = residence => 'rezflow-2027-attempt-' + residence;
export const newReference = () => crypto.randomUUID();
export function readPending(residence) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(pendingKey(residence)));
    return draft?.submissionId && draft.fields?.residence === residence ? draft : null;
  } catch { return null; }
}
export function savePending(residence, draft) {
  try { sessionStorage.setItem(pendingKey(residence), JSON.stringify(draft)); } catch {
    // In private modes that block storage, the open form still retains the attempt.
  }
}
export function clearPending(residence) {
  try { sessionStorage.removeItem(pendingKey(residence)); } catch {}
}
