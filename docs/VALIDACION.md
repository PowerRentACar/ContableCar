# Validación — 2 de diciembre de 2026

Versión 3.0: únicamente Sheets, Apps Script y GitHub Pages.

## Resultado local

36 pruebas automáticas aprobadas con Node 24.22.3, usando el motor real de cálculo y dobles de los servicios Apps Script. Cero fallos; las 36 se ejecutaron incluyendo el histórico privado. El repositorio público omite dos pruebas del histórico porque no debe contener esos datos.

Se verificaron la sintaxis del frontend y los archivos Apps Script, el manifiesto de permisos, los recursos locales, la ausencia de proveedores externos y la igualdad del motor de cálculo usado por frontend y backend. No hay dependencias npm de producción. El manifiesto pide únicamente acceso a hojas de cálculo.

Cobertura:

- 774 movimientos y dos aperturas; siete cierres mensuales conciliados al centavo.
- General igual a las cuatro sucursales, incluidas las vacías; Bancos y Efectivo como únicos grupos.
- Separación por sucursal en el servidor; permisos de operador, consulta y administrador.
- Contraseñas derivadas con Web Crypto y comparación con PBKDF2 de Node; sal aleatoria y normalización Unicode.
- Inicio de sesión sin contraseña plana en el transporte; verificador protegido con clave privada fuera de Sheets.
- Rechazo uniforme de usuarios desconocidos, inactivos, sin contraseña y claves incorrectas; límites de intentos.
- Cambio obligatorio, verificación de clave actual, restablecimiento y revocación de sesiones anteriores.
- Rechazo de sesiones antiguas o expiradas, cierre de sesión y preservación de al menos un administrador operativo.
- Instalación repetible, eliminación de credencial inicial, migración conservando datos y fallo cerrado si falta la clave privada.
- Respuestas públicas sin verificadores ni secretos; retiro del endpoint de documentos.
- Traspasos, garantías y operaciones retroactivas; cierres/reaperturas; registros e importación sin duplicación por reintento.
- Clasificación sin modificar el dinero histórico; importes y períodos; resumen con fórmulas controladas y protección frente a fórmulas en textos.
- Transporte POST con sobre JSON y errores de aplicación, compatible con el diseño de Content Service.

## Límites de esta validación

No se configuraron las cuentas Google/GitHub, un libro real, una URL /exec ni un repositorio remoto. No se ha comprobado la persistencia real en Google Sheets, la autorización de los permisos Google, las redirecciones/CORS de una implementación real ni la publicación en Pages. Los dobles de prueba no sustituyen esos servicios.

La prueba visual automatizada no pudo completarse: el navegador de pruebas no estaba instalado y el navegador local no pudo iniciarse en el entorno de ejecución. No se afirma validación visual, móvil ni de formularios completos en un navegador real. El README incluye la prueba de aceptación para realizar tras configurar el despliegue.

Los saldos de Bancos/Efectivo del Excel están conciliados. El resultado operativo conserva 73 movimientos por clasificar y se marca provisional; no se inventaron clasificaciones ni saldos de garantías anteriores.
