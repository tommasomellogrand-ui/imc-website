'use strict'
const adminPage = document.querySelector('main[data-until]')
if (adminPage) {
  const expiry = performance.now() + 900000
  const clearPrivateView = () => {
    document.body.replaceChildren()
    location.replace('/kids/buildland/admin/')
  }
  window.addEventListener('pagehide', () => { document.body.style.visibility = 'hidden' })
  window.addEventListener('pageshow', event => { if (event.persisted) clearPrivateView() })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && performance.now() >= expiry) clearPrivateView()
  })
  setTimeout(clearPrivateView, 901000)
  document.querySelector('.opened')?.scrollIntoView({block:'nearest'})
}
