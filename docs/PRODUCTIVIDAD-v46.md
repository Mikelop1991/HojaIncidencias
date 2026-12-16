# v46 · Productividad e informes

- Bandeja mensual con recuento separado de datos en hoja, pendientes y errores; revisión prioritaria sin cambiar la lógica de confirmación.
- Seguimiento de cierre por responsables y zonas, con fecha de lectura. Las zonas compartidas pueden solaparse en los subtotales por responsable. No acredita por sí solo que la nómina esté lista.
- Histórico individual por nombre y zona en Resumen.
- Comparativa de asesoría por concepto y código, con importes en euros y kilómetros separados; los códigos ausentes se indican aparte. No altera exportaciones ni cálculos originales.
- Ajustes de jerarquía visual, diseño responsive y paginación de PDF.
- No requiere actualizar Apps Script respecto al código v45 (2026-12-16.2). No cambia el mecanismo de escritura ni los datos históricos.

## Validación
Ejecutar `node tests/regression.cjs` y `node tests/browser.cjs`. Verificar con datos reales que el servidor v45 está instalado y las confirmaciones persisten. Revisar visualmente el PDF y los informes antes de utilizarlos para asesoría.
