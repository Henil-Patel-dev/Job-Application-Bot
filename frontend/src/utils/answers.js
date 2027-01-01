// Which drawer fields did the user actually type or change? Only those are remembered:
// an untouched pre-filled guess is not "the user's answer".
export function changedAnswers(original = [], edited = []) {
  const before = new Map((original || []).map((f) => [f.label, String(f.value ?? '')]));
  return (edited || [])
    .filter((f) => f.label && f.fieldType !== 'file' && String(f.value ?? '').trim())
    .filter((f) => before.get(f.label) !== String(f.value))
    .map((f) => ({ label: f.label, value: String(f.value) }));
}
