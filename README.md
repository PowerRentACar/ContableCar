# Power Rent a Car — Contabilidad V7

**Lee primero [ACTUALIZACION_V7.md](docs/ACTUALIZACION_V7.md)**. Esta versión incluye ingreso/gasto separado, catálogo único, flota con condiciones y reparto, cuentas por pagar a propietarios, dos cuentas bancarias más efectivo, garantías históricas y reportes filtrables. Conserva el libro y las propiedades existentes. Los archivos privados de V6.1 no se incluyen en este paquete público. La guía V7 prevalece sobre instrucciones antiguas.

---

# Actualización V6.1 — Rendimiento

Consulta [ACTUALIZACION_V6_1.md](docs/ACTUALIZACION_V6_1.md) antes de actualizar un sistema existente. No requiere migración de datos.

# Power Rent a Car — Contabilidad V6.0

**Primero lee [ACTUALIZACION_V6.md](docs/ACTUALIZACION_V6.md)**. Incluye migración desde V5, libro diario, filtros, comprobante opcional, importación de flota y optimización. La V6 elimina las demostraciones. Reemplaza Code.gs, Ledger.gs y Operations.gs, conserva las propiedades privadas y la URL `/exec`, y actualiza GitHub Pages. Para instalación nueva copia los seis archivos Apps Script. Los manuales [V5](docs/ACTUALIZACION_V5.md) y [V4](docs/ACTUALIZACION_V4.md) describen los módulos previos; los pasos siguientes son documentación base V3 adaptada.

---

# Power Rent a Car — Contabilidad 3.0

El sistema usa únicamente **Google Sheets + Google Apps Script + GitHub Pages**. Sheets conserva los datos; Apps Script valida usuarios, sesiones, permisos y operaciones; Pages muestra la interfaz. No requiere Firebase, Google Identity, Google Docs, servicios avanzados de Drive, bases externas, CDN ni una suscripción adicional de autenticación.

Sucursales: **Ambato, Riobamba, Latacunga y Quito**. Cuentas monetarias: **Bancos y Efectivo**. El administrador consulta cada sucursal y el consolidado. Operadores y usuarios de consulta reciben solo la información de su sucursal, mediante controles en el servidor.

El código y las pruebas locales están preparados. **La instalación en tus cuentas Google y GitHub todavía debe realizarse.** El paquete no contiene una URL de Apps Script ni credenciales de producción. El CRM permanece separado: V4–V6 incorporan expedientes de reserva y contrato, pero no sincronización automática con el CRM.

## 1. Qué subir y qué conservar privado

- `PUBLICAR_EN_GITHUB`: copia **su contenido** a la raíz del repositorio de contabilidad. Incluye `site`, `apps-script`, `tests`, `tools` y `.github`.
- `DATOS_PRIVADOS_NO_SUBIR`: contiene el histórico real y su conciliación. Consérvala privada en tu computador; no la subas a GitHub, tampoco mediante “Upload files”.

Pages publica exclusivamente `site`, que contiene código y recursos públicos sin datos privados. La única configuración pública es la URL `/exec` en `site/config.js`. Las contraseñas, el JSON del administrador, las propiedades del script y el libro maestro nunca se publican.

## 2. Preparar el acceso del administrador

1. Abre `site/crear-acceso.html` en tu navegador. Es un archivo autónomo que genera una credencial **localmente**, sin enviar solicitudes. Si el navegador no habilita Web Crypto al abrir archivos, ejecuta `python3 -m http.server 8000 --directory site` desde `PUBLICAR_EN_GITHUB` y abre `http://localhost:8000/crear-acceso.html`.
2. Elige una contraseña propia de Power Rent a Car, de 12 a 128 caracteres, y repítela. No uses tu contraseña de Google.
3. Pulsa **Generar credencial** y conserva la pestaña abierta hasta copiar el JSON en Apps Script, según el siguiente apartado. Ese JSON es una credencial privada: no lo pegues en `config.js`, el repositorio ni una hoja compartida.

El usuario se escribe como un correo, pero es un identificador del sistema: no se inicia sesión en Google, no se verifica ese correo ni se envían mensajes de recuperación. El administrador crea las cuentas y restablece sus contraseñas.

