if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('music-entering');
  window.setTimeout(() => document.documentElement.classList.remove('music-entering'), 2200);
}
