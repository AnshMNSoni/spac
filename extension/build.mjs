import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const isWatch = process.argv.includes('--watch');
const distDir = path.resolve('dist');
const publicDir = path.resolve('public');

function copyPublicAssets() {
  fs.mkdirSync(distDir, { recursive: true });
  fs.cpSync(publicDir, distDir, { recursive: true });
}

const commonOptions = {
  bundle: true,
  sourcemap: true,
  target: 'chrome120',
  logLevel: 'info',
};

async function run() {
  copyPublicAssets();

  const configs = [
    {
      ...commonOptions,
      entryPoints: ['src/background/index.ts'],
      outfile: 'dist/background.js',
      format: 'esm',
    },
    {
      ...commonOptions,
      entryPoints: ['src/content/index.ts'],
      outfile: 'dist/content.js',
      format: 'iife',
    },
    {
      ...commonOptions,
      entryPoints: ['src/popup/index.ts'],
      outfile: 'dist/popup.js',
      format: 'iife',
    },
  ];

  if (isWatch) {
    const contexts = await Promise.all(configs.map((cfg) => esbuild.context(cfg)));
    await Promise.all(contexts.map((ctx) => ctx.watch()));
    console.log('Watching extension files...');
  } else {
    await Promise.all(configs.map((cfg) => esbuild.build(cfg)));
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
