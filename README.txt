LEAGUE JUNGLE JOURNAL V2

Incluye:
- PWA responsive y modo offline para los archivos estáticos.
- Consulta de perfil de Riot mediante Cloudflare Worker.
- Importación de partidas SoloQ (queue 420) mediante Match-V5.
- Evolución KDA / CS por minuto.
- Comparador de dos partidas.
- Historial, diario de aprendizaje y respaldos JSON.

IMPORTANTE: La app conserva la clave localStorage ljj_v1 de V1. No borra ni migra destructivamente los registros. Las partidas importadas se agregan a la misma colección y se identifican por riotMatchId para evitar duplicados.

DESPLIEGUE FRONTEND:
1. Haz una copia de seguridad desde V1 usando Exportar JSON.
2. En GitHub abre drkundera-lang/league-jungle-journal.
3. Sube y reemplaza los archivos de la carpeta V2 en la raíz del repositorio: index.html, app.js, styles.css, sw.js, manifest.webmanifest e icon.svg.
4. No elimines el repositorio ni cambies GitHub Pages.

ACTUALIZACIÓN DEL WORKER:
1. Abre Cloudflare Dashboard > Workers & Pages > league-jungle-api > Edit code.
2. Antes de cambiarlo, confirma que el secreto RIOT_API_KEY sigue guardado en Settings > Variables and Secrets. No lo copies al código.
3. Reemplaza el código del Worker por worker.js de este paquete y despliega.
4. Prueba /api/profile y /api/matches?start=0&count=5.

La key de Riot permanece como secreto de Cloudflare. La aplicación web nunca recibe la key.

NOTAS:
- Worker configurado para Nai Palm#1000, plataforma LA1 y región Americas.
- Match import limitado a lotes de hasta 20 por solicitud para respetar límites de Riot.
- Los datos locales siguen siendo por navegador/dispositivo. La sincronización Mac-celular mediante nube no está incluida en esta V2; se conserva el respaldo JSON para mover datos sin coste.
- Revisa que la política de uso y límites de tu API key personal de Riot permita el uso previsto.
