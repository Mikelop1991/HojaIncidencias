# v44 · Confirmaciones persistentes

Incidencia: datos introducidos en la hoja pasan de «En hoja» a confirmado al guardar, pero pueden reaparecer como «En hoja» al reabrir, con o sin viajes.

## Cambios
- El lote persiste la hoja mensual y `_Dias` mediante `SpreadsheetApp.flush()` antes de invalidar la caché y responder.
- Lecturas mensuales y precarga usan el mismo bloqueo que los guardados. Se cambia la clave de caché para no reutilizar snapshots antiguos.
- El arranque lee el mes sin caché y la vuelta a la aplicación solicita datos frescos sin sustituir cambios pendientes.
- El lote consolida nuevas confirmaciones repetidas de una misma clave; el guardado individual actualiza la última fila histórica de `_Dias`, igual que la lectura. No se eliminan registros existentes.
- La interfaz avisa a administración si el backend es anterior a 2026-12-16.

## Despliegue
1. Conservar copia del código actualmente desplegado y comprobar que la URL de la hoja de registro está en las propiedades del proyecto o preservada en la constante de configuración. No modificar la hoja ni las propiedades.
2. En la hoja privada de configuración, abrir Extensiones → Apps Script y sustituir únicamente Code.gs por el del repositorio. Guardar.
3. Gestionar implementaciones → editar la implementación web existente → Nueva versión → Implementar. Mantener la misma URL /exec y permisos.
4. Publicar los cambios de GitHub Pages; reabrir la app y comprobar v44 en el menú, sin borrar datos locales ni colas pendientes.
5. Con un registro de prueba y autorización, probar una incidencia manual con viajes y otra sin viajes; guardar desde la app, esperar a que termine el envío, cerrar y reabrir, actualizar y comprobar estado y valores. Revisar también Asesoría.

## Verificación y límites
`node tests/regression.cjs` incluye diez comprobaciones nuevas con Google simulado, incluidas escrituras diferidas hasta flush. No se han ejecutado pruebas contra la hoja real ni actualizado la implementación de Apps Script desde GitHub. Si ya faltan filas en _Dias, no inventar confirmaciones: revisar esas fichas y confirmarlas nuevamente. La edición manual simultánea de la hoja no participa en el bloqueo del servidor. No se cambia el criterio histórico de detección de modificaciones manuales (viajes); un control de versión por todos los campos requiere una revisión independiente.
