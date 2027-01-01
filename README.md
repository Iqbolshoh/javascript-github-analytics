# ⚡ javascript-github-analytics

**CodePulse**: a three-page GitHub analytics dashboard in plain HTML, Tailwind CSS (CDN) and vanilla JavaScript. Type any GitHub username and the page reads the public [GitHub REST API](https://docs.github.com/en/rest) straight from the browser, then shows the profile, top languages, stars, forks, top repositories and a 14-day activity chart, all computed from the real data.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-CDN-06B6D4?logo=tailwindcss&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2020-F7DF1E?logo=javascript&logoColor=black)
![GitHub REST API](https://img.shields.io/badge/API-GitHub_REST-181717?logo=github)
![No build](https://img.shields.io/badge/build-none-brightgreen)
![License](https://img.shields.io/badge/License-MIT-green)

![CodePulse dashboard with a real profile](screenshots/02-dashboard-iqbolshoh.webp)

> 🔓 **No token, no sign-in.** CodePulse uses the unauthenticated API, which GitHub limits to **60 requests per hour per IP address**. One profile costs 3 to 5 requests and is then cached in your browser for 10 minutes.

## 📑 Table of Contents

- [✨ Features](#-features)
- [📸 Screenshots](#-screenshots)
- [🧮 How the Numbers Are Computed](#-how-the-numbers-are-computed)
- [🚀 Getting Started](#-getting-started)
- [🗂 Structure](#-structure)
- [🛠 Tech Stack](#-tech-stack)
- [⚠️ Limits](#️-limits)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [📬 Connect with Me](#-connect-with-me)

## ✨ Features

- 🔍 **User search**: one input, the **Analyze** button or <kbd>Enter</kbd>, plus four example chips (Iqbolshoh, torvalds, gaearon, sindresorhus). A leading `@` is ignored.
- 👤 **Profile card**: avatar, name, `@login` link, bio, company, location, website, join date, repos / followers / following.
- 📊 **Activity chart**: public events per day for the last 14 days, with the count above each bar and a tooltip per day.
- 🧠 **Insights**: activity streak, top language, active projects (pushed in the last 30 days), stars earned, forks of their repos, last public activity.
- 💻 **Languages**: the top 6 languages of their own repositories, with repo count, share and a coloured bar.
- ⭐ **Top repositories**: the 5 most-starred own repositories, linked to GitHub.
- 📁 **Projects page**: every fetched repository as a card, with a text filter (name, description, topics), a language filter, sorting (stars, recently pushed, name) and an "Include forks" switch.
- 🔗 **Shareable links**: the dashboard keeps `?user=<login>` in the address bar; the last profile reopens on the next visit.
- 💾 **10-minute cache** in `localStorage`, shared by the Dashboard and Projects pages, so switching pages costs no extra requests.
- 💬 **Clear messages** for an empty or invalid username, an unknown user (404), the rate limit (403/429, with the reset time), other HTTP errors and no connection. After an error the old profile is hidden, so it is never shown under another name.
- 🛡 **Safe rendering**: every value from the API goes in with `textContent`; links are only used when they are `http(s)` (and point to `github.com` for repos and profiles); avatars only load from `githubusercontent.com`.
- 📱 **Responsive**: a hamburger menu below 768 px, stacked cards on phones, no horizontal scrolling at 390 px.
- 🌌 **Dark futuristic theme** with glassy cards and purple-to-cyan gradients.

## 📸 Screenshots

All screenshots are real: they were taken in headless Chrome against the live GitHub API on 2027-01-01. The rate-limit screen uses a simulated 403 answer, so no real limit had to be hit.

### 🖥 Desktop

| 🏠 Empty dashboard | 📊 Profile: Iqbolshoh |
|---|---|
| ![Empty dashboard](screenshots/01-dashboard-empty.webp) | ![Dashboard for Iqbolshoh](screenshots/02-dashboard-iqbolshoh.webp) |

| 📊 Profile: torvalds | ❌ Unknown user |
|---|---|
| ![Dashboard for torvalds](screenshots/03-dashboard-torvalds.webp) | ![User not found message](screenshots/04-user-not-found.webp) |

| ⏳ Rate limit (simulated 403) | 📁 Projects |
|---|---|
| ![Rate limit message](screenshots/05-rate-limit.webp) | ![Projects page](screenshots/06-projects.webp) |

| 🔎 Projects filtered ("laravel", recently pushed) | ℹ️ About |
|---|---|
| ![Filtered projects](screenshots/07-projects-filtered.webp) | ![About page](screenshots/08-about.webp) |

### 📱 Mobile (390 px)

| Dashboard | Menu open | Projects | About |
|---|---|---|---|
| ![Dashboard on a phone](screenshots/09-dashboard-mobile.webp) | ![Mobile menu](screenshots/10-menu-mobile.webp) | ![Projects on a phone](screenshots/11-projects-mobile.webp) | ![About on a phone](screenshots/12-about-mobile.webp) |

## 🧮 How the Numbers Are Computed

Per profile, `js/github.js` requests:

| Endpoint | Requests | Used for |
|---|---|---|
| `GET /users/{login}` | 1 | profile card |
| `GET /users/{login}/repos?per_page=100&sort=pushed` | 1 to 3 | languages, stars, forks, active projects, top repos, Projects page |
| `GET /users/{login}/events/public?per_page=100` | 1 | activity chart, streak, last activity |

- **Own repositories** = all fetched repositories except forks. Stars, forks, languages, active projects and top repos only count own repositories.
- **Top language** = the language set on the most own repositories (GitHub's main language per repo).
- **Active projects** = own, non-archived repositories pushed in the last 30 days.
- **Activity streak** = consecutive days with at least one public event, ending today (or yesterday if nothing happened yet today).
- **Activity chart** = events grouped by local calendar day. If GitHub returns a full page of 100 events, days older than the oldest event are drawn as dashed bars ("unknown", not zero), the caption says how far back the data goes and the streak gets a `+` (for example `2+ days`).

## 🚀 Getting Started

```bash
git clone https://github.com/Iqbolshoh/javascript-github-analytics.git
cd javascript-github-analytics
python3 -m http.server 8000
# then open http://localhost:8000
```

Serving the folder over HTTP is recommended. An internet connection is needed for the Tailwind and Font Awesome CDNs and the GitHub API. Nothing to install or build, and no API key to set.

## 🗂 Structure

```text
javascript-github-analytics/
├── index.html      # Dashboard: search form, profile, activity, insights, languages, top repos
├── projects.html   # Projects: all repositories with filter, language, sort and forks switch
├── about.html      # About: what CodePulse does and the API limits
├── js/
│   ├── ui.js         # mobile menu, active link, safe DOM builder, number/date formatting, language colours
│   ├── github.js     # API client, 403/404 handling, 10-minute cache, computeStats()
│   ├── dashboard.js  # search + rendering of the dashboard
│   └── projects.js   # rendering + filtering of the Projects page
├── screenshots/    # README images (WebP)
├── LICENSE
└── README.md
```

## 🛠 Tech Stack

- 🧱 HTML5
- 🎨 Tailwind CSS (Play CDN)
- ⚙️ Vanilla JavaScript (`fetch`, `async`/`await`, `Intl.NumberFormat`, `localStorage`)
- 🐙 GitHub REST API (unauthenticated)
- 🔣 Font Awesome 6 icons

## ⚠️ Limits

- 🕐 **60 requests per hour per IP** without sign-in. When the limit is hit, CodePulse shows the reset time; profiles opened in the last 10 minutes still load from the cache.
- 📦 At most **300 repositories** (3 pages) are fetched per user; the dashboard says so when a user has more.
- 📅 The public events feed only covers the **last 90 days**, and CodePulse reads one page (100 events). The chart and streak describe recent public activity, not GitHub's contribution calendar (which also counts private work and is not in the REST API).
- 🎨 Tailwind is loaded from the Play CDN, which is meant for prototypes; a production build would compile the CSS.

## 🤝 Contributing

Ideas and fixes are welcome:

1. 🍴 Fork the repository.
2. 🌿 Create a branch: `git checkout -b feature/my-idea`.
3. 💾 Commit your changes and push the branch.
4. 🔁 Open a pull request.

Some ideas: compare two users side by side, an optional personal token field (kept in the browser only) for a higher limit, a compiled Tailwind build, a light theme.

## 📄 License

This project is licensed under the [MIT License](LICENSE).

## 📬 Connect with Me

💬 I love meeting new people and talking about tech, business and creative ideas. You can reach me here:

<div align="center">
  <table>
    <tr>
      <td>
        <a href="https://iqbolshoh.uz" target="_blank">
          <img src="https://img.icons8.com/color/48/domain.png"
               height="40" width="40" alt="Website" title="Website" />
        </a>
      </td>
      <td>
        <a href="mailto:iilhomjonov777@gmail.com" target="_blank">
          <img src="https://raw.githubusercontent.com/gayanvoice/github-active-users-monitor/master/public/images/icons/gmail.svg"
               height="40" width="40" alt="Email" title="Email" />
        </a>
      </td>
      <td>
        <a href="https://github.com/iqbolshoh" target="_blank">
          <img src="https://raw.githubusercontent.com/rahuldkjain/github-profile-readme-generator/master/src/images/icons/Social/github.svg"
               height="40" width="40" alt="GitHub" title="GitHub" />
        </a>
      </td>
      <td>
        <a href="https://linkedin.com/in/iqbolshoh" target="_blank">
          <img src="https://raw.githubusercontent.com/gayanvoice/github-active-users-monitor/master/public/images/icons/linkedin.svg"
               height="40" width="40" alt="LinkedIn" title="LinkedIn" />
        </a>
      </td>
      <td>
        <a href="https://t.me/+998997799333" target="_blank">
          <img src="https://raw.githubusercontent.com/gayanvoice/github-active-users-monitor/master/public/images/icons/telegram.svg"
               height="40" width="40" alt="Telegram" title="Telegram" />
        </a>
      </td>
      <td>
        <a href="https://wa.me/998997799333" target="_blank">
          <img src="https://raw.githubusercontent.com/gayanvoice/github-active-users-monitor/master/public/images/icons/whatsapp.svg"
               height="40" width="40" alt="WhatsApp" title="WhatsApp" />
        </a>
      </td>
      <td>
        <a href="https://instagram.com/iqbolshoh.dev" target="_blank">
          <img src="https://raw.githubusercontent.com/rahuldkjain/github-profile-readme-generator/master/src/images/icons/Social/instagram.svg"
               height="40" width="40" alt="Instagram" title="Instagram" />
        </a>
      </td>
      <td>
        <a href="https://x.com/iqbolshoh_dev" target="_blank">
          <img src="https://img.shields.io/badge/X-000000?style=for-the-badge&logo=x&logoColor=white"
               height="40" width="40" alt="X" title="X (Twitter)" />
        </a>
      </td>
      <td>
        <a href="https://www.youtube.com/@iqbolshoh_dev" target="_blank">
          <img src="https://raw.githubusercontent.com/rahuldkjain/github-profile-readme-generator/master/src/images/icons/Social/youtube.svg"
               height="40" width="40" alt="YouTube" title="YouTube" />
        </a>
      </td>
    </tr>
  </table>
</div>
