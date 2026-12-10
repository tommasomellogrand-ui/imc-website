const board = document.querySelector('.brand-board');
if (board) {
  const tabs = board.querySelector('.brand-tabs');
  const panels = [...board.querySelectorAll('section[id]')];
  if (panels.length > 1) {
    const all = document.createElement('a');
    all.href = '#brand-boutique';
    all.textContent = 'Tutti';
    tabs.prepend(all);
    const select = () => {
      const current = panels.find(panel => '#'+panel.id === location.hash);
      for (const panel of panels) panel.hidden = Boolean(current && panel !== current);
      for (const link of tabs.querySelectorAll('a')) {
        if (link.hash === (current ? '#'+current.id : all.hash)) link.setAttribute('aria-current','true');
        else link.removeAttribute('aria-current');
      }
    };
    window.addEventListener('hashchange',select);
    select();
  }
}
