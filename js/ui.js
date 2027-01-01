// CodePulse: shared page behaviour (mobile menu, active link) and small DOM helpers.
(function () {
  'use strict';

  // Builds an element; text goes in with textContent, so API data is never parsed as HTML.
  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'style') node.setAttribute('style', value);
      else node.setAttribute(key, value === true ? '' : value);
    });
    (Array.isArray(children) ? children : [children]).forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  function icon(classes) {
    return el('i', { class: classes, 'aria-hidden': 'true' });
  }

  const numberFormat = new Intl.NumberFormat('en-US');
  const compactFormat = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

  function formatNumber(n) {
    return n >= 10000 ? compactFormat.format(n) : numberFormat.format(n);
  }

  function formatDate(date) {
    return new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function timeAgo(date) {
    const seconds = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000));
    const steps = [[60, 'second'], [60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month'], [Infinity, 'year']];
    let value = seconds;
    for (const [size, unit] of steps) {
      if (value < size) return value <= 0 && unit === 'second' ? 'just now' : `${value} ${unit}${value === 1 ? '' : 's'} ago`;
      value = Math.floor(value / size);
    }
    return '';
  }

  // Tailwind-free colour per language, so cards and bars stay consistent.
  const LANGUAGE_COLORS = {
    JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5', PHP: '#4F5D95', HTML: '#e34c26',
    CSS: '#663399', Java: '#b07219', 'C++': '#f34b7d', C: '#555555', 'C#': '#178600', Go: '#00ADD8',
    Rust: '#dea584', Ruby: '#701516', Kotlin: '#A97BFF', Swift: '#F05138', Dart: '#00B4AB', Shell: '#89e051',
    Vue: '#41b883', Blade: '#f7523f', SCSS: '#c6538c', Jupyter: '#DA5B0B', 'Jupyter Notebook': '#DA5B0B',
  };

  function languageColor(name) {
    return LANGUAGE_COLORS[name] || '#22d3ee';
  }

  function initLayout() {
    const toggle = document.getElementById('menu-toggle');
    const menu = document.getElementById('mobile-menu');
    if (toggle && menu) {
      toggle.addEventListener('click', () => {
        const open = menu.classList.toggle('hidden') === false;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.querySelector('i').className = open ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
      });
    }
    const page = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('[data-nav]').forEach((link) => {
      if (link.getAttribute('href') === page) {
        link.classList.add('text-cyan-400');
        link.setAttribute('aria-current', 'page');
      }
    });
    const year = document.getElementById('year');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  window.UI = { el, icon, formatNumber, formatDate, timeAgo, languageColor };
  document.addEventListener('DOMContentLoaded', initLayout);
})();
