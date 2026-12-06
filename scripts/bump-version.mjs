import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const lastSubject = execSync('git log -1 --pretty=%s', { encoding: 'utf8' });
const appJsonPath = 'app.json';
const packageJsonPath = 'package.json';

const appJson = JSON.parse(readFileSync(appJsonPath, 'utf8'));
const [major, minor, patch] = appJson.expo.version.split('.').map(Number);

let next;
if (/\[major\]/i.test(lastSubject)) next = `${major + 1}.0.0`;
else if (/\[minor\]/i.test(lastSubject)) next = `${major}.${minor + 1}.0`;
else {
  console.log('');
  process.exit(0);
}

const tagExists = execSync(`git tag -l v${next}`, { encoding: 'utf8' }).trim() !== '';
if (tagExists) throw new Error(`A tag v${next} já existe.`);

appJson.expo.version = next;
writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);

const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
packageJson.version = next;
writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`);

console.log(next);
