if (new URLSearchParams(location.search).get('directory') === 'en') {
  document.querySelectorAll('[data-directory-link]').forEach(link => {
    link.href = '/en/';
    link.textContent = link.dataset.directoryLink;
  });
  document.querySelectorAll('a.game, [data-games-link]').forEach(link => {
    const url = new URL(link.href);
    url.searchParams.set('directory', 'en');
    link.href = url.href;
  });
  const gamesLink = document.querySelector('[data-games-link]');
  if (gamesLink) gamesLink.textContent = '← All games';
  const gameNav = document.querySelector('.game-directory-nav');
  if (gameNav) gameNav.setAttribute('aria-label', 'Game navigation');
}
