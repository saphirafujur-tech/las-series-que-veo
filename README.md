# Las series que veo

Videoteca personal con portada de cafetería, fichas, filtros, favoritos, valoración y próximas fechas.

## GitHub Pages
En Settings → Pages → Build and deployment, elige Deploy from a branch, rama genially y /(root). Guarda. Cuando termine la publicación, GitHub mostrará Visit site.

La dirección prevista es https://saphirafujur-tech.github.io/las-series-que-veo/ si mantienes ese nombre y la configuración normal de Pages.

En Pages los datos se guardan en localStorage de cada navegador. Exporta una copia JSON desde la app e impórtala en otro dispositivo. No subas datos privados al repositorio público.

## Conectar con Notion mediante Apps Script
1. Crea un proyecto de Apps Script. Copia Code.gs y el contenido de index.html a un archivo HTML llamado Index.
2. En Configuración del proyecto → Propiedades del script añade NOTION_TOKEN con el token de tu integración de Notion. Comparte con esa integración la base Series y concede lectura, inserción y actualización. Nunca pegues el token en GitHub ni en el HTML.
3. Ejecuta testSeriesConnection y autoriza los permisos de Google solicitados. El ID de fuente predeterminado es el de tu base Series. Puedes cambiarlo mediante SERIES_SOURCE_ID.
4. Implementar → Nueva implementación → Aplicación web. Ejecutar como tú y restringir el acceso a tu cuenta. Abre la URL /exec para guardar directamente en Notion.

GitHub Pages es una versión estática independiente. No ejecuta Apps Script ni accede a Notion. Para el guardado en Notion usa la aplicación web de Apps Script. Puedes enlazar su URL /exec desde Google Sites.
