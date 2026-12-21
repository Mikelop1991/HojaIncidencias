# Gestión de meses · v50
Desde Ajustes, con el perfil administración, pulsa **Crear siguiente mes**. Se consulta al servidor qué hoja falta, se muestra el mes, año y origen, y se pide confirmación. Se crea una copia de la plantilla del mes anterior y se limpian entradas E–O; se conservan nombres, grupos, formato y fórmulas ajenas a las entradas. Si hay fórmulas en las entradas de un monitor, la operación se detiene para revisar la plantilla. No se toca el histórico ni se copian confirmaciones de _Dias. Los datos propios de Responsables se crean al guardar, como hasta ahora. El calendario usa el año y los festivos configurados. La lista de asesoría sigue el mecanismo existente de actualización de lista.
 
El servidor rechaza perfiles no administradores, solicitudes desactualizadas o saltos de meses y confirma solo el mes solicitado, incluso ante doble envío. Si ya existe, no se modifica. Si falla durante la copia, intenta eliminar exclusivamente esa copia. Si se pierde la conexión, comprueba las pestañas antes de volver a pulsar. La operación no cierra el mes precedente.

## Instalación
En la hoja privada de Apps Script, sustituye Código.gs y (si usas la interfaz del script) Index.html por los archivos del repositorio. Mantén las propiedades del proyecto y la URL del registro. Guarda y edita la implementación web existente seleccionando Nueva versión; conserva la URL /exec.
La versión del backend requerida es 2026-12-21.1. En GitHub Pages figura v50. No ejecutes configurarInicial para esta actualización.
 
## Prueba antes de usar
En una copia independiente del registro y configuración, verifica que el nuevo mes aparece en la hoja y en Monitores, Resumen y Asesoría; que el anterior queda intacto; que las entradas y confirmaciones están vacías, y que un responsable sin permiso no puede crear meses. Revisa las fórmulas de la plantilla real y el calendario. Las pruebas automáticas usan datos ficticios.
