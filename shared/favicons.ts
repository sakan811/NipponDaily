/**
 * The favicon, touch icon and manifest links follow the colour mode: the
 * swap is written once, here, as source. The inline boot script in
 * nuxt.config.ts runs it before first paint and leaves it on `window` under
 * `FAVICON_SWAP_GLOBAL`; useAppStart calls that same function when the mode is
 * toggled. Data-free and import-free.
 */

export const FAVICON_SWAP_GLOBAL = "__swapFavicons";

/** Source that defines `window.__swapFavicons(isDark)`. Plain ES5 so it runs
 *  as an inline script whatever the build does to the rest of the code. */
export function faviconSwapScript(): string {
  return `window.${FAVICON_SWAP_GLOBAL} = function(isDark) {
  var folder = isDark ? 'dark' : 'light';
  var links = document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]');
  for (var i = 0; i < links.length; i++) {
    var link = links[i];
    var href = link.getAttribute('href');
    if (!href) continue;
    if (href.indexOf('/favicon-light.ico') === 0 || href.indexOf('/favicon-dark.ico') === 0) {
      link.setAttribute('href', isDark ? '/favicon-dark.ico' : '/favicon-light.ico');
    } else if (href.indexOf('/light/') === 0) {
      link.setAttribute('href', href.replace('/light/', '/' + folder + '/'));
    } else if (href.indexOf('/dark/') === 0) {
      link.setAttribute('href', href.replace('/dark/', '/' + folder + '/'));
    }
  }
};`;
}
