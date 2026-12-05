import { defineConfig } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, basename } from 'node:path';

const root = import.meta.dirname;
const partial = (name) => readFileSync(resolve(root, 'partials', `${name}.html`), 'utf8');

// Fügt Kopf- und Fußbereich beim Build in jede Seite ein (die Ausgabe bleibt reines HTML).
const partials = {
  name: 'partials',
  transformIndexHtml: {
    order: 'pre',
    handler(html, ctx) {
      const page = basename(ctx.filename);
      const current = (s) => s.replaceAll(`href="./${page}"`, `href="./${page}" aria-current="page"`);
      return html
        .replace('<!--head-->', partial('head'))
        .replace('<!--header-->', current(partial('header')))
        .replace('<!--footer-->', current(partial('footer')));
    },
  },
};

export default defineConfig({
  base: './', // funktioniert auch in einem Unterordner, z. B. GitHub Pages
  plugins: [partials],
  build: {
    rollupOptions: {
      input: readdirSync(root).filter((f) => f.endsWith('.html')).map((f) => resolve(root, f)),
    },
  },
});
