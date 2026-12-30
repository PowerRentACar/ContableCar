# Power Rent a Car — V6.1 Rendimiento

Actualización de V6.0, sin cambios de esquema ni nuevas pestañas. Conserva los datos, permisos, cuatro sucursales, numeración, garantías, reservas, flota, diarios y funciones de gestión existentes. No cambia la derivación de contraseña PBKDF2 ni las validaciones de negocio. Las integraciones externas y el inventario CRM mantienen el alcance de V6.0.

## Instalación sobre V6.0

1. Realiza un respaldo del libro de Sheets, de los archivos de Apps Script y del repositorio ContableCar. Conserva la URL exacta `/exec` de `site/config.js` y las propiedades privadas `SHEETS_ID`, `AUTH_PEPPER` y `ADMIN_EMAIL`.
2. Reemplaza TODO el contenido de `Code.gs`, `Ledger.gs` y `Operations.gs` en el proyecto existente `Contabilidad_Power`. No añadas el código al final. `Auth.gs`, `Reports.gs` y `appsscript.json` no cambian. Si no estás seguro de las versiones, reemplaza los seis archivos completos con los incluidos en `apps-script/`, uno por uno y con el nombre correspondiente. No crees archivos duplicados.
3. Guarda los archivos. Si V6 ya está instalada y funcionando, no es necesario ejecutar `setup`: no cambia el esquema. Si la instalación V6 no se completó, ejecuta `setup` como propietario siguiendo el manual anterior y las propiedades existentes.
4. Implementar > Administrar implementaciones > Editar (lápiz) > Nueva versión > Implementar. Mantén ejecución como propietario, los permisos de acceso previos y la URL `/exec` existente.
5. Edita `site/config.js` en el paquete con tu URL `/exec` original. Sustituye los archivos del repositorio con el contenido de `PUBLICAR_EN_GITHUB`. Incluye `site/read-cache.js` y `.github/workflows/pages.yml`; nunca publiques `DATOS_PRIVADOS_NO_SUBIR` ni `historico_privado`. No publiques una configuración vacía.
6. Commit y push a `main`. Comprueba Actions. Cuando Pages esté publicado, recarga con Ctrl+Shift+R o Cmd+Shift+R. Inicia sesión con tu usuario actual.

## Qué se optimizó

- Inicio de sesión: si el cliente solicita el resumen inicial, el servidor lo devuelve junto con el usuario autorizado, el token y los catálogos. En el flujo normal pasan de tres a dos solicitudes (parámetros de contraseña y login con resumen). Si el cálculo falla, el login se mantiene y la interfaz solicita el resumen por separado. Un usuario con cambio obligatorio de contraseña no recibe información contable anticipada.
- Consultas de reportes, diario, gestión, flota, reservas y catálogos: caché de memoria del navegador de 15 segundos, acotada a diez respuestas por sesión, agrupando solicitudes idénticas en vuelo. No hay localStorage ni caché persistente. No se almacenan descargas de adjuntos, listados de usuarios, auditoría ni credenciales. Se invalida antes y después de operaciones POST y al entrar o salir. El botón **Actualizar datos** fuerza una nueva consulta. Los cambios realizados desde otro equipo pueden no verse durante esos 15 segundos al volver a una consulta; usa ese botón para verificar el estado actual.
- Gestión avanzada: índices de aplicaciones, kilometraje, activos, contratos y placas; cálculo acumulado de saldos de arqueos, en vez de recalcular el diario completo por cada arqueo, contrato o vehículo. Los importes siguen expresados en centavos enteros.
- Resumen: conserva solo las seis filas recientes durante el cálculo, evitando ordenar y transportar todas las filas. Totales y garantías siguen incluyendo el historial completo. En el registro de un arqueo, se calculan totales sin materializar sus movimientos de detalle.
- Guardado: menos consultas de última fila; actualización de la caché de filas dentro de la solicitud después del `flush` exitoso, índices de versiones reutilizados y cálculo del historial efectivo solo cuando lo requiere la validación. El bloqueo del servidor y la escritura confirmada se mantienen para no comprometer la consistencia ni la idempotencia.
- Formato monetario reutilizado en el navegador. Los filtros de movimientos y la paginación continúan operando localmente.

## Prueba de aceptación en producción

En el mismo navegador, medir con DevTools > Network (activar Preserve log) desde que se envía el login hasta que se visualiza el resumen. Verificar dos solicitudes API en el flujo normal; cada solicitud puede incluir una redirección de Google. Entrar a Gestión, cambiar entre módulos que comparten los mismos filtros y volver dentro de 15 s; verificar que una lectura idéntica no vuelva a consultar la API. Pulsar Actualizar datos y verificar una solicitud nueva. Probar un movimiento de prueba autorizado en un libro de pruebas, verificar que aparezca inmediatamente después de guardar, y comprobar que los saldos, garantías y libro diario cuadren. Probar con usuario de sucursal que no pueda consultar otras sucursales. Comparar tiempos en condiciones equivalentes (misma red, datos y período), incluyendo el primer acceso en frío. El tiempo de bloqueo, la red y el arranque de Apps Script pueden seguir afectando la latencia.

## Validación local

Node 22.16.0: 63/63 pruebas aprobadas con el histórico privado de Latacunga presente temporalmente fuera de los archivos públicos. Verificación del motor compartido, sintaxis y separación de datos correcta. La ejecución pública de GitHub Actions omite dos pruebas privadas por diseño (61 ejecutadas). Los dobles de Apps Script simulan los servicios: no se midió el tiempo de respuesta de Google Sheets, no se realizó una implementación en cuentas reales ni una prueba integral de navegador. No se garantiza un porcentaje de aceleración en producción. No se alteraron las condiciones de autenticación, roles, cierre de períodos ni comprobación de idempotencia.
