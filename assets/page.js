// Folder links are canonical. Also tidy up a direct file link on a static host.
if (location.protocol.startsWith('http') && location.pathname.endsWith('/index.html')) {
  const url = new URL(location.href)
  url.pathname = url.pathname.slice(0, -'index.html'.length)
  history.replaceState(history.state, '', url)
}
