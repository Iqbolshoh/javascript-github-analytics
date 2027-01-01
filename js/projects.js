// CodePulse: projects page, the repositories of the profile opened on the dashboard.
(function () {
  'use strict';

  const { el, icon, formatNumber, timeAgo, languageColor } = window.UI;
  const $ = (id) => document.getElementById(id);

  let repos = [];

  function showStatus(kind, message, detail, withLink) {
    const box = $('projects-status');
    box.replaceChildren();
    if (!kind) return;
    const classes = {
      loading: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200',
      error: 'border-red-400/30 bg-red-500/10 text-red-200',
      warning: 'border-amber-400/30 bg-amber-500/10 text-amber-200',
      info: 'border-white/10 bg-white/5 text-gray-300',
    }[kind];
    box.append(el('div', { class: `rounded-xl border px-4 py-3 text-sm mb-6 ${classes}` }, [
      el('p', { class: 'font-semibold', text: message }),
      detail ? el('p', { class: 'opacity-80 mt-0.5', text: detail }) : null,
      withLink ? el('a', { href: 'index.html', class: 'inline-block mt-2 text-cyan-400 hover:underline', text: 'Search a user on the dashboard' }) : null,
    ]));
  }

  function card(repo) {
    const href = window.GH.safeUrl(repo.html_url, ['github.com']);
    const badges = [];
    if (repo.fork) badges.push('fork');
    if (repo.archived) badges.push('archived');
    return el('article', { class: 'bg-white/5 p-5 rounded-xl border border-white/10 flex flex-col hover:border-cyan-400/50 transition-colors' }, [
      el('div', { class: 'flex items-start justify-between gap-3' }, [
        el('h2', { class: 'font-bold break-all' }, [
          icon(`fa-solid ${repo.fork ? 'fa-code-fork' : 'fa-code'} text-cyan-400 mr-2`),
          el('a', { href, target: '_blank', rel: 'noopener noreferrer', class: 'hover:text-cyan-400', text: repo.name }),
        ]),
        badges.length ? el('span', { class: 'text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full border border-white/15 text-gray-400 shrink-0', text: badges.join(' · ') }) : null,
      ]),
      el('p', { class: 'text-gray-400 text-sm mt-2 flex-1 break-words', text: repo.description || 'No description' }),
      repo.topics.length ? el('div', { class: 'flex flex-wrap gap-1.5 mt-3' },
        repo.topics.map((t) => el('span', { class: 'text-[11px] px-2 py-0.5 rounded-full bg-cyan-400/10 text-cyan-300', text: t }))) : null,
      el('div', { class: 'flex flex-wrap gap-4 text-xs text-gray-300 mt-4' }, [
        repo.language ? el('span', { class: 'flex items-center gap-1' }, [
          el('span', { class: 'w-2.5 h-2.5 rounded-full inline-block', style: `background:${languageColor(repo.language)}` }), repo.language,
        ]) : null,
        el('span', { title: 'Stars' }, [icon('fa-solid fa-star text-amber-300 mr-1'), formatNumber(repo.stargazers_count)]),
        el('span', { title: 'Forks' }, [icon('fa-solid fa-code-fork text-gray-400 mr-1'), formatNumber(repo.forks_count)]),
        repo.pushed_at ? el('span', { class: 'text-gray-500', text: `pushed ${timeAgo(repo.pushed_at)}` }) : null,
      ]),
    ]);
  }

  function applyFilters() {
    const query = $('filter').value.trim().toLowerCase();
    const language = $('language').value;
    const showForks = $('show-forks').checked;
    const sort = $('sort').value;

    const list = repos.filter((r) => {
      if (!showForks && r.fork) return false;
      if (language && r.language !== language) return false;
      if (!query) return true;
      return [r.name, r.description || '', ...r.topics].some((text) => text.toLowerCase().includes(query));
    });
    const sorters = {
      stars: (a, b) => b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at),
      pushed: (a, b) => new Date(b.pushed_at) - new Date(a.pushed_at),
      name: (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
    };
    list.sort(sorters[sort] || sorters.stars);

    $('projects-count').textContent = `Showing ${list.length} of ${repos.length} repositories`;
    $('projects-grid').replaceChildren(...(list.length
      ? list.map(card)
      : [el('p', { class: 'text-gray-400 text-sm sm:col-span-2 lg:col-span-3', text: 'No repository matches these filters.' })]));
  }

  async function init() {
    const fromUrl = new URLSearchParams(location.search).get('user');
    const login = fromUrl || window.GH.lastUser();
    if (!login) {
      showStatus('info', 'No profile selected yet.', 'Open a GitHub user on the dashboard first, then come back here to browse all of their repositories.', true);
      return;
    }
    showStatus('loading', `Loading the repositories of ${login}…`);
    try {
      const { data } = await window.GH.loadProfile(login);
      repos = data.repos;
      showStatus(null);
      const { user } = data;
      $('projects-subtitle').textContent = `Public repositories of ${user.name ? `${user.name} (@${user.login})` : `@${user.login}`}`;
      document.title = `${user.login} projects - CodePulse`;
      if (data.reposTruncated) {
        showStatus('info', `Only the 300 most recently pushed of ${formatNumber(user.public_repos)} repositories are listed.`);
      }

      const languages = [...new Set(repos.map((r) => r.language).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      $('language').append(...languages.map((name) => el('option', { value: name, text: name })));
      ['filter', 'language', 'sort', 'show-forks'].forEach((id) => $(id).addEventListener('input', applyFilters));
      $('projects-tools').classList.remove('hidden');
      applyFilters();
    } catch (error) {
      if (error.kind === 'notfound') showStatus('error', `User "${login}" was not found.`, null, true);
      else if (error.kind === 'invalid') showStatus('error', 'That is not a valid GitHub username.', error.message, true);
      else if (error.kind === 'ratelimit') {
        const reset = error.reset instanceof Date && !Number.isNaN(error.reset.getTime())
          ? ` Try again at ${error.reset.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.` : ' Try again in a few minutes.';
        showStatus('warning', 'GitHub API rate limit reached (60 requests per hour without sign-in).', reset.trim());
      } else showStatus('error', 'Could not load the repositories.', error.message);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
