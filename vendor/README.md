# Vendored libraries

To keep the site self-contained (no CDN, works offline after the first load), the browser libraries are vendored here.

| Package | Version | License | Upstream |
| --- | --- | --- | --- |
| marked | 18.4.0 | MIT | https://github.com/markedjs/marked |
| DOMPurify | 3.5.1 | Apache-2.0 OR MPL-2.0 | https://github.com/cure53/DOMPurify |
| highlight.js | 11.11.1 | BSD-3-Clause | https://github.com/highlightjs/highlight.js |
| html-to-image | 1.11.13 | MIT | https://github.com/bubkoo/html-to-image |

Files:

- `marked.umd.js` from `marked/lib/marked.umd.js`
- `purify.min.js` from `dompurify/dist/purify.min.js`
- `highlight.min.js` from the highlight.js 11.11.1 browser distribution
- `html-to-image.js` from `html-to-image/dist/html-to-image.js`

The full license texts are in `vendor/licenses/`.
