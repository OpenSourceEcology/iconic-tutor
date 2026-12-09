const incoming = JSON.parse(document.getElementById('draft').textContent);
try {
  sessionStorage.setItem(incoming.key, JSON.stringify({part:incoming.part, notes:incoming.notes}));
  location.replace(incoming.url);
} catch {
  document.getElementById('status').textContent = 'Enable tab storage to review these notes. Your original notes are still on the walkthrough.';
}
