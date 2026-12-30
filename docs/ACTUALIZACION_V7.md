# Power Rent a Car — Contabilidad V7
**Actualización sobre V6.1 optimizada · Google Sheets + Google Apps Script + GitHub Pages**

## 1. Cambios realizados

- Nuevo movimiento abre un menú: **Registrar ingreso** o **Registrar gasto**. Se muestran conceptos aplicables a la dirección, una categoría única en orden alfabético, detalle, importe, fecha, forma de pago, banco y comprobante opcional.
- Al seleccionar una sucursal se cargan las placas y nombres de su flota y los expedientes vigentes. Se puede registrar un nuevo vehículo desde el mismo formulario con permiso de administrador. El vehículo para movimientos contables puede estar en renta o mantenimiento; para crear reservas y contratos se conserva la validación de disponibilidad real por fechas.
- Se puede dejar contrato/referencia en blanco o seleccionar el expediente existente. Una garantía sin expediente requiere cliente y se genera una referencia interna permanente. Anticipos de reserva siguen vinculados a su expediente.
- La sección Garantías muestra las pendientes, liquidadas y saldos negativos históricos, aunque hayan sido registrados en meses anteriores. Consultar historial, devolver o aplicar a renta/cargos. Las devoluciones deducen dinero y obligación; las aplicaciones no duplican dinero. Los saldos históricos sin referencia no se devuelven automáticamente: identifica y concilia primero su titular.
- Contratos y reservas incluyen búsqueda por cliente, placa y número, filtros por estado, fecha de entrega y vehículo, así como con/sin número de contrato. Se mantienen edición, conversión y pagos.
- Flota muestra ficha completa: placa, nombre/modelo, marca, año, color, carrocería, chasis/VIN, motor, combustible, transmisión, kilometraje, matrícula, póliza, estado y condiciones, dueño, identificación y teléfono opcionales, porcentaje Power y porcentaje complementario. Se pueden editar, archivar y restaurar vehículos. Eliminar significa archivar, no borrar registros contables; el servidor bloquea el archivo de un vehículo con reserva o contrato vigente.
- En Movimientos: filtro de **Clasificación → Por clasificar**, acceso directo desde advertencias, categoría, dirección, cuenta, banco, comprobantes, texto y operación. Se mantienen Editar, Clasificar y Anular cuando el estado y permisos lo permiten. La clasificación conserva importe y fecha.
- Diario general y de cada sucursal: resumen por fecha, resultado total y resultado Power, filtros de fecha, texto, categoría, entrada/salida y cuenta/banco, totales filtrados, páginas de 50 filas, exportación CSV. Las cinco hojas privadas incluyen detalle de bancos y reparto.
- Reportes: estado de pérdidas y ganancias gerencial, resultado antes del reparto, participación del dueño y resultado Power, consolidado por sucursal, desglose de gastos expandible por concepto y situación financiera rápida; imprimir/PDF desde navegador, CSV y resumen en Sheets.

## 2. Cuentas monetarias

La última descripción del requerimiento se adoptó como etiqueta:
- **Cuenta 1 — Caja Chica** (cuenta bancaria).
- **Cuenta 2 — Cuenta Empresarial** (cuenta bancaria).
- **Efectivo físico** permanece separado.
- **Bancos sin asignar (histórico)**: los eventos antiguos que no incluían identificador de banco quedan en este grupo. Conservan su saldo, no se duplican ni se asignan automáticamente a una cuenta sin evidencia.

Al registrar un cobro o pago bancario nuevo, elige la cuenta correspondiente. Las transferencias entre Cuenta 1, Cuenta 2 y efectivo no se contabilizan como ingreso ni gasto. El administrador puede hacer un traspaso neutro desde/hacia el banco histórico sin asignar para conciliar los saldos de extractos, o asignar la cuenta en el movimiento histórico editable sin alterar importe o fecha. No uses las dos formas para reasignar el mismo saldo. No registres nuevas aperturas para duplicar saldos ya existentes.

Ejemplo: entrada de $200 en Cuenta 1 y salida de $50 desde Cuenta 2: ambas aparecen en su subcuenta; Bancos neto aumenta $150. Un traspaso de $20 de Cuenta 1 a Cuenta 2 conserva el total.

