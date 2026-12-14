# Power Rent a Car — Contabilidad 6.0

## 1. Actualizar la instalación V5 existente (no crear otro libro)

1. Haz una copia de seguridad del libro de Google Sheets y del código Apps Script. Conserva las propiedades `SHEETS_ID`, `ADMIN_EMAIL` y `AUTH_PEPPER`, así como la URL `/exec` actual. No las publiques. No es necesario regenerar contraseñas.
2. En `Contabilidad_Power`, reemplaza `Code.gs`, `Ledger.gs` y `Operations.gs` con los archivos de `PUBLICAR_EN_GITHUB/apps-script/`. Si partes de una versión anterior a V5, copia los seis archivos, incluido `appsscript.json`, como se indica en la documentación V5. En V5, `Auth.gs`, `Reports.gs` y el manifiesto no cambian.
3. Guarda los cambios. Ejecuta `setup` (no `doPost`). V6 no altera las columnas de las tablas existentes ni crea un libro diferente. Si ya estaba instalada V5, `setup` valida las hojas y el administrador existente. No cambies `SHEETS_ID` ni `AUTH_PEPPER`.
4. En Apps Script: Implementar → Administrar implementaciones → Editar (lápiz) → Nueva versión → Implementar. Conserva la implementación existente, ejecución como propietario y acceso Cualquier persona. La autenticación del sistema y la asignación por sucursal siguen siendo obligatorias.
5. Guarda aparte tu `site/config.js` actual. Copia **el contenido** de `PUBLICAR_EN_GITHUB` a la raíz del repositorio `ContableCar`, no la carpeta contenedora. Restaura la URL `/exec` en `site/config.js`. El archivo incluido está vacío deliberadamente. Borra `site/demo.js` del repositorio si aún existe. No subas `DATOS_PRIVADOS_NO_SUBIR` ni el contenido de `historico_privado`.
6. Commit a `main`, push y revisa Actions → Publicar contabilidad. En Settings → Pages el origen debe seguir siendo GitHub Actions. Abre tu página habitual y recarga con Ctrl+Shift+R (Windows) o Cmd+Shift+R (macOS). El login ya no tiene accesos de demostración.
7. Prueba primero con un libro separado si vas a registrar movimientos de prueba. Verifica los permisos de un operador y un usuario de consulta antes de usar datos de producción. No compartas el libro maestro con empleados de sucursales.

## 2. Libro diario: cuatro sucursales y general

El módulo **Libro diario** calcula las cifras al consultarlas desde los eventos contables. Elige el período (hasta 366 días), pulsa Hoy para un solo día y usa el selector superior para Ambato, Riobamba, Latacunga, Quito o Consolidado general. Un usuario de sucursal solo recibe su información. Se muestran fechas sin actividad con cero. El detalle permite elegir un día y exportar sus operaciones.

- Resultado operativo = ingresos clasificados − gastos fijos − gastos variables; reconoce los ajustes sin dinero según el motor contable existente.
- Flujo neto = entradas monetarias de Bancos y Efectivo − salidas monetarias. Un traspaso entre sucursales afecta el flujo de cada una pero se cancela en el general.
- Garantías y anticipos recibidos son obligaciones, no utilidad. Las aplicaciones a rentas/cargos modifican el resultado según la categoría, sin duplicar entradas monetarias. Las devoluciones reducen caja/bancos y obligación. Los saldos iniciales no son ingresos.
- Los movimientos por clasificar se contabilizan en el flujo y se cuentan por día; el resultado es provisional si quedan pendientes. La anulación se refleja en la fecha del evento inverso y las ediciones/clasificaciones según la fecha efectiva del movimiento, conforme al diario V5.
- Exportar resumen CSV incluye las sucursales autorizadas; en consolidado incluye las cuatro y el agregado general (no sumar esas cinco secciones nuevamente). Exportar detalle CSV incluye solo el día seleccionado.
- **Generar 5 libros en Sheets** (solo administrador) crea o actualiza `Diario_Ambato`, `Diario_Riobamba`, `Diario_Latacunga`, `Diario_Quito` y `Diario_General` dentro del mismo libro privado. Cada hoja contiene resumen por día, total del período y detalle de movimientos. Se generan bajo demanda para no ralentizar el guardado. Cada exportación reemplaza únicamente las cinco vistas generadas, no las tablas originales. Si existe una hoja de ese nombre que no fue generada por V6, se rechaza la exportación para no sobrescribirla. Las vistas Sheets son una fotografía del período; vuelve a generarlas para actualizar. El módulo web siempre consulta los registros vigentes.

## 3. Filtros de movimientos

Combina fecha, sucursal, cuenta (Bancos, Efectivo o sin movimiento de dinero), categoría, entradas/salidas, medio de pago, tipo de operación, concepto y texto (cliente, contrato, placa, referencia, voucher). Las categorías se ordenan alfabéticamente. El filtro de cuenta distingue los ajustes sin flujo de dinero de movimientos reales. Los totales filtrados indican entradas, salidas y flujo neto; no sustituyen el resultado operativo del libro diario. CSV respeta los filtros activos y exporta todas las coincidencias, no solo la página visible. La búsqueda se aplica al confirmar el campo (Enter o salir del campo); Limpiar filtros restaura la selección. Para consultar cambios de otros usuarios, pulsa Aplicar en el período o cambia de módulo.

