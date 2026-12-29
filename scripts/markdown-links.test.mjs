import { existsSync } from 'node:fs';
import { glob, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';

// Links between our documents: the file must be there, and the heading too. Links to other websites are not checked.

const root = resolve(import.meta.dirname, '..');
/** An address of a file on GitHub, as in docs/credits.md, is the same as a link to it. */
const GITHUB = 'https://github.com/hugobouy/voyage-eye/blob/main/';

const withoutCode = (text) =>
  text.replace(/^ *```[\s\S]*?^ *```/gm, '').replace(/`[^`\n]*`/g, (code) => code.replace(/[[\]()<>]/g, ''));

/** As GitHub makes them: "Italy, open points" is "italy-open-points". The second heading with the same words gets "-1". */
function anchorsOf(text) {
  const seen = new Map();
  return [...text.replace(/^ *```[\s\S]*?^ *```/gm, '').matchAll(/^#{1,6} +(.+?) *$/gm)].map(([, heading]) => {
    const words = heading.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').toLowerCase();
    const anchor = words.replace(/[^\p{L}\p{N}\p{M}_ -]/gu, '').replaceAll(' ', '-');
    const count = seen.get(anchor) ?? 0;
    seen.set(anchor, count + 1);
    return count > 0 ? `${anchor}-${count}` : anchor;
  });
}

const linksOf = (text) =>
  [...withoutCode(text).matchAll(/\]\(([^)\s]+)[^)]*\)|\b(?:href|src|srcset)="([^"\s]+)"/g)].map(
    ([, markdown, html]) => markdown ?? html,
  );

async function problemOf(file, link) {
  const isOurs = link.startsWith(GITHUB);
  if (!isOurs && /^[a-z]+:/i.test(link)) return undefined;
  const [path, anchor] = (isOurs ? link.slice(GITHUB.length) : link).split('#');
  const target = path ? resolve(isOurs ? root : dirname(file), decodeURI(path)) : file;
  if (!existsSync(target)) return 'no such file';
  if (!anchor || !target.endsWith('.md')) return undefined;
  return anchorsOf(await readFile(target, 'utf8')).includes(anchor) ? undefined : 'no such heading';
}

test('the links between documents lead somewhere', async () => {
  const documents = ['*.md', '{docs,experiments,.github}/**/*.md'];
  const problems = [];
  let count = 0;
  for await (const name of glob(documents, { cwd: root })) {
    const file = join(root, name);
    for (const link of linksOf(await readFile(file, 'utf8'))) {
      count += 1;
      const problem = await problemOf(file, link);
      if (problem) problems.push(`${relative(root, file)}: ${link}, ${problem}`);
    }
  }
  expect(problems).toEqual([]);
  // Otherwise a mistake above would find no link, and no problem.
  expect(count).toBeGreaterThan(50);
});
