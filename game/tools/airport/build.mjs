import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.resolve(import.meta.dirname, '../..'), nm = path.resolve(root, '../../../rahhal/game/node_modules'), { rolldown } = await import(pathToFileURL(nm + '/rolldown/dist/index.mjs'));
const b = await rolldown({ input: path.join(root, 'src/story/index.js'), external: [/^three/, /^@/, /^n8ao/], transform: { define: { 'import.meta.env': '{}' } } }); const o = await b.generate({}); console.log('bundled', o.output[0].code.length); await b.close();
