// Сборка в один HTML-файл: node scripts/build.mjs
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = process.env.APP_ROOT || new URL('..', import.meta.url).pathname;
const r = await build({
  entryPoints: [root + 'src/main.tsx'], bundle: true, minify: true, write: false, format: 'iife',
  target: ['es2020', 'safari15'], jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' },
  nodePaths: process.env.NODE_DEPS ? [process.env.NODE_DEPS] : [], logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync(root + 'src/styles.css', 'utf8');
const page = (tgScript) => `<!DOCTYPE html>
<html lang="ru" data-skin="boutique">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Pet Life</title>
${tgScript ? '<script src="https://telegram.org/js/telegram-web-app.js"></script>\n' : ''}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lora:wght@500;600;700&family=Manrope:wght@400;500;600;700;800&family=Nunito:wght@600;700;800;900&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>
<script>${js}</script>
</body>
</html>`;
mkdirSync(root + 'dist/telegram', { recursive: true });
writeFileSync(root + 'dist/index.html', page(false));
writeFileSync(root + 'dist/telegram/index.html', page(true));
console.log('ok', (page(false).length / 1024).toFixed(0) + ' KB');
