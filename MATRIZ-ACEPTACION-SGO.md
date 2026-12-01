# Matriz de aceptación de Sabor Caleño SGO

@kev Land

Revisé el código de `Develop` en `cb2fddd` y los seis archivos de `Documentation` en `edcde1d`. Tomé los RF y RNF del listado, los criterios resumidos de la matriz de control y las reglas de negocio del documento de épicas. Usé la matriz de endpoints y la propuesta de arquitectura para ubicar responsabilidades. Las rutas de ejemplo de esos dos documentos pueden diferir de los contratos que publica FastAPI en Swagger.

## EP-05 · Administración y reportes

| RF                 | Criterio que comprobé                                                                                                                            | Evidencia local                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| RF-ADM-01 y CA-001 | Al entrar a `/admin`, veo ventas del día, pedidos activos y reservas de hoy. Los totales consultan las ventas persistidas.                       | Chromium y API.                                                                                    |
| RF-ADM-02          | Puedo crear y consultar cuentas, editar datos y desactivar o reactivar cuentas autorizadas. La baja conserva el historial y revoca las sesiones. | API, con pruebas de rol y sesión revocada.                                                         |
| RF-ADM-03 y CA-002 | Creo o edito un plato. Customer lo muestra en su catálogo. La baja lo deja inactivo y el servidor rechaza pedidos que lo incluyan.               | Chromium y API.                                                                                    |
| RF-ADM-04          | Creo o cambio categorías y los filtros de Customer se alimentan de la API.                                                                       | Chromium para alta y filtro. Escritura y consulta por API.                                         |
| RF-ADM-05          | Registro y activo medios. Al desactivarlos desaparecen de las opciones y la API rechaza su uso.                                                  | Chromium y API. Caja y pedidos presenciales consumen el mismo catálogo.                            |
| RF-ADM-06          | Registro, edito y consulto insumos y su existencia. Puedo registrar movimientos.                                                                 | Chromium en el alta y alerta. Validación anterior de entradas y salidas con la API real de prueba. |
| RF-ADM-07          | Selecciono una fecha y el reporte coincide con ventas registradas en el día y el mes.                                                            | API con una venta real de prueba y consulta en Chromium.                                           |
| RF-ADM-08 y CA-003 | El tablero resalta en rojo un insumo en o por debajo del mínimo.                                                                                 | Chromium y API.                                                                                    |
| RF-ADM-09          | Publico una selección por fecha. Customer muestra esa selección el día correspondiente.                                                          | Chromium y API.                                                                                    |
| RF-ADM-10          | Cada ingreso exitoso queda registrado con usuario y fecha en el historial.                                                                       | Chromium y API.                                                                                    |

Una cuenta `ADMIN` puede administrar las cuentas de clientes y del personal operativo. La modificación de otras cuentas administrativas requiere `SUPER_ADMIN`. La eliminación de cuentas y platos es lógica para conservar ventas, pedidos y evidencias de acceso.

## EP-06 · Cocina, mesero y Caja

| RF                 | Cobertura de esta entrega                                                                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-PED-01 y 02     | Cocina usa tarjetas y ve solo pedidos pendientes o en preparación. Las transiciones a preparación y listo se guardan en FastAPI. Probado en Chromium.                         |
| RF-PED-03          | La cola cambia por SSE. Mesero recibe el contador de sus pedidos listos y Caja el de los pedidos cobrables. Aviso de Caja observado en 791 ms en la prueba local de Chromium. |
| RF-PED-04, 05 y 09 | Caja muestra y cobra pedidos listos o entregados sin venta. El servidor rechaza pedidos no cobrables y evita duplicar una venta. Cliente ve `Pagado` en su historial.         |
| RF-PED-06 y 10     | Caja muestra total y cantidad del día de Cali. El cierre bloquea nuevos cobros en ese día. Probado en Chromium y API, con prueba negativa después del cierre.                 |
| RF-PED-07 y 08     | El mesero crea pedidos presenciales y solo puede elegir mesas asignadas. Su consulta utiliza la asignación de mesa y conserva sus pedidos para llevar.                        |

La facturación electrónica y la pasarela bancaria están fuera del alcance descrito en EP-03. El estado de cierre se guarda por restaurante y día. No hay un concepto separado de turno o sede en la versión actual.

## Otras épicas