## 3. Reparto por propietario

En Flota → Editar, completa el propietario y el **porcentaje que corresponde a Power**. El porcentaje del dueño es el complemento hasta 100%. Para un vehículo propio, indica dueño Power Rent a Car y 100% Power. Para un vehículo externo, por ejemplo 60% Power y 40% dueño.

Los ingresos y gastos operativos vinculados al vehículo se distribuyen utilizando el mismo porcentaje. Se calculan en centavos y el residuo de redondeo queda en Power. No se reparte una garantía ni anticipo mientras sigan pendientes; su aplicación como ingreso sí genera reparto. Los gastos generales sin vehículo se consideran de Power. Movimientos por clasificar esperan la categoría definitiva antes de afectar resultado. Los ingresos/gastos V7 asociados a una ficha no configurada se bloquean hasta establecer su reparto.

| Movimiento | Total | Power 60% | Dueño 40% |
|---|---:|---:|---:|
| Renta | $100.00 | $60.00 | $40.00 |
| Reparación | -$20.00 | -$12.00 | -$8.00 |
| Resultado | $80.00 | $48.00 | $32.00 |
| Pago al dueño | $30.00 | No es gasto nuevo | Reduce su saldo a $2.00 |

En **Cuentas por pagar · dueños** selecciona período y sucursal. Se muestra cada dueño/vehículo, participación del período, pagos acumulados y saldo al corte, además de historial y CSV. Registrar pago solo está habilitado para administradores y se valida que no exceda la obligación a la fecha del pago. La salida reduce caja/banco y saldo del dueño, nunca el resultado por segunda vez. Si los gastos generan saldo negativo se muestra como importe por compensar con futuras utilidades, separado de los saldos positivos.

Se conserva el dueño y porcentaje de cada movimiento. Cambiar la ficha no altera distribuciones anteriores. En históricos no se presume un dueño ni contrato: por defecto el resultado anterior no tiene participación atribuida. Si existe respaldo, un administrador puede editar explícitamente el vínculo del vehículo para un movimiento ordinario o histórico no vinculado, asignando su acuerdo; esto recalcula el reparto del período original y requiere que esté abierto. Las correcciones de una renta vinculada deben realizarse desde su expediente/anulación. Si una devolución de renta tiene cobros con diferentes porcentajes, se debe corregir el cobro específico, no aplicar un reparto arbitrario.

## 4. Actualización SIN perder datos desde V6.1

1. Haz copia privada del libro Sheets (incluidas Eventos, Flota, Alquileres, Gestion, Usuarios), del código Apps Script y del repositorio. Conserva la URL /exec actual y las propiedades privadas **SHEETS_ID, ADMIN_EMAIL, AUTH_PEPPER**. No pongas las propiedades ni credenciales en GitHub.
2. Descomprime el ZIP completo. En el proyecto **Apps Script existente** sustituye por completo el contenido de **Code.gs, Ledger.gs, Operations.gs y Reports.gs** usando los archivos de la carpeta apps-script. Auth.gs y appsscript.json no cambiaron. Si no estás seguro de la versión, copia los seis archivos con sus nombres originales, reemplazando y sin duplicarlos. No pegues al final del código anterior: evita declaraciones duplicadas.
3. Guarda. No necesitas ejecutar setup si V6.1 ya funciona; no se crean pestañas, no se cambia el esquema de columnas y no se sustituye el libro. Si faltaban pestañas desde una versión anterior, usa setup en el proyecto existente conforme al manual V6, tras respaldar.
4. Actualiza la implementación: Implementar → Administrar implementaciones → lápiz de edición → Nueva versión → Implementar. Conserva ejecución como propietario y acceso anterior. No crees otro proyecto ni otra base de datos.
5. En el paquete, **site/config.js** tiene la URL vacía por seguridad. Copia tu URL de producción exacta que termina en /exec desde el archivo actual. Verifica la URL antes de subir.
6. En tu repositorio ContableCar copia el contenido raíz del ZIP (site/, apps-script/, tests/, tools/, docs/, .github/, etc.). Sustituye archivos existentes, conserva config.js con URL real. No subas el ZIP como único archivo, no dupliques carpetas y no subas datos privados. El flujo de Actions publica exclusivamente site/.
7. Commit en main y push. En Settings → Pages selecciona GitHub Actions si no estaba seleccionado. Revisa Actions → Publicar contabilidad. Abre https://powerrentacar.github.io/ContableCar/ cuando el despliegue termine y recarga con Cmd+Shift+R (Mac) o Ctrl+Shift+R (Windows).
8. Inicia sesión con tus usuarios actuales. Comprueba saldos históricos, configura dueño y porcentaje de la flota real y concilia las cuentas bancarias. Haz pruebas en una copia aislada del libro/implementación antes de operar sobre datos reales.

