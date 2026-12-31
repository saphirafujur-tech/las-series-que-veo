# Las series que veo

Videoteca personal con portada de cafetería.

## GitHub Pages
En Settings → Pages → Build and deployment, elige Deploy from a branch, rama genially y /(root). Guarda. La dirección prevista es https://saphirafujur-tech.github.io/las-series-que-veo/.

En GitHub Pages los datos son locales a cada navegador. Exporta una copia JSON para conservarlos y llevarlos a otro dispositivo. Para sincronizar con Notion usa la aplicación web de Apps Script.

## Conectar con Notion
1. Crea un proyecto de Apps Script. Copia Code.gs y el contenido de index.html a un archivo HTML llamado Index.
2. En Notion crea una conexión interna Las Series Que Veo, con permisos de lectura, inserción y actualización. Dale acceso a la base Media.
3. En Configuración del proyecto → Propiedades del script añade NOTION_TOKEN con el token de esa conexión. No lo compartas ni lo publiques en GitHub. SERIES_SOURCE_ID es opcional, el código ya incluye la fuente de Media.
4. Ejecuta testSeriesConnection y autoriza los permisos de Google solicitados. El registro mostrará cuántas series se encontraron.
5. Implementar → Nueva implementación → Aplicación web. Ejecutar como tú y restringir el acceso a tu cuenta. Abre la URL /exec para guardar en Notion.

La app conectada filtra Tipo = Serie y crea fichas con ese tipo. Usa Nombre, Estado, Lanzamiento, Trama, Personajes, Tecnica e Impacto. Los demás tipos quedan intactos. Las carátulas existentes se muestran cuando Notion proporciona una URL de imagen válida. La nota calculada por Notion se muestra cuando es numérica.

No publiques tokens ni datos privados en el repositorio. La versión de Apps Script no escribe en Google Sheets.
