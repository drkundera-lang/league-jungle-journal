// Lo único que hay que tocar para usar la app con otro jugador.
export const VERSION = '4.0';
export const API = 'https://league-jungle-api.drkundera.workers.dev';
export const PLAYER = { name: 'Nai Palm', tag: '1000', server: 'LAN' };
export const PAGE_SIZE = 20;          // máximo por solicitud que acepta el Worker
export const SESSION_GAP_HOURS = 3;   // sin jugar este tiempo = empieza otra sesión
export const REMAKE_MINUTES = 5;      // partidas más cortas no cuentan en las estadísticas
export const ERROR_TYPES = ['Pathing / clear', 'Gank forzado', 'Tracking del jungla rival',
  'Objetivos / prioridad', 'Visión / información', 'Macro / tempo', 'Mecánicas', 'Gestión emocional', 'Otro'];
