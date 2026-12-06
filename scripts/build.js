import { cpSync, rmSync } from 'node:fs';

const source = new URL('../site/', import.meta.url);
const output = new URL('../dist', import.meta.url);
rmSync(output, { recursive: true, force: true });
cpSync(source, output, { recursive: true });
