import { allowDevLogs } from '@/lib/security';

type LogArgs = unknown[];

function noop(): void {
  /* sin salida en producción */
}

function bind(level: 'log' | 'info' | 'warn' | 'error'): (...args: LogArgs) => void {
  if (!allowDevLogs()) return noop;
  const fn = console[level].bind(console);
  return (...args: LogArgs) => {
    fn('[MoliRie]', ...args);
  };
}

/** Logger central: no escribe en producción ni si ENABLE_DEV_LOGS=false. */
export const logger = {
  log: bind('log'),
  info: bind('info'),
  warn: bind('warn'),
  error: bind('error'),
};
