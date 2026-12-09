// Add the agent entry point and integrity inventory before WXT creates the release ZIP.
import { cp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

/** @param {string} outputDir @param {string} repositoryDir */
export async function prepareDistribution(outputDir, repositoryDir) {
  const manifest = JSON.parse(await readFile(join(outputDir, 'manifest.json'), 'utf8'));
  if (manifest.manifest_version !== 3 || !/^\d+\.\d+\.\d+(\.\d+)?$/.test(manifest.version))
    throw new Error('Expected a built MV3 extension with a numeric release version');
  await cp(join(repositoryDir, 'INSTALL.md'), join(outputDir, 'INSTALL.md'));
  await cp(join(repositoryDir, 'skills', 'vivapilot-install'), join(outputDir, 'skills', 'vivapilot-install'), {
    recursive: true,
  });
  /** @type {{path: string, size: number, sha256: string}[]} */
  const files = [];
  /** @param {string} relative */
  async function collect(relative) {
    for (const entry of await readdir(join(outputDir, relative), { withFileTypes: true })) {
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) throw new Error(`Release must not include a symbolic link: ${name}`);
      if (entry.isDirectory()) await collect(name);
      else if (entry.isFile() && name !== 'vivapilot-package.json' && !name.endsWith('.map')) {
        if (/^\.env(?:\.|$)|\.(?:pem|key)$/i.test(entry.name))
          throw new Error(`Release must not include a credentials file: ${name}`);
        const bytes = await readFile(join(outputDir, name));
        files.push({ path: name, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
      }
    }
  }
  await collect('');
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  await writeFile(
    join(outputDir, 'vivapilot-package.json'),
    `${JSON.stringify({ schemaVersion: 1, product: 'VivaPilot', version: manifest.version, files }, null, 2)}\n`,
  );
}