## 3. Crear Google Apps Script y el libro

1. Entra a https://script.google.com/ y crea un proyecto independiente.
2. En **Configuración del proyecto**, activa **Mostrar el archivo de manifiesto appsscript.json**.
3. Copia cada archivo de `apps-script` al proyecto: **Code.gs, Ledger.gs, Auth.gs, Reports.gs y appsscript.json**. Reemplaza el contenido predeterminado de Code.gs, sin dejar funciones duplicadas. El manifiesto solo solicita acceso a hojas de cálculo; no agregues servicios avanzados.
4. En **Propiedades del script**, agrega:

| Propiedad | Valor |
|---|---|
| `ADMIN_EMAIL` | Identificador del administrador, por ejemplo tu correo, en minúsculas |
| `ADMIN_CREDENTIAL` | JSON completo generado en el paso anterior |
| `SHEETS_ID` | Opcional: ID de un libro vacío y privado; omítelo para crear uno nuevo |

5. Ejecuta **setup** desde el editor y autoriza los permisos de hojas de cálculo. El proceso crea el libro si hace falta, las cuatro sucursales y el administrador. No uses como destino el Excel convertido: la aplicación utiliza su propio esquema.
6. Copia el enlace del libro mostrado en el registro. `ADMIN_CREDENTIAL` se elimina automáticamente después de guardar su verificador. Cierra la pestaña del generador.
7. `setup` crea `AUTH_PEPPER` en las propiedades del script. **Conserva esta propiedad y el mismo proyecto:** se necesita para verificar las contraseñas. No la copies al repositorio ni al libro. Una copia del libro por sí sola no incluye esa propiedad.
8. **Implementar → Nueva implementación → Aplicación web**: ejecutar como **Yo / propietario**, acceso **Cualquier persona**. Copia la URL que termina en `/exec`, no `/dev`.
9. Conserva el libro y el proyecto privados. Los empleados entran por Pages; no les compartas el libro maestro, porque contiene todas las sucursales. El endpoint público solo devuelve información contable con una sesión válida y permisos suficientes.

Si tu organización deshabilita el acceso “Cualquier persona” a Apps Script, el administrador de Google Workspace debe permitirlo para usar esta estructura. No cambies la implementación a “ejecutar como usuario que accede”: el sistema administra su propio acceso.

## 4. Publicar en GitHub Pages

En `site/config.js` coloca únicamente:

```javascript
window.POWER_CONFIG = {
  appsScriptUrl: 'https://script.google.com/macros/s/TU_IMPLEMENTACION/exec'
};
```

1. Sube el contenido de `PUBLICAR_EN_GITHUB` a la rama `main`. Incluye `.github/workflows/pages.yml`.
2. En **Settings → Pages → Build and deployment → Source**, selecciona **GitHub Actions**.
3. Ejecuta el flujo **Publicar contabilidad** o realiza un commit en `main`. Ejecuta pruebas y publica solo `site`.
4. Abre la dirección HTTPS de Pages. Entra con `ADMIN_EMAIL` y la contraseña que elegiste, sin credenciales de Google.
5. Cada vez que cambies el backend, selecciona **Administrar implementaciones → Editar → Nueva versión → Implementar**. Guardar en el editor no actualiza el código publicado.

Alternativa sin Actions: publica solo el contenido de `site` desde la raíz de una rama dedicada y selecciona esa rama en Pages. El frontend funciona bajo la subcarpeta del repositorio mediante rutas relativas.

## 5. Usuarios y contraseñas

| Perfil | Puede ver | Puede registrar | Administración |
|---|---|---|---|
| Administrador | Las cuatro sucursales y el general | Todas las sucursales | Usuarios, sucursales, cierres, importación, anulaciones y ajustes |
| Operador | Solo su sucursal | Su sucursal | No |
| Consulta | Solo su sucursal | No | No |

En **Usuarios y sucursales → Crear usuario**, indica nombre, correo identificador, rol, sucursal y contraseña temporal. Entrega personalmente el acceso. En su primer ingreso, el usuario debe cambiar la contraseña antes de consultar movimientos. No hay cuentas ni claves predeterminadas.

