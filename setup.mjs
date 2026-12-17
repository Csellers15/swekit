import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, lstatSync, unlinkSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const names = ['general', 'development', 'review', 'experiments'];
const body = names.map(name => readFileSync(new URL('./rules/' + name + '.md', import.meta.url), 'utf8')
  .replaceAll('\r\n', '\n').trim()).join('\n\n') + '\n';
function render(content) {
  const digest = createHash('sha256').update(content).digest('hex');
  return '<!-- codex-config sha256=' + digest + ' -->\n' + content;
}

function main(args) {
  if (!args.length) return process.stdout.write(render(body));
  if (args.length !== 1 || !['--install', '--remove'].includes(args[0])) {
    throw Error('Usage: node setup.mjs [--install|--remove]');
  }
  const home = process.env.CODEX_HOME || join(homedir(), '.codex');
  const file = join(home, 'AGENTS.md');
  const stat = path => lstatSync(path, { throwIfNoEntry: false });
  const current = stat(file);
  if (current) {
    if (!current.isFile()) throw Error('Refusing to change a link or directory.');
    const old = readFileSync(file, 'utf8');
    if (old !== render(old.slice(old.indexOf('\n') + 1))) {
      throw Error('Existing instructions are unmanaged or edited. Preserving ' + file);
    }
  }
  if (args[0] === '--remove') {
    if (current) unlinkSync(file);
    return;
  }
  if (stat(join(home, 'AGENTS.override.md'))) console.warn('AGENTS.override.md may take precedence.');
  mkdirSync(home, { recursive: true });
  const dest = current ? file + '.' + process.pid + '.tmp' : file;
  writeFileSync(dest, render(body), { flag: 'wx', mode: 0o600 });
  if (current) renameSync(dest, file);
  console.log('Installed ' + file);
}

main(process.argv.slice(2));
