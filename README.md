# Power Rent a Car — Contabilidad 2.0

Aplicación contable independiente para **Ambato, Riobamba, Latacunga y Quito**. GitHub Pages sirve la página; Apps Script valida las sesiones y permisos; Google Sheets guarda los movimientos; Google Docs genera reportes. Firebase Authentication se utiliza únicamente para iniciar sesión con Google.

El paquete contiene el código terminado y las pruebas locales. **No está desplegado en tus cuentas:** completa la configuración y la prueba real descritas aquí. El CRM Docker/BookCars adjunto permanece separado; este módulo no incorpora reservas ni sincronización automática con ese CRM.

## 1. Qué subir y qué conservar privado

En la entrega hay dos carpetas:

- `PUBLICAR_EN_GITHUB`: copia **su contenido** en la raíz del repositorio de contabilidad. Incluye `site`, `apps-script`, `tests`, `tools` y `.github`.
- `DATOS_PRIVADOS_NO_SUBIR`: contiene el histórico y su conciliación. Consérvala en tu computador. No la cargues a GitHub, ni siquiera mediante “Upload files”.

El flujo de Pages publica únicamente `site`. No contiene movimientos, cuentas de usuarios ni credenciales. Las configuraciones públicas de Firebase y la URL `/exec` pueden estar en `site/config.js`.

## 2. Preparar el inicio de sesión Google

1. Entra a https://console.firebase.google.com/ y crea o selecciona el proyecto de Power Rent a Car.
2. Registra una aplicación web. Copia su configuración `apiKey`, `authDomain`, `projectId` y `appId`.
3. En **Authentication → Sign-in method**, habilita **Google** y elige el correo de soporte. Esta aplicación usa únicamente ese proveedor.
4. En **Authentication → Settings → Authorized domains**, añade el dominio de Pages: `TU_USUARIO.github.io`, sin `https://` ni la ruta del repositorio. Si utilizas dominio propio, añade ese dominio.
5. Para pruebas locales de acceso real añade `localhost` explícitamente. No es necesario para la demo.
6. No se necesitan Firestore, Realtime Database, Storage ni Analytics.

La clave pública identifica el proyecto; no concede acceso al libro. Apps Script valida el token con Google y luego comprueba que el correo esté activo en `Usuarios`. Si restringes la API key, debe permitir las llamadas de Firebase Authentication desde la web y de Identity Toolkit desde Apps Script. Puedes utilizar una clave de servidor separada del mismo proyecto para `FIREBASE_API_KEY`.

## 3. Crear el servicio Apps Script

1. Entra a https://script.google.com/ con la cuenta que será propietaria de los datos y crea un **proyecto independiente**.
2. Copia los archivos `apps-script/Code.gs`, `Ledger.gs` y `Documents.gs` en archivos del mismo nombre dentro del proyecto.
3. En **Configuración del proyecto**, activa “Mostrar archivo de manifiesto appsscript.json” y reemplaza su contenido por el incluido.
4. Comprueba que **Servicios** muestre **Drive API v3**. Si trabajas con un proyecto de Google Cloud estándar, habilita también Google Drive API en ese proyecto.
5. En **Propiedades del script**, crea:

| Propiedad | Valor |
|---|---|
| `ADMIN_EMAIL` | Correo Google del administrador inicial |
| `FIREBASE_API_KEY` | API key del mismo proyecto Firebase |
| `SHEETS_ID` | Opcional: ID de un libro nuevo y privado; déjalo sin definir para crear uno |

6. Selecciona la función `setup` y ejecútala. Autoriza los permisos solicitados por tu proyecto. No uses como destino el Excel convertido: el sistema crea su propio esquema y mantiene el original como fuente.
7. En el registro aparecerá el enlace del libro. Se crearán cuatro sucursales y el usuario administrador. Ejecutar `setup` de nuevo conserva los datos.
8. **Implementar → Nueva implementación → Aplicación web**: ejecutar como **Yo / propietario**, acceso **Cualquier persona**. Copia la URL que termina en `/exec`, no `/dev`.
9. El endpoint es accesible públicamente para recibir solicitudes, pero toda lectura de datos requiere una sesión autorizada. Mantén el libro maestro privado: los usuarios de sucursal acceden desde la web, no compartiendo el libro entero.