Para restablecer un acceso, edita al usuario y asigna una nueva contraseña temporal. Si dejas ambos campos vacíos, se conserva su contraseña. Para cambiar la propia, usa **Contraseña** en la barra superior y escribe la actual. Los cambios de contraseña, rol, sucursal o estado invalidan las sesiones anteriores. No se permite desactivar o degradar al último administrador activo que tenga contraseña.

Las sesiones duran una hora y se mantienen solo en memoria del navegador. Recargar o cerrar la pestaña requiere iniciar sesión de nuevo. Se limitan los intentos de ingreso. El servidor rechaza consultar o registrar otra sucursal aunque se modifique manualmente la solicitud; no entrega la lista de las otras sucursales a operadores o usuarios de consulta.

Si el administrador olvida su contraseña, el propietario del proyecto puede generar otro `ADMIN_CREDENTIAL`, conservar el mismo `ADMIN_EMAIL`, ejecutar `setup` y eliminar la copia del JSON. Esto restablece ese acceso y revoca sus sesiones, sin borrar la contabilidad. No existe recuperación pública sin verificar al propietario.

### Migrar desde la entrega anterior

1. Haz una copia privada del libro y conserva de forma privada las propiedades del script.
2. Reemplaza los archivos del backend con los de esta versión, agrega `Auth.gs` y `Reports.gs`, elimina el antiguo `Documents.gs` del proyecto y reemplaza el manifiesto. Retira cualquier servicio avanzado que hubiera quedado agregado.
3. Conserva `SHEETS_ID` y `ADMIN_EMAIL`. Genera un `ADMIN_CREDENTIAL` nuevo y ejecuta `setup`. Los movimientos, cierres y asignaciones se conservan. Si `AUTH_PEPPER` ya existe, consérvala.
4. Sustituye el frontend completo y deja únicamente `appsScriptUrl` en `config.js`. Puedes eliminar la antigua propiedad `FIREBASE_API_KEY`; esta versión no la utiliza.
5. Publica una nueva versión de la implementación activa y archiva implementaciones antiguas que sigan expuestas. Actualiza Pages y recarga la página.
6. Entra como administrador. Los usuarios heredados sin contraseña aparecen como **Sin contraseña**: asigna una temporal a cada uno. Las sesiones del sistema anterior no son aceptadas.
7. Una pestaña antigua `Documentos`, si existiera, queda sin uso y no se elimina automáticamente. No hace falta volver a importar el histórico.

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

## 8. Google Sheets y exportaciones

- Los movimientos se guardan en `Eventos`, con identificador, autor y fecha. Las columnas visibles muestran importes USD; la columna JSON contiene el registro completo. No edites esa columna manualmente. Ocultar una columna no constituye un permiso de acceso.
- **Reportes → Actualizar resumen en Sheets**, solo para el administrador, genera el saldo de cada cuenta y la suma general con fórmulas. Se actualiza al pulsar el botón; la web consulta siempre los registros actuales.
- **Exportar CSV** e **Imprimir / PDF** utilizan los datos autorizados y el período seleccionado. Para un PDF completo del resumen, abre Reportes antes de imprimir. El CSV exporta el detalle completo del período, incluidas las filas fuera de la página visible.
- El PDF se obtiene con **Guardar como PDF** del navegador. No se crean documentos en Google Docs ni permisos de Drive. Las sucursales consultan sus reportes en la web; el enlace del libro maestro está disponible solo para el administrador.

## 9. Prueba de aceptación tras instalar

Utiliza primero un libro de prueba vacío, separado del histórico real:

