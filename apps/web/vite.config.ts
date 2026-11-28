import fs from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The engine needs cross-origin isolation (for cancelling Python work), so every response in
// development and preview carries these headers.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'X-Content-Type-Options': 'nosniff',
};

/**
 * The headers every response carries on the hosted site: the first block of public/_headers.
 * `vite preview` serves them, so the security policy is tried on the built site before release.
 */
function hostedHeaders(): Record<string, string> {
  const text = fs.readFileSync(new URL('./public/_headers', import.meta.url), 'utf8');
  const block = text.split(/\n(?=\S)/).find((b) => b.startsWith('/*')) ?? '';
  const out: Record<string, string> = {};
  for (const line of block.split('\n').slice(1)) {
    const at = line.indexOf(':');
    if (at > 0) out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return out;
}

export default defineConfig({
  plugins: [react()],
  // The development server needs inline scripts and eval for hot reloading, so it gets no
  // Content Security Policy; the preview of the built site does.
  server: { headers: isolation, fs: { allow: ['../..'] } },
  preview: { headers: hostedHeaders() },
  worker: { format: 'es' },
  build: { target: 'es2022' },
});