Si las políticas de tu Google Workspace no permiten una aplicación web con acceso “Cualquier persona”, esta implementación necesita habilitación del administrador de Workspace o un backend distinto. No se ha configurado una excepción automática.

## 4. Configurar y publicar GitHub Pages

En `site/config.js` completa:

```javascript
window.POWER_CONFIG = {
  appsScriptUrl: 'https://script.google.com/macros/s/TU_IMPLEMENTACION/exec',
  firebase: {
    apiKey: 'TU_API_KEY_PUBLICA',
    authDomain: 'TU_PROYECTO.firebaseapp.com',
    projectId: 'TU_PROYECTO',
    appId: 'TU_APP_ID'
  }
};
```

1. Sube el contenido de `PUBLICAR_EN_GITHUB` a la rama `main` del repositorio. Incluye `.github/workflows/pages.yml`.
2. Abre **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Ejecuta el flujo **Publicar contabilidad** desde Actions o realiza un commit en `main`.
4. El flujo ejecuta pruebas, verifica los archivos y publica exclusivamente `site`.
5. Abre la URL de Pages e inicia sesión con el correo de `ADMIN_EMAIL`.
6. Si modificas Apps Script después, usa **Administrar implementaciones → Editar → Nueva versión → Implementar**. Guardar código sin actualizar la implementación no cambia la versión pública.

Alternativa sin Actions: publica exclusivamente el contenido de `site` desde la raíz de una rama dedicada y selecciona esa rama en Settings → Pages. No publiques la carpeta privada.

## 5. Usuarios y permisos

| Perfil | Puede ver | Puede registrar | Administración |
|---|---|---|---|
| Administrador | Cuatro sucursales y consolidado | Todas las sucursales | Usuarios, sucursales, cierres, importación, anulaciones y ajustes |
| Operador | Solo su sucursal | Su sucursal | No |
| Consulta | Solo su sucursal | No | No |

Crea a cada persona desde **Usuarios y sucursales**, utilizando su correo Google y asignando una sucursal. No existen contraseñas iniciales compartidas. Cambiar su estado, rol o sucursal invalida su sesión anterior. Las sesiones duran una hora y se mantienen en memoria del navegador; recargar la página requiere iniciar sesión otra vez.

El servidor rechaza consultar o registrar otra sucursal aunque se modifique manualmente el selector o la solicitud. No envía el listado de las otras sucursales al operador ni al usuario de consulta.

## 6. Importar el Excel de Latacunga

1. Hazlo antes de registrar movimientos o aperturas en Latacunga.
2. Entra como administrador → **Histórico Excel → Importar histórico**.
3. Selecciona **Latacunga** y el archivo `DATOS_PRIVADOS_NO_SUBIR/LAT_2026_importacion.json`.
4. El sistema comprobará los siete cierres mensuales y guardará **774 movimientos y dos saldos iniciales**. Una repetición del mismo archivo no duplica los registros.
5. Revisa el período **1 de enero al 31 de julio de 2026**. El cierre de julio debe coincidir con los importes de `DATOS_PRIVADOS_NO_SUBIR/CONCILIACION_EXCEL.md`.
6. Las otras tres sucursales empiezan sin movimientos. Registra su apertura real en **Movimientos → Saldo inicial** y después sus operaciones.

El histórico no se descarga desde GitHub: lo seleccionas desde tu computador y se envía directamente a tu Apps Script. Las hojas auxiliares `UTOPER` y `GARANTIAS` no se convierten en nuevos cobros o pagos para evitar duplicaciones. Sus totales operativos disponibles se conservan como referencias en Histórico Excel; julio no contiene un resumen operativo equivalente.

