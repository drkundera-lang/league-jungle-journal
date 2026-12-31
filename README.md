# Shadowstrike, diario de jungla (V4)

App web para analizar partidas clasificatorias de League of Legends y llevar un diario de errores y aprendizajes. No usa librerías ni necesita compilarse.

## Publicar esta versión

1. Desde la V3, abre Data Vault y elige **Exportar JSON**. Es tu respaldo por si algo falla.
2. En el repositorio, elige **Add file > Upload files** y arrastra todo el contenido de esta carpeta, incluidas las carpetas `js` y `fonts`.
3. Borra `README.txt`, que describía la V2.
4. Espera a que GitHub Pages publique y recarga la app dos o tres veces: al principio todavía puede mostrar la V3 guardada.

No hay que cambiar el Worker ni la clave de Riot. Las partidas y notas guardadas se conservan (misma clave, `ljj_v1`), y antes del primer cambio la app deja una copia intacta en `ljj_v1_antes_de_v4`.

## Verla con datos de ejemplo

Agrega `?demo` a la dirección. Nada de lo que hagas ahí se guarda.

## Archivos

| Archivo | Qué contiene |
|---|---|
| `js/config.js` | Jugador, dirección del Worker, tipos de error y umbrales |
| `js/store.js` | Guardado, importación, exportación y combinación de notas |
| `js/api.js` | Consultas al Worker |
| `js/stats.js` | Cálculos: sesiones, hábitos, metas |
| `js/charts.js` | Gráficas |
| `app.js` | Pantallas y acciones |
| `sw.js` | Uso sin conexión. Si agregas archivos, inclúyelos en `FILES` |

## Pendiente

- Subir `worker.js` al repositorio, sin la clave, para no depender solo de Cloudflare.
- Revisar que el Worker limite las consultas. La app lo llama sin autenticación.

## Para probarla en tu computadora

Los módulos no cargan con doble clic en `index.html`. Desde esta carpeta ejecuta `python3 -m http.server` y abre `http://localhost:8000/?demo`.

Tipografía: Archivo, licencia SIL OFL (`fonts/LICENSE-archivo.txt`). Este proyecto no está avalado por Riot Games.