**Importante:** actualiza primero Apps Script y después GitHub Pages. No reimportes el histórico si V6.1 ya lo contiene. El paquete público no incluye información contable real ni demos. Si necesitas una instalación inicial, consulta README.md y los manuales anteriores; para la importación original de Latacunga conserva tu archivo privado de V6.1, nunca lo publiques.

## 5. Prueba de aceptación recomendada

Realiza las operaciones siguientes en un libro y una implementación aislados; nunca afectes saldos reales con pruebas ficticias.
1. Crear vehículo de tercero a 60% Power / 40% dueño, otro al 100% Power. Revisar ficha, edición, restauración y permisos.
2. Renta de $100 (Cuenta 1), gasto de $20 (Cuenta 2) del primero. Resultado bruto $80, Power $48, CxP dueño $32. Registrar $30 al dueño: CxP $2, resultado Power $48.
3. Crear garantía de $200 sin contrato, con cliente y vehículo; devolver $40 por Cuenta 2, aplicar $20 a cargos, saldo $140. Ver historial incluso si cambia el rango de movimientos. Verificar que la aplicación no incrementa el banco por segunda vez.
4. Crear reserva, cobrar anticipo y convertir a contrato; probar filtros, saldos y disponibilidad.
5. Clasificar un gasto pendiente, verificar que pasa al concepto correcto y que su dinero no se duplica. Filtrar diario por Cuenta 1, Cuenta 2, Efectivo, concepto y dirección.
6. Exportar estado de resultados, gastos, consolidado, diarios y liquidaciones. Validar saldo de cierre contra extractos y arqueos.
7. Entrar con usuario de sucursal: no debe acceder a otras sucursales ni liquidar propietarios/editar flota si no es administrador.
8. Confirmar que un período cerrado impide correcciones y que repetir una solicitud no genera un duplicado.

## 6. Alcance y validación

Se conserva la arquitectura V6.1, caché de consultas de 15 segundos con invalidación tras escrituras y resumen de seis movimientos. Nuevo formulario usa una consulta combinada para flota y expedientes; no lee todos los movimientos para cargar esos selectores. El diario filtra localmente y pagina 50 filas. No se ha medido la velocidad real de Google Sheets ni desplegado el sistema en cuentas de producción.

**75 de 75 pruebas automáticas aprobadas** en simulador de Apps Script, incluyendo las 2 pruebas del histórico privado de Latacunga (774 movimientos y conciliación de siete meses). Validación de sintaxis y separación de datos aprobada. En GitHub Actions, las 2 pruebas del histórico se omiten si el archivo privado no está presente (73 pruebas públicas restantes). Se intentó ejecutar una prueba integral de navegador, pero no estaba disponible el ejecutable de Chromium; queda pendiente comprobar visualmente la interfaz en tu navegador y realizar las pruebas de aceptación en una implementación de prueba.

Los reportes son gerenciales sobre el libro registrado. No constituyen un balance general, estado financiero certificado ni integración tributaria con SRI. La situación rápida incluye garantías, anticipos, liquidaciones de dueños y, en Reportes, cuentas activas de gestión y saldos de rentas vigentes. Los expedientes/documentos se muestran según su versión vigente, no una reconstrucción de versiones históricas exactas. La depreciación y obligaciones externas se controlan en los módulos previos; no se presume contabilidad de partida doble completa ni se calculan impuestos automáticamente. No se integró inventario remoto del CRM: se muestran vehículos registrados/importados en la hoja Flota y se mantiene la importación real CSV/JSON.