Hay **44 filas con categoría o concepto incompleto** y, aplicando las reglas conservadoras de clasificación, **73 movimientos por clasificar** en el resultado operativo. Sus importes sí están incluidos en Bancos y Efectivo. La utilidad se identifica como provisional hasta revisarlos desde **Movimientos → Clasificar**. El resultado UTOPER no se iguala artificialmente: contiene selecciones y ajustes que no equivalen a sumar indiscriminadamente todo el libro de caja.

## 7. Cálculos y uso diario

- **Bancos:** transferencias, tarjetas de crédito y débito. No se crean cuentas separadas para estos medios.
- **Efectivo:** entradas y salidas de caja.
- **Saldo final por cuenta = saldo inicial/anterior + entradas − salidas.** El saldo anterior incluye todos los movimientos previos al inicio del período.
- **Saldo total = Bancos + Efectivo.**
- **General = Ambato + Riobamba + Latacunga + Quito**, con el mismo período y criterio.
- **Resultado operativo = ingresos − gastos fijos − gastos variables.** Los movimientos pendientes se muestran por separado; no desaparecen del cuadre de dinero.
- Los importes se calculan en centavos enteros. La interfaz recibe importes finales, como el Excel. No agrega IVA, tasas, comisiones ni descuentos no especificados en el archivo.

### Operaciones

**Movimiento:** selecciona cuenta, entrada/salida, categoría, fecha, importe, concepto, vehículo y contrato cuando corresponda. Un pago dividido entre Bancos y Efectivo se registra como dos movimientos con la misma referencia y los importes realmente pagados por cada medio. Un abono se registra por el importe recibido, sin inventar el precio total del contrato.

**Traspaso:** crea una salida y una entrada vinculadas, en una única operación. Un operador puede transferir entre Bancos y Efectivo de su sucursal; los traspasos entre sucursales son del administrador. El traspaso no genera utilidad. `DEPOSITO` y `CAJA CHICA` se conservaron neutrales en el histórico: algunos necesitan revisión de su contraparte. Usa Traspaso para nuevos traslados.

**Garantías:** recibir aumenta el dinero y la obligación; devolver disminuye ambos. Aplicar a renta/cargos disminuye la obligación y reconoce un ingreso sin volver a registrar dinero. La devolución o aplicación no puede exceder el saldo y tampoco puede generar saldo negativo en una fecha posterior. Utiliza referencias de contrato únicas dentro de cada sucursal.

El histórico incluye devoluciones de garantías anteriores a enero y de contratos de otras oficinas. No se inventan garantías iniciales para hacer desaparecer diferencias. El administrador puede registrar **Garantía inicial**, con soporte documental, para una obligación anterior; no aumenta Bancos ni Efectivo.

**Anular:** conserva el original y registra la operación inversa. Un traspaso se anula completo. No se permite anular dos veces. Los datos importados conservan sus importes originales; registra una corrección monetaria documentada como movimiento compensatorio. La clasificación se puede corregir con trazabilidad.

**Ajuste de resultado sin pago:** solo administrador, para conciliar devengos o correcciones de utilidad documentadas que no mueven dinero. No dupliques un gasto ya pagado o un ingreso ya cobrado.

**Cerrar/reabrir mes:** solo administrador, con motivo obligatorio. Un cierre impide registros en ese mes y bloquea traspasos si cualquiera de las dos sucursales está cerrada. Para clasificar un movimiento cerrado hay que reabrir su mes original.

## 8. Google Sheets, documentos y exportaciones

- Los movimientos se guardan de forma inmediata en `Eventos`, con identificador, autor y fecha. Las columnas visibles muestran importes en USD; la columna JSON conserva los detalles de cada operación. No la edites manualmente ni uses hojas ocultas como control de acceso.
- **Reportes → Actualizar resumen en Sheets**, solo administrador, genera una vista con fórmulas de saldo y suma general. Es una copia de consulta a ese corte; se actualiza con el botón. La web siempre consulta los registros actuales.
- **Crear Google Doc** genera el informe del período y alcance autorizado. Se mantiene privado y concede lectura únicamente al solicitante; no crea un enlace público ni envía correos. El propietario del script conserva acceso a sus documentos.
- Los documentos son copias del reporte, con permisos de Drive independientes. Si una persona cambia de sucursal o sale de la empresa, revisa también sus accesos a documentos ya exportados. Una copia descargada no puede revocarse desde el sistema.
- CSV e imprimir/PDF utilizan exclusivamente las filas autorizadas. El CSV conserva las referencias al Excel y protege las celdas de texto frente a interpretación como fórmulas.

