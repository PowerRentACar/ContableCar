# Validación realizada — 1 de diciembre de 2026

## Resultado

25 pruebas automáticas aprobadas con Node, usando un simulador de los servicios Apps Script para las rutas y el motor real de cálculo. Sin dependencias npm de producción. Sintaxis de JavaScript, manifiesto, recursos y copia compartida del motor verificados.

Cobertura:

- 774 movimientos y dos aperturas del Excel; siete cierres mensuales conciliados al centavo.
- Bancos y Efectivo como únicos grupos monetarios; fechas, redondeos y límites de importes.
- General igual a la suma de cuatro sucursales, incluidas las que no tienen movimientos.
- Bloqueo de consultas, registros y documentos para una sucursal ajena.
- Operador, consulta, administrador y revocación de sesión ante cambios de acceso.
- Traspasos internos y entre sucursales; conservación del saldo y utilidad.
- Garantías recibidas, devueltas, aplicadas, anuladas y operaciones retroactivas.
- Cierres y reaperturas, incluidos los dos extremos de un traspaso.
- Identificadores idempotentes para registros e importaciones.
- Clasificación histórica sin duplicar saldos.
- Transporte web compatible con el sobre JSON del backend.
- Documentos filtrados y compartidos con lector nominal, sin correo ni enlaces públicos.
- Reutilización del documento cuando falla su asignación de permisos.
- Nombres de sucursal tratados como texto en el resumen de Sheets.

## Comprobaciones pendientes en las cuentas del propietario

La cuenta Google, el proyecto Firebase, la implementación /exec y el repositorio GitHub no se han configurado desde esta sesión. Por ello no se han ejecutado autenticación real, persistencia en Google Sheets, redirecciones/CORS del despliegue, permisos reales de Drive ni publicación en Pages. Los dobles de servicios de las pruebas no equivalen a esos servicios reales.

No se pudo completar una prueba visual en navegador: el navegador remoto no tenía acceso al servidor local de pruebas. Se verificaron la sintaxis y los recursos estáticos, pero no se afirma que haya pasado una prueba visual o de dispositivos móviles.

El README incluye una secuencia de aceptación para realizar al instalar. Los cierres de caja/bancos sí están conciliados con el archivo adjunto; el resultado operativo conserva pendientes explícitos cuando falta clasificación.
