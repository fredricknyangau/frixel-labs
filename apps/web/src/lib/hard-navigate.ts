/** Full page load (not a client-side route change), so no React state or router cache survives the navigation. */
export function hardNavigate(path: string): void {
  window.location.assign(path);
}
