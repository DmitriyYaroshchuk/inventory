// Хук Stop / SubagentStop: перед тем как агент закончит ответ, запускает проверки
// из .claude/checks.json для тех папок, где есть изменения: незакоммиченные
// или закоммиченные в текущей ветке относительно базовой ("base" в checks.json).
// Если что-то упало — возвращает код 2, и агент получает ошибки и продолжает работу.

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const readInput = () => {
  try {
    return JSON.parse(readFileSync(0, 'utf8').replace(/^﻿/, '') || '{}');
  } catch {
    return {};
  }
};

const run = (cmd, cwd) =>
  execSync(cmd, {
    cwd,
    encoding: 'utf8',
    stdio: 'pipe',
    timeout: 10 * 60 * 1000,
    env: { ...process.env, CI: 'true' },
  });

const tail = (text, lines = 40) => text.trim().split('\n').slice(-lines).join('\n');

const input = readInput();

// Агента уже один раз вернули из-за проверок — не зацикливаемся.
if (input.stop_hook_active) process.exit(0);

const findRoot = () => {
  for (const dir of [input.cwd, process.cwd()].filter(Boolean)) {
    try {
      return run('git rev-parse --show-toplevel', dir).trim();
    } catch {
      // папки нет или это не git-репозиторий — пробуем следующую
    }
  }
  return null;
};

const root = findRoot();
if (!root) process.exit(0);

const configPath = join(root, '.claude', 'checks.json');
if (!existsSync(configPath)) process.exit(0);

const { base = 'main', projects = [] } = JSON.parse(readFileSync(configPath, 'utf8'));

// trimEnd, а не trim: строка git status начинается с пробела (" M file"), он важен для slice(3).
const lines = (text) => text.split('\n').map((line) => line.trimEnd()).filter(Boolean);

// 1. Незакоммиченные и новые файлы.
const uncommitted = lines(run('git status --porcelain', root)).map((line) =>
  line.slice(3).replace(/"/g, '').split(' -> ').pop(),
);

// 2. Файлы из коммитов ветки, которых нет в базовой ветке (агент мог уже всё закоммитить).
const committed = () => {
  for (const ref of [base, `origin/${base}`]) {
    try {
      run(`git rev-parse --verify --quiet ${ref}`, root);
      return lines(run(`git diff --name-only ${ref}...HEAD`, root));
    } catch {
      // такой ветки нет — пробуем следующую
    }
  }
  return []; // базовой ветки нет — смотрим только незакоммиченное
};

const changed = [...new Set([...uncommitted, ...committed()])];

if (changed.length === 0) process.exit(0); // ничего не менялось — проверять нечего
const failures = [];

for (const { dir = '.', commands = [] } of projects) {
  const prefix = dir === '.' ? '' : `${dir.replace(/\/$/, '')}/`;
  const touched = changed.some((file) => file.startsWith(prefix));
  if (!touched) continue;

  const cwd = join(root, dir);
  if (!existsSync(join(cwd, 'node_modules'))) {
    failures.push(`[${dir}] нет node_modules — выполните "npm ci" в этой папке`);
    continue;
  }

  for (const cmd of commands) {
    try {
      run(cmd, cwd);
    } catch (error) {
      const output = `${error.stdout ?? ''}\n${error.stderr ?? ''}`;
      failures.push(`[${dir}] ${cmd}\n${tail(output)}`);
    }
  }
}

if (failures.length > 0) {
  process.stderr.write(
    `Автоматические проверки не прошли. Исправь ошибки и запусти проверки снова:\n\n${failures.join('\n\n')}\n`,
  );
  process.exit(2);
}
