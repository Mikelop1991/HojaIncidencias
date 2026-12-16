# v45 · Diagnóstico y verificación real

La corrección v44 de caché no resolvió el fallo comunicado en producción. No se ha tenido acceso a la hoja real ni a la implementación privada de Apps Script para certificar la causa concreta.

## Qué se corrige
- El servidor solo devuelve `confirmado:true` tras escribir, hacer flush y volver a leer la fila mensual y su registro en _Dias, incluidos días, importes, fecha y responsable. Guardado individual y lote utilizan el mismo código.
- Las listas de días nuevas utilizan texto no ambiguo (coma final, o SIN VIAJES). Los lectores aceptan tanto el formato histórico válido como el nuevo; un dato corrupto no se convierte silenciosamente en días válidos.
- Normalización consistente de mes, grupo y clave. Se conservan las filas históricas y no se confirma nada por inferencia.
- Si un servidor anterior devuelve OK sin acreditar persistencia, la interfaz realiza una lectura fresca independiente. Si no coincide, archiva el envío con el motivo; no lo repite automáticamente ni muestra un éxito falso.
- Menú Ajustes: muestra la versión efectiva del servidor, y a administración le permite diagnosticar el grupo/mes. El diagnóstico diferencia registro ausente, formato de días inválido y discrepancia de viajes. No contiene códigos de acceso.
- Un script vinculado ejecutado como web app no debe depender de getActiveSpreadsheet para identificar el archivo privado. El diagnóstico indica si se está usando la misma hoja para configuración y datos. Existe una función opcional `fijarConfiguracionPrivada` para fijar el ID desde el editor de la hoja privada, con validación y protección contra pérdida de visibilidad de confirmaciones históricas. No se llama automáticamente.

## Despliegue
1. Conservar copia del Code.gs actualmente desplegado y su configuración. Actualizar solo Code.gs con el de la rama validada, en el proyecto correcto, preservando la URL del registro.
2. Gestionar implementaciones → editar la implementación existente → Nueva versión → Implementar; conservar la URL /exec y permisos.
3. En la web, menú Ajustes: comprobar v45 y servidor 2026-12-16.2. Si el servidor muestra otra versión, verificar que se actualizó la implementación exacta utilizada en config.js.
4. Seleccionar el mes y grupo afectados, pulsar Diagnosticar confirmaciones del grupo. Si aparece configuración compartida y la arquitectura prevista usa dos archivos, comprobar dónde están realmente _Accesos, _Monitores, _Dias y _Registro. NO ejecutar fijarConfiguracionPrivada si no se ha verificado el contenido y respaldado ambos archivos. No trasladar ni eliminar históricos automáticamente.
5. Con un registro real autorizado que ya necesite revisión, guardar una ficha con viajes y una sin ellos; confirmar que permanece en estado guardado después de actualizar y reabrir. Si hay un error, consultar Revisar envíos pendientes y rechazados y contrastar el motivo con el diagnóstico. No borrar datos locales.
6. Si faltaban confirmaciones antiguas, revisarlas individualmente. No regenerarlas masivamente ni alterar los importes de nóminas.

## Límites
- El fallo exacto de producción requiere el diagnóstico real. Las pruebas utilizan datos sintéticos, incluyendo escrituras ausentes y alteradas. No se cambia la semántica histórica de revalidación por ediciones manuales de otros campos; el guardado sí verifica todos los importes escritos.
- El bloqueo no evita ediciones simultáneas directamente en Sheets. No hay migración destructiva ni cambio de permisos. 
