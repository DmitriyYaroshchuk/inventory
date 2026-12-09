import 'dotenv/config';

const toNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return value !== undefined && Number.isFinite(parsed) ? parsed : fallback;
};

const DEV_JWT_SECRET = 'dev-secret-change-me';
const MIN_JWT_SECRET_LENGTH = 32;

// В production без надёжного секрета не стартуем: иначе токены можно подделать известным ключом.
// В сообщениях не выводим ни значение секрета, ни его длину
const resolveJwtSecret = (): string => {
  // Значение используем как есть, а пробелы по краям не считаем при проверке
  const secret = process.env.JWT_SECRET ?? '';
  const meaningful = secret.trim();
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    if (!meaningful) {
      console.error(
        'Ошибка конфигурации: в production нужно задать JWT_SECRET. Сервер не запущен.',
      );
      process.exit(1);
    }
    if (meaningful.length < MIN_JWT_SECRET_LENGTH) {
      console.error(
        `Ошибка конфигурации: в production JWT_SECRET должен быть не короче ${MIN_JWT_SECRET_LENGTH} символов. Сервер не запущен.`,
      );
      process.exit(1);
    }
    return secret;
  }

  if (!meaningful) {
    console.warn(
      'Внимание: JWT_SECRET не задан, используется запасной секрет для разработки. В production так нельзя.',
    );
    return DEV_JWT_SECRET;
  }
  if (meaningful.length < MIN_JWT_SECRET_LENGTH) {
    console.warn(
      `Внимание: JWT_SECRET короче ${MIN_JWT_SECRET_LENGTH} символов. Локально это допустимо, в production сервер не запустится.`,
    );
  }
  return secret;
};

// Общий секрет с сервером Next.js: с ним backend доверяет заголовку X-Client-IP (реальный IP
// пользователя за Vercel). Необязательный: пустое значение = заголовку никогда не доверяем.
// Значение нигде не выводим
const resolveInternalApiKey = (): string => (process.env.INTERNAL_API_KEY ?? '').trim();

export const config = {
  port: toNumber(process.env.PORT, 4000),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: '7d' as const,
  internalApiKey: resolveInternalApiKey(),
  db: {
    host: process.env.DB_HOST ?? 'localhost',
    port: toNumber(process.env.DB_PORT, 3306),
    user: process.env.DB_USER ?? 'inventory',
    password: process.env.DB_PASSWORD ?? 'inventory',
    database: process.env.DB_NAME ?? 'inventory',
    // CA-сертификат облачной MySQL; если не задан — подключение без SSL (локальный Docker).
    // В переменной окружения переносы строк могут прийти как "\n" — превращаем их обратно
    sslCa: process.env.DB_SSL_CA?.replace(/\\n/g, '\n'),
  },
};