El número de comprobante de Bancos es opcional tanto al registrar como al editar. El medio de pago bancario y el concepto continúan siendo obligatorios para nuevas operaciones monetarias. Las referencias de conciliación bancaria/Datafast son campos distintos y siguen siendo necesarias para identificar una conciliación real.

## 4. Importación de flota CRM

No se dispone del inventario real del CRM en el ZIP V5, ni se obtuvo un archivo verificable con la flota. No se incorporaron placas, modelos ni vehículos ficticios. En **Flota → Importar flota CRM**, el administrador puede cargar una lista completa en CSV o JSON. La plantilla `site/plantilla-flota.csv` contiene solo encabezados, no datos inventados. El archivo real debe permanecer privado: nunca lo subas a GitHub.

Formato CSV (también admite `;`):

```
placa,modelo,sucursal,estado,id_crm
```

El JSON admite un arreglo de objetos o una propiedad `vehicles` (también `vehiculos` o `fleet`); campos `plate`/`placa`, `model`/`modelo`, `branch`/`sucursal`, `status`/`estado`, y `crmId`/`id` opcional. Sucursales por nombre o S01–S04. Estados admitidos: disponible/operativo/available, mantenimiento/maintenance, inactivo/inactive y ocupado/arrendado/reservado (estos últimos se bloquean como inactivos si no hay una reserva o contrato local que gestione la disponibilidad). Revisa los vehículos bloqueados antes de reactivarlos. Si el inventario CRM no contiene sucursales, asigna las reales antes de importar. No se deducen de las placas.

La importación valida el lote completo antes de escribir, admite hasta 500 registros, evita duplicados por placa normalizada, conserva identificadores de vehículos ya existentes y evita cambios incompatibles con contratos vigentes. No elimina vehículos ausentes del archivo. Repetir el mismo lote no duplica registros. La actualización del inventario es manual; no sincroniza los contratos/reservas del CRM en tiempo real. Para sincronización automática se necesita la API o un acceso autorizado a los datos reales del CRM.

## 5. Optimización y seguridad

- Caché de lectura **solo por solicitud**, dentro del bloqueo existente; cada tabla se lee una vez en operaciones ordinarias y se invalida al escribir. No hay caché compartida entre sesiones ni reducción de controles de seguridad.
- Se evita abrir el mismo libro repetidamente; la limpieza de sesiones vencidas se realiza como máximo cada cinco minutos en vez de cada solicitud. La validación de expiración/revocación se mantiene en cada solicitud al servidor.
- Se incorporan catálogos y datos de arranque en la respuesta de login, eliminando dos solicitudes del arranque normal (de cinco a tres). El resumen inicial recibe únicamente los últimos seis movimientos, manteniendo el cálculo total del período; la exportación consulta el reporte completo.
- Filtros y paginación de movimientos en memoria del navegador, sin llamadas a Sheets adicionales; los cambios de período, sucursal y guardados consultan datos actuales. Los formularios muestran el estado de espera.
- Totales de contratos calculados en una sola pasada del diario efectivo y validación de garantías/anticipos por acumulado de fechas, reduciendo recorridos repetidos. Las escrituras masivas amplían la cuadrícula de Sheets si hace falta.
- Sin demos, con el logo suministrado (recortado solo en los márgenes blancos) y paleta corporativa rojo, negro, blanco y gris. Se mantiene la interfaz adaptable a pantallas pequeñas. El algoritmo de contraseña PBKDF2 de 600.000 iteraciones no se debilita.

Apps Script tiene latencia de arranque en frío y límites propios; no se garantiza una velocidad en segundos sin medir la implementación real. La aplicación todavía usa Google Sheets como diario fuente, y los reportes de períodos largos leen los eventos del libro.

## 6. Pruebas y límites

Node: `npm test` y `npm run verify`. Se aprobaron 59 pruebas en la simulación local, incluyendo las dos de histórico privado de Latacunga, además de la verificación de sintaxis y separación de recursos. Se verificó la lectura de cada tabla como máximo una vez en un registro ordinario (simulación), importación masiva, permisos, conciliación diaria, comprobantes opcionales y filtros. Para repetir las dos pruebas privadas, copia temporalmente `../DATOS_PRIVADOS_NO_SUBIR/LAT_2026_importacion.json` a `historico_privado/LAT_2026_importacion.json`, ejecuta las pruebas y retira el archivo; no lo publiques. GitHub omitirá esas dos pruebas si el archivo no existe. La prueba de interfaz en Chromium no pudo iniciarse por `ERR_BLOCKED_BY_ADMINISTRATOR` en el entorno; no se ha desplegado V6 ni medido el rendimiento real en Google. Las limitaciones de V5 para emisión electrónica SRI, operación directa con Datafast y sincronización automática CRM siguen vigentes.
