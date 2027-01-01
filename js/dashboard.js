// CodePulse: dashboard page (search form, profile card, activity chart, insights).
(function () {
  'use strict';

  const { el, icon, formatNumber, formatDate, timeAgo, languageColor } = window.UI;
  const $ = (id) => document.getElementById(id);
  const PLACEHOLDER_AVATAR = 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png';

  let busy = false;

  function showStatus(kind, message, detail) {
    const box = $('status');
    box.replaceChildren();
    if (!kind) return;
    const styles = {
      loading: ['border-cyan-400/30 bg-cyan-400/10 text-cyan-200', 'fa-solid fa-spinner fa-spin'],
      error: ['border-red-400/30 bg-red-500/10 text-red-200', 'fa-solid fa-triangle-exclamation'],
      warning: ['border-amber-400/30 bg-amber-500/10 text-amber-200', 'fa-solid fa-hourglass-half'],
      info: ['border-white/10 bg-white/5 text-gray-300', 'fa-solid fa-circle-info'],
    };
    const [classes, iconClass] = styles[kind];
    box.append(el('div', { class: `rounded-xl border px-4 py-3 text-sm text-left flex gap-3 items-start ${classes}` }, [
      icon(`${iconClass} mt-0.5`),
      el('div', {}, [el('p', { class: 'font-semibold', text: message }), detail ? el('p', { class: 'opacity-80 mt-0.5', text: detail }) : null]),
    ]));
  }

  function setBusy(value) {
    busy = value;
    $('search-button').disabled = value;
    $('username').setAttribute('aria-busy', String(value));
  }

  function errorMessage(error, login) {
    switch (error.kind) {
      case 'invalid':
        return ['error', 'That is not a valid GitHub username.', error.message];
      case 'notfound':
        return ['error', `User "${login}" was not found.`, 'Check the spelling: GitHub usernames have no spaces.'];
      case 'ratelimit': {
        const reset = error.reset instanceof Date && !Number.isNaN(error.reset.getTime()) ? error.reset : null;
        const minutes = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 60000)) : null;
        const when = reset
          ? `Try again at ${reset.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} (in about ${minutes} min).`
          : 'Try again in a few minutes.';
        return ['warning', 'GitHub API rate limit reached (60 requests per hour without sign-in).',
          `${when} Profiles you already opened in the last 10 minutes still load from the cache.`];
      }
      default:
        return ['error', 'Could not load this profile.', error.message];
    }
  }

  async function search(input) {
    if (busy) return;
    const login = window.GH.normalizeLogin(input);
    if (!login) {
      showStatus('info', 'Type a GitHub username first.');
      $('username').focus();
      return;
    }
    setBusy(true);
    showStatus('loading', `Loading ${login}…`);
    try {
      const result = await window.GH.loadProfile(login);
      render(result);
      showStatus(null);
      const url = new URL(location.href);
      url.searchParams.set('user', result.data.user.login);
      history.replaceState(null, '', url);
      $('username').value = result.data.user.login;
    } catch (error) {
      const [kind, message, detail] = errorMessage(error, login);
      showStatus(kind, message, detail);
      // Do not leave the previous profile on screen under an error about another name.
      $('dashboard').classList.add('hidden');
      $('empty-state').classList.remove('hidden');
      document.title = 'CodePulse - GitHub Analytics Dashboard';
    } finally {
      setBusy(false);
    }
  }

  function render({ data, savedAt, fromCache }) {
    const { user } = data;
    const stats = window.GH.computeStats(data);

    // Profile card
    const avatar = window.GH.safeUrl(user.avatar_url, ['githubusercontent.com']);
    $('avatar').src = avatar || PLACEHOLDER_AVATAR;
    $('avatar').alt = `${user.login} avatar`;
    $('name').textContent = user.name || user.login;
    const login = $('login');
    login.textContent = `@${user.login}`;
    login.href = window.GH.safeUrl(user.html_url, ['github.com']) || `https://github.com/${encodeURIComponent(user.login)}`;
    $('bio').textContent = user.bio || 'No bio available';
    $('repos').textContent = formatNumber(user.public_repos);
    $('followers').textContent = formatNumber(user.followers);
    $('following').textContent = formatNumber(user.following);

    const meta = [];
    if (user.company) meta.push(el('li', {}, [icon('fa-solid fa-building mr-1'), user.company]));
    if (user.location) meta.push(el('li', {}, [icon('fa-solid fa-location-dot mr-1'), user.location]));
    const blog = window.GH.blogUrl(user.blog);
    if (blog) {
      meta.push(el('li', {}, [icon('fa-solid fa-link mr-1'),
        el('a', { href: blog, target: '_blank', rel: 'noopener noreferrer nofollow', class: 'hover:text-cyan-400 break-all', text: user.blog })]));
    }
    if (user.created_at) meta.push(el('li', {}, [icon('fa-solid fa-calendar mr-1'), `Joined ${formatDate(user.created_at)}`]));
    $('meta').replaceChildren(...meta);

    renderActivity(stats);
    renderInsights(data, stats);
    renderLanguages(stats);
    renderTopRepos(stats, user);

    $('all-repos').href = `projects.html?user=${encodeURIComponent(user.login)}`;
    const notes = [`Loaded ${fromCache ? 'from the 10-minute cache' : 'from the GitHub API'} ${timeAgo(savedAt)}.`];
    if (data.reposTruncated) notes.push(`Only the 300 most recently pushed of ${formatNumber(user.public_repos)} repositories were counted.`);
    const rl = window.GH.rateLimit;
    if (!fromCache && rl.remaining !== null) notes.push(`API requests left this hour: ${rl.remaining}/${rl.limit}.`);
    $('data-note').textContent = notes.join(' ');

    $('empty-state').classList.add('hidden');
    $('dashboard').classList.remove('hidden');
    document.title = `${user.login} - CodePulse`;
  }

  function renderActivity(stats) {
    const chart = $('activity-chart');
    if (!stats.activity) {
      chart.replaceChildren(el('p', { class: 'text-sm text-gray-400 self-center', text: 'Public events could not be loaded.' }));
      return;
    }
    const max = Math.max(1, ...stats.activity.map((d) => d.count || 0));
    const total = stats.activity.reduce((sum, d) => sum + (d.count || 0), 0);
    let caption = `Public events per day, last 14 days: ${total} in total`;
    if (stats.coveredFrom) {
      const from = stats.coveredFrom.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      caption += ` (GitHub returned the latest ${stats.eventCount} events, back to ${from}; earlier days are unknown)`;
    }
    $('activity-caption').textContent = caption;
    chart.setAttribute('role', 'img');
    chart.setAttribute('aria-label', `Public events per day over the last 14 days, ${total} in total`);
    const bars = stats.activity.map((day, i) => {
      const label = day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const unknown = day.count === null;
      const height = day.count ? Math.max(6, Math.round((day.count / max) * 100)) : 2;
      const title = unknown ? `${label}: not covered by the events feed` : `${label}: ${day.count} event${day.count === 1 ? '' : 's'}`;
      return el('div', { class: 'flex-1 h-full flex flex-col items-center justify-end gap-1 min-w-0', title }, [
        el('span', { class: 'text-[10px] text-gray-400 leading-none', text: day.count ? String(day.count) : '' }),
        el('div', {
          class: `w-full max-w-[14px] rounded ${day.count ? 'bg-gradient-to-t from-purple-500 to-cyan-400' : unknown ? 'border border-dashed border-white/20' : 'bg-white/10'}`,
          style: `height:${height}%`,
        }),
        el('span', { class: 'text-[10px] text-gray-500 leading-none', text: i % 2 === 1 ? String(day.date.getDate()) : '\u00a0' }),
      ]);
    });
    chart.replaceChildren(...bars);
  }

  function renderInsights(data, stats) {
    $('insight-streak').textContent = stats.streak === null
      ? 'n/a'
      : `${stats.streak}${stats.streakOpenEnded ? '+' : ''} day${stats.streak === 1 && !stats.streakOpenEnded ? '' : 's'}`;
    $('insight-language').textContent = stats.topLanguage || 'n/a';
    $('insight-active').textContent = String(stats.activeProjects);
    $('insight-stars').textContent = formatNumber(stats.stars);
    $('insight-forks').textContent = formatNumber(stats.forks);
    $('insight-last').textContent = stats.lastActive ? timeAgo(stats.lastActive) : 'none in the last 90 days';
    $('insights-note').textContent =
      `From ${stats.ownCount} own ${stats.ownCount === 1 ? 'repository' : 'repositories'} (${stats.forkCount} ${stats.forkCount === 1 ? 'fork' : 'forks'} left out) and the ${stats.eventCount} most recent public ${stats.eventCount === 1 ? 'event' : 'events'} GitHub returned (90 days max).`;
  }

  function renderLanguages(stats) {
    const list = $('languages');
    if (!stats.languages.length) {
      list.replaceChildren(el('li', { class: 'text-gray-400', text: 'No languages detected in their own repositories.' }));
      return;
    }
    const top = stats.languages.slice(0, 6);
    list.replaceChildren(...top.map((lang) => {
      const percent = Math.round(lang.share * 100);
      return el('li', {}, [
        el('div', { class: 'flex justify-between text-gray-300 mb-1' }, [
          el('span', { text: lang.name }),
          el('span', { class: 'text-gray-400', text: `${lang.count} repo${lang.count === 1 ? '' : 's'} · ${percent}%` }),
        ]),
        el('div', { class: 'h-2 rounded bg-white/10 overflow-hidden' }, [
          el('div', { class: 'h-full rounded', style: `width:${Math.max(2, percent)}%;background:${languageColor(lang.name)}` }),
        ]),
      ]);
    }));
  }

  function renderTopRepos(stats) {
    const list = $('top-repos');
    if (!stats.topRepos.length) {
      list.replaceChildren(el('li', { class: 'text-gray-400 text-sm py-2', text: 'No public repositories of their own yet.' }));
      return;
    }
    list.replaceChildren(...stats.topRepos.map((repo) => {
      const href = window.GH.safeUrl(repo.html_url, ['github.com']);
      return el('li', { class: 'py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4' }, [
        el('div', { class: 'min-w-0' }, [
          el('a', { href, target: '_blank', rel: 'noopener noreferrer', class: 'font-semibold text-gray-100 hover:text-cyan-400 break-all', text: repo.name }),
          el('p', { class: 'text-xs text-gray-400 mt-1 line-clamp-2 break-words', text: repo.description || 'No description' }),
        ]),
        el('div', { class: 'flex gap-4 text-xs text-gray-300 shrink-0 sm:pt-1' }, [
          repo.language ? el('span', { class: 'flex items-center gap-1' }, [
            el('span', { class: 'w-2.5 h-2.5 rounded-full inline-block', style: `background:${languageColor(repo.language)}` }), repo.language,
          ]) : null,
          el('span', { title: 'Stars' }, [icon('fa-solid fa-star text-amber-300 mr-1'), formatNumber(repo.stargazers_count)]),
          el('span', { title: 'Forks' }, [icon('fa-solid fa-code-fork text-gray-400 mr-1'), formatNumber(repo.forks_count)]),
        ]),
      ]);
    }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('search-form').addEventListener('submit', (event) => {
      event.preventDefault();
      search($('username').value);
    });
    document.querySelectorAll('[data-example]').forEach((button) => {
      button.addEventListener('click', () => {
        $('username').value = button.dataset.example;
        search(button.dataset.example);
      });
    });

    // Open a shared link (?user=...) or the last searched profile.
    const fromUrl = new URLSearchParams(location.search).get('user');
    const initial = fromUrl || window.GH.lastUser();
    if (initial) {
      $('username').value = initial;
      search(initial);
    }
  });
})();
