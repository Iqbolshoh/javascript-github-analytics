// CodePulse: GitHub REST API client, cache and statistics.
// Uses the public, unauthenticated API (60 requests per hour per IP), so no
// token is ever stored in the code. Every response is cached in localStorage
// for 10 minutes to keep the request count low.
(function () {
  'use strict';

  const API = 'https://api.github.com';
  const CACHE_PREFIX = 'codepulse:v2:';
  const LAST_USER_KEY = 'codepulse:last-user';
  const CACHE_TTL_MS = 10 * 60 * 1000;
  const MAX_REPO_PAGES = 3; // up to 300 repositories
  const DAY_MS = 24 * 60 * 60 * 1000;
  const EVENTS_PER_PAGE = 100;

  // GitHub logins: 1-39 chars, letters, digits and single hyphens, no leading/trailing hyphen.
  const LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

  class ApiError extends Error {
    constructor(kind, message, extra = {}) {
      super(message);
      this.kind = kind; // 'invalid' | 'notfound' | 'ratelimit' | 'forbidden' | 'http' | 'network'
      Object.assign(this, extra);
    }
  }

  const rateLimit = { remaining: null, limit: null, reset: null };

  function readRateHeaders(res) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const limit = res.headers.get('x-ratelimit-limit');
    const reset = res.headers.get('x-ratelimit-reset');
    if (remaining !== null) rateLimit.remaining = Number(remaining);
    if (limit !== null) rateLimit.limit = Number(limit);
    if (reset !== null) rateLimit.reset = new Date(Number(reset) * 1000);
  }

  async function request(path) {
    let res;
    try {
      res = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
    } catch (e) {
      throw new ApiError('network', 'Could not reach GitHub. Check your internet connection and try again.');
    }
    readRateHeaders(res);

    if (res.status === 404) {
      throw new ApiError('notfound', 'No GitHub user with this name.');
    }
    if (res.status === 403 || res.status === 429) {
      if (res.status === 429 || rateLimit.remaining === 0) {
        throw new ApiError('ratelimit', 'GitHub API rate limit reached.', { reset: rateLimit.reset });
      }
      throw new ApiError('forbidden', 'GitHub refused the request (HTTP 403). Try again later.');
    }
    if (!res.ok) {
      throw new ApiError('http', `GitHub answered with HTTP ${res.status}. Try again later.`, { status: res.status });
    }
    try {
      return await res.json();
    } catch (e) {
      throw new ApiError('http', 'GitHub sent an unreadable answer. Try again later.');
    }
  }

  // Keep only the fields the UI needs, so the cache stays small.
  function slimUser(u) {
    return {
      login: u.login, name: u.name, bio: u.bio, avatar_url: u.avatar_url, html_url: u.html_url,
      company: u.company, location: u.location, blog: u.blog, created_at: u.created_at,
      public_repos: u.public_repos, followers: u.followers, following: u.following, type: u.type,
    };
  }

  function slimRepo(r) {
    return {
      name: r.name, description: r.description, html_url: r.html_url, language: r.language,
      stargazers_count: r.stargazers_count, forks_count: r.forks_count, fork: r.fork,
      archived: r.archived, pushed_at: r.pushed_at, updated_at: r.updated_at, topics: (r.topics || []).slice(0, 4),
    };
  }

  function slimEvent(e) {
    return { type: e.type, created_at: e.created_at, repo: e.repo && e.repo.name };
  }

  function cacheGet(login) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + login.toLowerCase());
      if (!raw) return null;
      const entry = JSON.parse(raw);
      if (!entry || Date.now() - entry.savedAt > CACHE_TTL_MS) return null;
      return entry;
    } catch (e) {
      return null;
    }
  }

  function cacheSet(login, data) {
    const entry = { savedAt: Date.now(), data };
    try {
      localStorage.setItem(CACHE_PREFIX + login.toLowerCase(), JSON.stringify(entry));
    } catch (e) {
      // Storage full or disabled: the app still works, just without a cache.
    }
    return entry;
  }

  function normalizeLogin(input) {
    return String(input || '').trim().replace(/^@/, '');
  }

  function isValidLogin(login) {
    return LOGIN_RE.test(login);
  }

  // Fetches profile, repositories and recent public events (3-5 requests),
  // or returns the cached copy. Resolves to { data, savedAt, fromCache }.
  async function loadProfile(input) {
    const login = normalizeLogin(input);
    if (!isValidLogin(login)) {
      throw new ApiError('invalid', 'A GitHub username has 1-39 letters, digits or single hyphens.');
    }

    const cached = cacheGet(login);
    if (cached) {
      rememberLastUser(cached.data.user.login);
      return { data: cached.data, savedAt: cached.savedAt, fromCache: true };
    }

    const user = slimUser(await request(`/users/${encodeURIComponent(login)}`));
    const pages = Math.min(MAX_REPO_PAGES, Math.max(1, Math.ceil(user.public_repos / 100)));
    const repoRequests = [];
    for (let page = 1; page <= pages; page++) {
      repoRequests.push(request(`/users/${encodeURIComponent(user.login)}/repos?per_page=100&sort=pushed&page=${page}`));
    }
    // Events are optional: if they fail, the dashboard still shows the rest.
    const eventsRequest = request(`/users/${encodeURIComponent(user.login)}/events/public?per_page=${EVENTS_PER_PAGE}`)
      .catch((e) => (e.kind === 'ratelimit' ? Promise.reject(e) : null));

    const [repoPages, events] = await Promise.all([Promise.all(repoRequests), eventsRequest]);
    const data = {
      user,
      repos: repoPages.flat().map(slimRepo),
      reposTruncated: user.public_repos > MAX_REPO_PAGES * 100,
      events: Array.isArray(events) ? events.map(slimEvent) : null,
    };
    const entry = cacheSet(user.login, data);
    rememberLastUser(user.login);
    return { data, savedAt: entry.savedAt, fromCache: false };
  }

  function rememberLastUser(login) {
    try { localStorage.setItem(LAST_USER_KEY, login); } catch (e) { /* ignore */ }
  }

  function lastUser() {
    try {
      const login = localStorage.getItem(LAST_USER_KEY);
      return login && isValidLogin(login) ? login : null;
    } catch (e) {
      return null;
    }
  }

  function dayKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // All numbers the dashboard shows, computed from the fetched data.
  function computeStats(data, now = new Date()) {
    const own = data.repos.filter((r) => !r.fork);
    const stars = own.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
    const forks = own.reduce((sum, r) => sum + (r.forks_count || 0), 0);
    const activeSince = now.getTime() - 30 * DAY_MS;
    const activeProjects = own.filter((r) => !r.archived && new Date(r.pushed_at).getTime() >= activeSince).length;

    const langCounts = new Map();
    own.forEach((r) => {
      if (r.language) langCounts.set(r.language, (langCounts.get(r.language) || 0) + 1);
    });
    const withLanguage = [...langCounts.values()].reduce((a, b) => a + b, 0);
    const languages = [...langCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count, share: withLanguage ? count / withLanguage : 0 }));

    const topRepos = [...own]
      .sort((a, b) => b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at))
      .slice(0, 5);

    // Activity: public events per day over the last 14 days.
    let activity = null;
    let streak = null;
    let lastActive = null;
    let coveredFrom = null;
    let streakOpenEnded = false;
    if (data.events) {
      const perDay = new Map();
      data.events.forEach((e) => {
        const key = dayKey(e.created_at);
        perDay.set(key, (perDay.get(key) || 0) + 1);
      });
      // A full page (100 events) means older events were cut off: days before
      // the oldest returned event are unknown, not zero.
      const oldest = data.events.length ? new Date(data.events[data.events.length - 1].created_at) : null;
      coveredFrom = data.events.length >= EVENTS_PER_PAGE && oldest
        ? new Date(oldest.getFullYear(), oldest.getMonth(), oldest.getDate())
        : null;
      activity = [];
      for (let i = 13; i >= 0; i--) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const known = !coveredFrom || day >= coveredFrom;
        activity.push({ date: day, count: known ? perDay.get(dayKey(day)) || 0 : null });
      }
      // Streak: consecutive days with at least one public event, ending today
      // (or yesterday, when nothing happened yet today).
      streak = 0;
      let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (!perDay.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
      while (perDay.has(dayKey(cursor))) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      }
      // The streak may go on past the oldest event we have.
      streakOpenEnded = Boolean(coveredFrom && streak > 0 && dayKey(cursor) < dayKey(coveredFrom));
      if (data.events.length) lastActive = new Date(data.events[0].created_at);
    }

    return {
      ownCount: own.length,
      forkCount: data.repos.length - own.length,
      stars, forks, activeProjects, languages,
      topLanguage: languages.length ? languages[0].name : null,
      topRepos, activity, streak, streakOpenEnded, coveredFrom, lastActive,
      eventCount: data.events ? data.events.length : 0,
    };
  }

  // Only trust links that really point where GitHub says they point.
  function safeUrl(url, allowedHosts) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
      if (allowedHosts && !allowedHosts.some((h) => u.hostname === h || u.hostname.endsWith('.' + h))) return null;
      return u.href;
    } catch (e) {
      return null;
    }
  }

  function blogUrl(blog) {
    if (!blog) return null;
    const value = /^https?:\/\//i.test(blog) ? blog : `https://${blog}`;
    return safeUrl(value);
  }

  window.GH = {
    ApiError, rateLimit, loadProfile, computeStats, isValidLogin, normalizeLogin,
    lastUser, safeUrl, blogUrl, CACHE_TTL_MS,
  };
})();
