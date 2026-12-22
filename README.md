# Mr. Audacious

Official artist website with an interactive vinyl collection, about page, and social links.

## Preview locally

Run `python3 -m http.server 4173` in this directory, then open `http://localhost:4173/`.

## Releases

Edit the `releases` list in `script.js` to add or update artwork, preview audio, streaming links, and release dates. The full WAV recording is not included in this repository.

## Deployment

After choosing the final HTTPS website URL, run `node configure-site.mjs https://example.com/your-site/` to generate canonical metadata, the sitemap, and the 404 page links. Publish the files with a static host such as GitHub Pages.
