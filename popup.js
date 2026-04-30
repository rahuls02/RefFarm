function relativeTime(isoDate) {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins < 1)   return 'just now';
  if (mins < 60)  return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7)   return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString();
}

function initials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
}

function renderHistory(history) {
  const list      = document.getElementById('historyList');
  const emptyState = document.getElementById('emptyState');
  const countEl   = document.getElementById('count');

  list.innerHTML = '';

  if (!history || history.length === 0) {
    emptyState.classList.remove('hidden');
    countEl.textContent = '';
    return;
  }

  emptyState.classList.add('hidden');
  countEl.textContent = `${history.length} sent`;

  for (const entry of history) {
    const li = document.createElement('li');

    const avatar = document.createElement('div');
    avatar.className = 'entry-avatar';
    avatar.textContent = initials(entry.name || '?');

    const body = document.createElement('div');
    body.className = 'entry-body';

    const name = document.createElement('div');
    name.className = 'entry-name';
    name.textContent = entry.name || 'Unknown';
    name.title = entry.name || '';

    const company = document.createElement('div');
    company.className = 'entry-company';
    company.textContent = entry.company || '';

    const meta = document.createElement('div');
    meta.className = 'entry-meta';

    const date = document.createElement('span');
    date.className = 'entry-date';
    date.textContent = relativeTime(entry.date);

    const link = document.createElement('a');
    link.className = 'entry-link';
    link.href = entry.linkedinUrl || '#';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'View profile →';

    meta.appendChild(date);
    if (entry.linkedinUrl) meta.appendChild(link);

    body.appendChild(name);
    body.appendChild(company);
    body.appendChild(meta);

    li.appendChild(avatar);
    li.appendChild(body);
    list.appendChild(li);
  }
}

async function load() {
  const { history = [] } = await chrome.storage.local.get('history');
  renderHistory(history);
}

document.addEventListener('DOMContentLoaded', () => {
  load();

  document.getElementById('openSettings').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  document.getElementById('clearHistory').addEventListener('click', async () => {
    if (!confirm('Clear all referral history?')) return;
    await chrome.storage.local.set({ history: [] });
    renderHistory([]);
  });
});