## 9. Prueba real después de instalar

1. En un libro de prueba vacío, registra un ingreso de $100 en Bancos de Ambato y un gasto de $20 en Efectivo de Ambato: el neto combinado debe aumentar $80 y el resultado $80.
2. Registra $50 de ingreso en Bancos de Quito: el general aumenta $130 respecto del punto inicial.
3. Traspasa $10 de Bancos de Ambato a Efectivo de Riobamba: general y resultado no cambian.
4. Ingresa como operador de Latacunga: debe ver solo Latacunga y no el consolidado, los usuarios ni las otras sucursales.
5. Prueba un usuario de consulta: no debe poder registrar.
6. Recibe una garantía de $500, aplica $50 y devuelve $450 en la misma sucursal/referencia: saldo de garantía cero y resultado $50; no aparece un segundo cobro de $50.
7. Repite un envío ante un error de conexión sin cambiar el formulario: no debe duplicarse.
8. Crea un Google Doc desde la sucursal y verifica su contenido y permisos. Verifica también un reporte general como administrador.
9. Cierra un mes y comprueba que se rechacen operaciones nuevas hasta reabrirlo.
10. Usa un libro distinto para producción, ejecuta `setup` e importa el histórico. No mezcles datos ficticios de instalación con el histórico real.

## 10. Pruebas técnicas y alcance

Con Node 22 o superior, desde el repositorio:

```sh
npm test
npm run verify
```

No requieren instalar dependencias npm. Las pruebas con el histórico privado se ejecutaron en la preparación de esta entrega. En el repositorio público esas dos pruebas se omiten por no contener datos privados. Para repetirlas localmente, copia el JSON a `historico_privado/` dentro del proyecto (carpeta ignorada por Git), ejecuta los comandos y no subas ese archivo.

Para abrir la demo local: `python -m http.server 8000 --directory site` y visita `http://localhost:8000`. La demo utiliza datos ficticios en memoria y se elimina al salir; no sustituye la prueba de Google.

Ver `docs/VALIDACION.md` para resultados y límites. Esta aplicación lleva caja/bancos y control operativo; no implementa facturación electrónica, declaraciones fiscales, depreciación, conciliación automática con bancos ni una sincronización con el CRM. El Excel original no define esos procesos.

## 11. Solución de problemas

| Mensaje | Revisión |
|---|---|
| Conexión Google pendiente | Completa `site/config.js` y vuelve a publicar Pages |
| auth/unauthorized-domain | Añade el dominio exacto de Pages en Firebase Authentication |
| Cuenta no autorizada | El correo debe estar activo en Usuarios y coincidir con el usado para entrar |
| La sesión Google no es válida | Frontend y `FIREBASE_API_KEY` deben pertenecer al mismo proyecto Firebase |
| Respuesta no válida / HTML | Usa `/exec`, acceso “Cualquier persona”, ejecución como propietario y una versión implementada actual |
| No se puede crear/abrir el Doc | Revisa Drive API v3, permisos del proyecto y restricciones de Workspace |
| El mes está cerrado | Administrador: reabrir con motivo antes de corregir |
| Importación requiere sucursal vacía | No agregues aperturas manuales antes del histórico; usa un libro nuevo si estabas probando |
| Garantía insuficiente | Verifica referencia, fecha, saldo anterior y devoluciones/aplicaciones posteriores |

## Referencias técnicas

- https://developers.google.com/apps-script/guides/web
- https://developers.google.com/apps-script/guides/content
- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/reference/rest/auth
- https://firebase.google.com/docs/web/alt-setup
- https://developers.google.com/workspace/drive/api/reference/rest/v3/permissions/create
- https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
