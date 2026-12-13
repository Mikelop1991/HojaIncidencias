# Revisión v42 · Escuela 26/27

Base de revisión `adb1944` (v41). Aplicación web instalable de GitHub Pages. Se mantienen los roles, los meses, las columnas de la hoja, la API, los cálculos, las claves de almacenamiento y el mecanismo de reintento. Sin servicios ni dependencias de ejecución nuevos. El HTML de Apps Script es otra interfaz y no recibe estos cambios.

## Hallazgos y decisiones

| Prioridad | Evidencia y consecuencia | Cambio | Esfuerzo / riesgo |
| --- | --- | --- | --- |
| Alta | En `index.html`, los eventos de pestaña, mes, responsable y recarga reconstruían Mis datos aunque la edición estuviera activa. | Confirmar antes de descartar. La comprobación de conexión conserva la edición. | Bajo / bajo |
| Alta | `ligarDeslizar` esperaba 180 ms y la confirmación leía el grupo activo al terminar. La regla individual también admitía fichas con datos en hoja o error. | Comprobar la vista y la pertenencia al grupo. Reservar ✓ y lote a pendientes sin viajes habituales ni incidencias. Para los demás se conserva el guardado desde la ficha. | Medio / medio |
| Alta | El enlace directo mantenía el código en la URL y recargar al salir podía volver a entrar. La ficha y el menú quedaban fuera del contenedor ocultado al fallar la validación. | Retirar el parámetro al iniciar, ocultar el código escrito, evitar el envío de referencia y cerrar los paneles al fallar la validación. | Bajo / medio |
| Media | En 390 × 844, el primer nombre quedaba bajo la navegación en la prueba de administración. | Integrar recuentos y filtros, plegar el cierre y mejorar la lectura de nombres. Los totales son del grupo y el contador de resultados refleja la búsqueda. | Medio / bajo |
| Media | La lista podía quedar desactualizada si la confirmación llegaba durante otra ficha. El aviso de espera seguía visible con la cola vacía. | Repintar al cerrar, devolver el foco y retirar el aviso cuando termina el envío. | Bajo / bajo |
| Media | La búsqueda literal no encontraba palabras en otro orden ni variantes sin acentos. | Extraer filtros y búsqueda en `js/revision-v42.js` y añadir pruebas de límites. | Bajo / bajo |

## Riesgos pendientes

- **Alta, privacidad.** El repositorio es público e incluye fotografías e índices. Revisar la autorización de publicación. Si se requiere restringirlos, migrar a un origen privado con control de acceso. Esfuerzo alto. No se han movido ni borrado archivos.
- **Alta, dispositivo compartido.** La sesión y la caché se conservan en almacenamiento local para permitir el trabajo sin conexión. El servidor de alojamiento puede recibir el enlace inicial con código. Evitar enlaces con código y cerrar sesión en dispositivos compartidos. Habría que coordinar con Apps Script cualquier migración a sesiones caducables y preservar las colas pendientes. Esfuerzo alto.
- **Media, concurrencia.** El bloqueo de Apps Script serializa escrituras del servicio, pero no resuelve por sí solo cambios simultáneos de dos dispositivos o ediciones manuales. Probar control de versión por fila en una copia antes de cambiar el protocolo. Esfuerzo alto.
- **Media, mantenimiento.** `index.html` aún reúne presentación y lógica de varios módulos. Separar progresivamente la ficha y los informes con pruebas de equivalencia. Esfuerzo medio.

## Verificación y entrega

1. Ejecutar `node tests/regression.cjs`. Incluye cálculos del backend con hojas simuladas, colas, importes, filtros y recursos para uso sin conexión.
2. Ejecutar `node tests/browser.cjs` con Playwright, Chromium y WebKit según el flujo de regresión. Se bloquean destinos externos. Revisar el acceso, el cierre, la búsqueda, los perfiles, el calendario, el aviso de descarte, el resumen, asesoría y los temas.
3. Antes de publicar, comprobar que no haya ediciones o envíos pendientes en el dispositivo de prueba. Integrar juntos HTML, CSS, JS y `sw.js`. No requiere actualizar Apps Script. Al abrir la nueva versión, comprobar v42 en el menú.
4. Si se necesita volver atrás, revertir el cambio completo en Git y verificar la actualización del trabajador de servicio. No borrar el almacenamiento de los usuarios ni las colas.

Las pruebas sintéticas no certifican el despliegue actual de Apps Script, los permisos reales de Drive, la instalación en iOS ni la sincronización con la hoja de producción.
