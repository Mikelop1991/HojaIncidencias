# Escuela 26/27 · Interfaz v43

La referencia de partida es la v42 de Pages, commit `d77bbbc`. Esta revisión mantiene la API de Apps Script, el formato de la hoja, el cálculo de asesoría, la cola y la sesión. No requiere migraciones ni servicios nuevos.

## Uso

- En escritorio, el menú lateral reúne las secciones permitidas y los meses. En móvil se mantienen las pestañas inferiores.
- El panel rojo muestra el grupo y el mes activos. Los totales pertenecen a todo el grupo. «Revisar siguiente» abre la primera ficha pendiente, en hoja o con error que coincida con la búsqueda y el filtro. No confirma datos.
- En la ficha, «Añadir habituales» conserva los días ya marcados y añade los laborables habituales por horario o kilometraje, excluyendo festivos. «Deshacer» revierte ese lote hasta el siguiente toque manual del calendario. La selección solo se envía al guardar. Revisar las fechas antes de confirmar.
- En Resumen, las zonas con más fichas sin confirmar aparecen primero. Los enlaces a zona respetan los grupos y meses disponibles. En Evolución mensual se puede cambiar de indicador y abrir el informe de un mes. Las cifras se toman del resumen existente.
- En Asesoría, los tres accesos llevan a los avisos, la tabla y la exportación. Saltar a exportación no copia ni envía datos. La exportación sigue incluyendo todas las filas que correspondan, aunque se hayan filtrado en pantalla.

## Continuidad

Publicar juntos `index.html`, `escuela-v43.css`, `js/escuela-v43.js` y `sw.js`. Mantener los módulos de revisión v42, infraestructura v40 y núcleo v38. Se usan el escudo y las fotografías existentes. Sin foto disponible se muestran iniciales.

Ejecutar `node tests/regression.cjs` y `node tests/browser.cjs` con los navegadores indicados en el flujo de GitHub Actions. Incluyen comprobaciones de selección y deshacer, guardado, filtros, acceso desde el gráfico, navegación entre zonas, copia D8 y mes cerrado con datos simulados.

Para verificar la instalación hay que terminar las ediciones pendientes, reabrir la app con conexión y comprobar v43 en el menú. Si se necesita volver a la versión anterior, revertir el cambio completo sin borrar el almacenamiento de los usuarios.

No se han comprobado credenciales, escrituras reales ni permisos de Google. Se mantienen los riesgos de privacidad y concurrencia documentados en [la revisión anterior](REVISION-v42.md).