1. Entra como administrador. Crea un operador de Latacunga y un usuario de consulta de Quito, cada uno con su contraseña temporal. Comprueba el cambio obligatorio antes de acceder.
2. Registra $100 de ingreso en Bancos y $20 de gasto en Efectivo de Ambato: el neto y el resultado aumentan $80. Registra $50 de ingreso en Bancos de Quito: el general aumenta $130 respecto del inicio.
3. Traspasa $10 de Bancos de Ambato a Efectivo de Riobamba: general y resultado no cambian.
4. Entra como operador de Latacunga: debe ver solo esa sucursal. El usuario de consulta solo puede leer Quito. Ninguno debe recibir datos, usuarios o reportes generales.
5. Recibe una garantía de $500, aplica $50 y devuelve $450 con la misma referencia: obligación final cero, resultado $50, sin duplicar el cobro.
6. Cierra un mes y verifica el rechazo de nuevos registros; reabre con motivo. Reintenta una operación ante una conexión incierta sin cambiar sus valores y confirma que no se duplique.
7. Actualiza el resumen Sheets como administrador y compara los totales. Exporta CSV y PDF desde una sucursal y revisa su alcance.
8. Restablece la contraseña de un operador: su sesión anterior debe quedar revocada; la nueva exige cambio. Desactívalo y comprueba que no pueda entrar.
9. Tras verificarlo, usa un libro separado para producción e importa el histórico. No mezcles operaciones ficticias con registros reales.

## 10. Pruebas locales y funcionamiento del acceso

Con Node 22 o superior, desde el repositorio:

```sh
npm test
npm run verify
```

No se requiere instalar dependencias npm. Se ejecutaron **59 pruebas aprobadas**, incluyendo el histórico real. Las dos pruebas que necesitan datos privados se omiten en GitHub. Para repetirlas localmente, copia el JSON a `historico_privado/LAT_2026_importacion.json` (carpeta ignorada por Git). No publiques ese archivo.

Para abrir la interfaz localmente ejecuta `python3 -m http.server 8000 --directory site` y abre `http://localhost:8000`. En Windows puedes usar `python` en lugar de `python3`. El acceso requiere una URL `/exec` configurada en config.js. No existe modo demo. Para ensayar registros, usa un libro y una implementación de prueba separados.

El navegador deriva una clave mediante Web Crypto PBKDF2-HMAC-SHA256, 600.000 iteraciones y una sal aleatoria por contraseña. Apps Script conserva en Sheets un verificador HMAC con una clave privada (`AUTH_PEPPER`) alojada en sus propiedades. No guarda contraseñas en texto plano ni la clave derivada enviada al acceder. Esa clave derivada equivale a una credencial: solo se transmite por HTTPS, nunca en una URL. Las sesiones se validan y revocan en el servidor; ninguna clave privada va al frontend. El código utiliza APIs nativas del navegador y de Apps Script, sin un proveedor de autenticación externo.

`docs/VALIDACION.md` documenta las pruebas y sus límites. La prueba real de Google/Pages está pendiente de la instalación en las cuentas del propietario. Esto es control de caja, bancos y resultado operativo; no emite facturas electrónicas ni declaraciones fiscales; la depreciación es gerencial, la conciliación se registra manualmente y el intercambio con el CRM es mediante archivo, sin sincronización automática.

## 11. Solución de problemas

| Situación | Revisión |
|---|---|
| Completa la URL de Apps Script | Introduce la URL `/exec` en `site/config.js` y publica de nuevo |
| Usuario o contraseña incorrectos | Confirma el correo identificador, su estado activo y la contraseña propia del sistema; restablécela si procede |
| Debes cambiar la contraseña inicial | Completa el formulario de cambio antes de abrir reportes |
| Demasiadas solicitudes | Los intentos de acceso por usuario se limitan durante 15 minutos; espera antes de reintentar |
| La sesión expiró / acceso revocado | Inicia sesión otra vez; verifica cambios de rol, sucursal, estado o contraseña |
| Falta AUTH_PEPPER | Restaura la propiedad privada del mismo proyecto; no la reemplaces arbitrariamente si ya existen contraseñas |
| Respuesta HTML / no válida | Revisa `/exec`, acceso “Cualquier persona”, ejecución como propietario y versión implementada |
| Error al generar credencial | Abre el generador en HTTPS o mediante localhost con un navegador actualizado |
| El mes está cerrado | El administrador debe reabrirlo con motivo antes de corregir |
| La importación requiere sucursal vacía | Importa antes de agregar aperturas; si estabas probando, usa un libro nuevo |
| Garantía insuficiente | Revisa referencia, fecha, saldo anterior y operaciones posteriores |

Referencias de implementación: [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web), [Content Service](https://developers.google.com/apps-script/guides/content), [Properties Service](https://developers.google.com/apps-script/guides/properties), [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) y [GitHub Pages Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
