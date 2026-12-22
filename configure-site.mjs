import { readFile, writeFile } from "node:fs/promises";

const input = process.argv[2];
if (!input) {
  console.error("Usage: node configure-site.mjs https://example.com/your-site/");
  process.exit(1);
}

let base;
try {
  base = new URL(input);
  if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) {
    throw new Error("Use an HTTPS site URL without credentials, a query, or a fragment.");
  }
} catch (error) {
  console.error(`Invalid site URL: ${error.message}`);
  process.exit(1);
}
if (!base.pathname.endsWith("/")) base.pathname += "/";

const pages = ["index.html", "music.html", "about.html", "socials.html", "privacy.html", "terms.html"];
const marker = /<!-- SITE_URL_METADATA_START -->[\s\S]*?<!-- SITE_URL_METADATA_END -->/;
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const urls = pages.map((page) => new URL(page === "index.html" ? "./" : page, base).href);
const image = new URL("assets/social-preview.png", base).href;
const updates = await Promise.all(pages.map(async (page, index) => {
  const content = await readFile(new URL(page, import.meta.url), "utf8");
  if (!marker.test(content)) throw new Error(`Metadata marker missing from ${page}.`);
  const metadata = `<!-- SITE_URL_METADATA_START -->\n  <link rel="canonical" href="${escape(urls[index])}" />\n  <meta property="og:url" content="${escape(urls[index])}" />\n  <meta property="og:image" content="${escape(image)}" />\n  <meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />\n  <meta property="og:image:alt" content="Mr. Audacious artist branding" />\n  <!-- SITE_URL_METADATA_END -->`;
  return { page, content: content.replace(marker, metadata) };
}));
const notFoundPath = new URL("404.html", import.meta.url);
const notFound = await readFile(notFoundPath, "utf8");
const homeMarker = /<!-- SITE_HOME_LINK_START -->[\s\S]*?<!-- SITE_HOME_LINK_END -->/;
if (!homeMarker.test(notFound)) throw new Error("Home-link marker missing from 404.html.");
const socialLinks = /href="[^"]*" data-site-social/g;
if ([...notFound.matchAll(socialLinks)].length !== 2) throw new Error("Social links missing from 404.html.");
const soundScript = /src="[^"]*" data-site-sound/;
if (!soundScript.test(notFound)) throw new Error("Sound script missing from 404.html.");
updates.push({
  page: "404.html",
  content: notFound
    .replace(homeMarker, `<!-- SITE_HOME_LINK_START --><a href="${escape(base.href)}">Return to home</a><!-- SITE_HOME_LINK_END -->`)
    .replace(socialLinks, `href="${escape(new URL("socials.html", base).href)}" data-site-social`)
    .replace(soundScript, `src="${escape(new URL("sound-effects.js?v=2", base).href)}" data-site-sound`)
});
await Promise.all(updates.map(({ page, content }) => writeFile(new URL(page, import.meta.url), content)));
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${escape(url)}</loc></url>`).join("\n")}\n</urlset>\n`;
await writeFile(new URL("sitemap.xml", import.meta.url), sitemap);
await writeFile(new URL("robots.txt", import.meta.url), `User-agent: *\nAllow: /\nSitemap: ${new URL("sitemap.xml", base).href}\n`);
console.log(`Configured metadata and sitemap for ${base.href}`);