| Épica y requisitos                       | Cobertura o criterio pendiente                                                                                                                                                                                                                                                               |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EP-01 · RF-AUTH-01 a 04, 06 a 08         | Registro de cliente, acceso, estado, cierre, perfil, creación de personal y rutas protegidas existen. Management lleva administración a `/admin`. Customer lleva clientes a `/menu` y conserva el destino de una ruta protegida cuando corresponde.                                          |
| EP-01 · RF-AUTH-05                       | Backend genera y valida un token temporal. Falta probar una entrega real de correo en el entorno final.                                                                                                                                                                                      |
| EP-02 · RF-CAT-01 a 06                   | Catálogo, imágenes, filtros, orden, búsqueda, disponibilidad y respaldo local existen. Conviene probar los medios remotos, los platos históricos sin imagen o ingredientes estructurados y el catálogo completo en dispositivos reales.                                                      |
| EP-03 · RF-CAR-01 a 04, 06 a 08, 10 a 12 | El carrito permite agregar, modificar, guardar y calcular importes. El checkout y el historial de domicilio funcionan y bloquean platos indisponibles. La API hoy registra un tipo de plato por pedido desde Customer. Queda pendiente conservar una orden con varias líneas en el checkout. |
| EP-03 · RF-CAR-05 y 09                   | Customer registra domicilios. Mesa y Para llevar están en el flujo presencial de Management. Faltan esas modalidades para el cliente y comprobar o terminar la integración del chat simulado con la confirmación real.                                                                       |
| EP-04 · RF-RES-01 a 04                   | Backend y frontends registran reservas, validan fecha y capacidad y consultan historiales. Mesas incluye libre, ocupada y reservada. Queda por validar la liberación tras 15 minutos y la cancelación del cliente con 2 horas de anticipación según EP-04.                                   |
| EP-07 · RF-UX-01 y 02                    | Customer conserva el selector de color en el navegador. Falta extender esa preferencia al panel de personal y verificar contraste WCAG AA para todos los colores.                                                                                                                            |
| EP-07 · RF-UX-03 a 05                    | Management confirma bajas y cierre de caja. Hay indicadores de carga, estado y avisos. Falta verificar confirmaciones destructivas y mensajes en español en todas las vistas y entradas inválidas.                                                                                           |

## Requisitos no funcionales

| RNF         | Evidencia o límite                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RNF-01 y 02 | Logo, favicon y variables compartidos. Probé los paneles entre 320 y 1366 px en las ejecuciones locales. Queda pendiente evaluación de usuarios y accesibilidad completa.                                                                                                |
| RNF-03 y 04 | Compilación de ambos frontends y flujo local comprobado. No medí FCP bajo las condiciones de aceptación, carga concurrente ni disponibilidad del 99 %.                                                                                                                   |
| RNF-05      | JWT con caducidad y sesión revocable. El backend usa Argon2id para nuevos hashes y admite cuentas bcrypt antiguas. El listado exige bcrypt, HTTPS y protección contra fuerza bruta. Esa diferencia de algoritmo y los controles de infraestructura requieren validación. |
| RNF-06      | FastAPI restringe operaciones por rol y conserva la separación de sesiones. La evidencia técnica no certifica el cumplimiento legal de la Ley 1581.                                                                                                                      |
| RNF-07      | Prueba local en Chromium. Faltan pruebas en Android real, Firefox y Safari y verificación en Edge.                                                                                                                                                                       |
| RNF-08 y 09 | Capas de API, servicios, repositorios y componentes con separación de responsabilidades. No hay prueba de integración externa ni de múltiples sedes.                                                                                                                     |
| RNF-10      | Confirmé el cambio de pedidos de Cocina a Caja via SSE en menos de 5 segundos en una prueba local. Falta medir bajo concurrencia, tras un proxy y en el estado de mesas.                                                                                                 |

## Fuentes

- [Listado de RF y RNF](https://github.com/AndresStw/Proyecto-Formativo-SGO/blob/Documentation/Documentation/DOC_LISTADO_RF_RNF_SGO_Cale%C3%B1o.pdf)
- [Épicas y criterios generales](https://github.com/AndresStw/Proyecto-Formativo-SGO/blob/Documentation/Documentation/EP_SGO_SaborCale%C3%B1o.docx.pdf)
- [Control de RF y RNF con criterios resumidos](https://github.com/AndresStw/Proyecto-Formativo-SGO/blob/Documentation/Documentation/DOC_SABOR_CALE%C3%91O_SGO_CONTROL_RF_RNF_GENERAL.pdf)
- [Matriz de endpoints y documentos de arquitectura](https://github.com/AndresStw/Proyecto-Formativo-SGO/tree/Documentation/Documentation)
