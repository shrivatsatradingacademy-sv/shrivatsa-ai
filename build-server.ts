import * as esbuild from 'esbuild';

async function build() {
  await esbuild.build({
    entryPoints: ['server.ts'],
    bundle: true,
    platform: 'node',
    outfile: 'dist/server.cjs',
    format: 'cjs',
    external: ['vite', 'express', 'yahoo-finance2', 'axios'], // Keep these external if they shouldn't be bundled
  });
  console.log('Server build complete');
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
