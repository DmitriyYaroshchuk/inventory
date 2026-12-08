// Хук PostToolUse: после каждой правки файла агентом форматирует его Prettier'ом проекта.
// Если в проекте нет Prettier — ничего не делает. Ошибки форматирования не блокируют работу.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const FORMATTABLE = /\.(jsx?|tsx?|mjs|cjs|json|css|scss|md|html|ya?ml)$/i;

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8').replace(/^﻿/, '') || '{}');
} catch {
  process.exit(0);
}

const file = input.tool_input?.file_path;
if (!file || !FORMATTABLE.test(file) || !existsSync(file)) process.exit(0);

// Ищем ближайшую папку вверх, где установлен prettier.
let dir = dirname(file);
let prettierBin = null;
while (true) {
  const candidate = join(dir, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
  if (existsSync(candidate)) {
    prettierBin = candidate;
    break;
  }
  const parent = dirname(dir);
  if (parent === dir) break;
  dir = parent;
}

if (!prettierBin) process.exit(0);

try {
  execFileSync(process.execPath, [prettierBin, '--write', '--ignore-unknown', file], {
    cwd: dir,
    stdio: 'ignore',
    timeout: 30 * 1000,
  });
} catch {
  // Файл с синтаксической ошибкой и т.п. — ошибку покажут линтер и проверки.
}
