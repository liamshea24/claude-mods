import { build } from 'esbuild';
await build({
  entryPoints: ['src/entry.jsx'], bundle: true, minify: true, format: 'iife', target: 'es2020',
  outfile: process.argv[2] + '/rb.js', loader: { '.jsx': 'jsx', '.css': 'css' }, jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', logLevel: 'info',
});
