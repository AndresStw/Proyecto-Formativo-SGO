# Documentación técnica de Sabor Caleño SGO

Organicé `Develop` en dos aplicaciones React y una API FastAPI. Uso Customer para la experiencia del cliente y Management para la operación interna. Las dos aplicaciones comparten el logo, el favicon y la paleta de Sabor Caleño. Cada una mantiene su propio router, sus pantallas y su sesión en el navegador.

React llama por HTTP a `/api/v1`. FastAPI valida los datos con Pydantic, consulta el usuario y su sesión, y ejecuta las reglas del servicio correspondiente. Los repositorios usan SQLAlchemy para leer y escribir en MySQL. Alembic guarda el historial del esquema y los scripts de carga preparan datos de prueba. En el [README](README.md) dejé la instalación y los comandos para ejecutar los tres procesos.

## Qué ve cada usuario

| Rol | Rutas de Management | Operaciones |
| --- | --- | --- |
| `SUPER_ADMIN`, `ADMIN` | `/admin`, `/pedidos`, `/mesas`, `/reservas`, `/catalogo`, `/inventario`, `/menu-diario`, `/metodos-pago`, `/usuarios`, `/reportes`, `/auditoria` | Tablero, administración de la operación, gestión del catálogo, reportes y accesos. |
| `MESERO` | `/`, `/pedidos`, `/mesas`, `/reservas`, `/catalogo` | Registra pedidos presenciales, consulta sus pedidos listos y atiende mesas y reservas. |
| `COCINERO` | `/`, `/pedidos`, `/catalogo` | Consulta la cola de cocina, el catálogo y actualiza la preparación. |
| `CAJERO` | `/`, `/caja` | Consulta pedidos listos o entregados por cobrar, registra pagos y cierra la caja del día. |
| `CLIENTE` | Acceso por Customer | Registro, perfil, menú, pedidos a domicilio y reservas. |

Uso la misma definición de módulos para el menú y para el router de Management. Una ruta fuera del alcance del usuario redirige al resumen. FastAPI sigue comprobando el rol y la sesión en cada operación protegida. Customer usa `localStorage` para su sesión y Management usa una clave propia de `sessionStorage`. Management verifica `GET /auth/me` al recargar y cierra la sesión local si la API responde `401`.

El PDF de épicas define la administración para `ADMIN`. La aplicación también concede ese acceso a `SUPER_ADMIN` según la jerarquía de FastAPI. Para proteger la trazabilidad, desactivo cuentas sin borrar sus relaciones de pedidos y accesos. Reservo la gestión de las demás cuentas administrativas al superadministrador y mantengo protegida su propia cuenta. La facturación electrónica y la pasarela bancaria están fuera de EP-03. Los roles de gerente y personal de inventario son ejemplos de la propuesta de arquitectura. Inventario queda bajo administración.

Registré los criterios comprobados y pendientes en la [matriz de aceptación](MATRIZ-ACEPTACION-SGO.md).

## Cómo conecté los flujos

- **Pedidos.** Customer envía `POST /pedidos/domicilio` y el mesero usa `POST /pedidos/local`. Cocina abre `GET /pedidos/pendientes` y actualiza la preparación con `PATCH /pedidos/{id}/status`. El historial de Customer consume `GET /pedidos` y refleja los cambios al recargar.
- **Caja.** Mesero y cajero consultan `GET /pedidos/listos` con el alcance de su rol. En Caja confirmo el importe y el método antes de enviar `POST /pedidos/{id}/pagar`. La API calcula el total, guarda la venta y cambia el pedido a `Pagado`. Cierro la caja del día desde su reporte. Una vez cerrada, FastAPI bloquea nuevos cobros para el mismo día operativo.
- **Administración.** `/admin/dashboard` calcula ventas del día, pedidos activos y reservas vigentes. Consulto reportes diarios y mensuales sobre la tabla de ventas. Muestro alertas del inventario compartido y guardo la trazabilidad de accesos en las sesiones. El catálogo permite crear y editar categorías y platos, además de inactivar platos conservando las relaciones históricas.
- **Menú y cobros.** Publico una selección de platos para una fecha de Cali y Customer pide el menú vigente. Si no publiqué una selección, Customer consulta el catálogo general. Los métodos de pago activos alimentan checkout, pedidos presenciales y Caja. Cada guardado de un pago valida el método en el servidor.
- **Actualizaciones de pedidos.** Management recibe cambios por SSE desde `GET /pedidos/eventos`. La API revalida el rol y la vigencia de la sesión y devuelve los estados visibles para esa cuenta. Muestro avisos y contadores para mesero y cajero.
- **Reservas y mesas.** Customer usa `GET /mesas/`, `POST /reservas/` y su historial privado. En Management consulto el historial general y actualizo el estado. Administración puede crear, editar y eliminar mesas según las restricciones de la API.
- **Inventario.** Consulto `/inventario/insumos`, `/inventario/alertas` y `/inventario/movimientos`. Al guardar una entrada, salida o ajuste, la API actualiza el stock y el historial juntos. Un ajuste fija la nueva existencia total. La alerta aparece cuando la existencia iguala o baja del mínimo. Las rutas de activación y desactivación están disponibles en Swagger.
- **Marca y pantallas pequeñas.** Centralicé la paleta en `brand.css`. Management usa navegación superior, controles táctiles y tablas con desplazamiento horizontal dentro de su área. El layout empresarial se concentra en el trabajo del personal.
- **Prototipos anteriores.** Conservo `db.json` y las pantallas antiguas de cocina y administración en Customer como referencia. Las operaciones integradas usan la API. El chat conserva su comportamiento local.

## Inventario de archivos

Incluí los archivos versionados de esta rama y los de esta entrega. Las rutas de cada tabla son relativas a su carpeta. Los entornos privados, dependencias instaladas y compilaciones se generan localmente.

### Raíz

| Archivo | Función |
| --- | --- |
| `.gitignore` | Excluye entornos privados, dependencias, compilaciones y cachés. |
| `Actualizar-SGO.ps1` | Trae deltas de las ramas originales de Backend y Customer, valida los parches y registra sus bases en la configuración local de Git. |
| `DOCUMENTACION-SGO.md` | Describe la arquitectura, los permisos, los flujos y este inventario. |
| `MATRIZ-ACEPTACION-SGO.md` | Cruza los criterios de Documentation con la implementación y las evidencias. |
| `README.md` | Guía de instalación, arranque en tres terminales y pruebas en Develop. |

### Backend

| Archivo | Función |
| --- | --- |
| `.env.example` | Variables de ejemplo para MySQL, JWT, CORS y restablecimiento. |
| `alembic.ini` | Ubicación y configuración del historial de migraciones. |
| `app/__init__.py` | Construye FastAPI, instala CORS y registra los routers. |
| `app/api/__init__.py` | Declara el paquete Python `api`. |
| `app/api/dependencies.py` | Valida JWT y sesión persistida, resuelve al usuario y exige el rol autorizado. |
| `app/api/health.py` | Responde las verificaciones de API y de conexión con SELECT 1. |
| `app/api/v1/auth.py` | Publica registro, ingreso, perfil, cuentas de personal, cierre y restablecimiento. |
| `app/api/v1/endpoints/__init__.py` | Declara el paquete Python `endpoints`. |
| `app/api/v1/endpoints/administracion.py` | Expone tablero, reportes, auditoría, menú diario y gestión de métodos de pago. |
| `app/api/v1/endpoints/caja.py` | Expone el reporte y el cierre de caja diario para cajeros. |
| `app/api/v1/endpoints/catalogo.py` | Sirve productos y categorías con parámetros de búsqueda, filtro y orden. |
| `app/api/v1/endpoints/eventos.py` | Transmite por SSE los estados visibles según la sesión y el rol. |
| `app/api/v1/endpoints/inventario.py` | Expone insumos, alertas y movimientos a administración. |
| `app/api/v1/endpoints/mesa.py` | Expone consulta, creación, actualización, estado y baja de mesas. |
| `app/api/v1/endpoints/pedido.py` | Expone pedidos presenciales, domicilios, historial, cola, listos, estados y cobro. |
| `app/api/v1/endpoints/reservas.py` | Expone creación, historiales y cambios de estado de reserva. |
| `app/api/v1/router.py` | Agrupa los routers bajo /api/v1. |
| `app/core/__init__.py` | Declara el paquete Python `core`. |
| `app/core/config.py` | Lee .env y variables del proceso y valida la configuración. |
| `app/core/exceptions.py` | Define las excepciones compartidas de la aplicación. |
| `app/core/horario.py` | Fija America/Bogota como zona operativa. |
| `app/core/security.py` | Genera y verifica hashes de contraseña y determina cuándo actualizarlos. |
| `app/domain/catalogo.py` | Normaliza nombres y claves de categorías. |
| `app/domain/enums/__init__.py` | Declara el paquete Python `enums`. |
| `app/domain/enums/pedidos.py` | Enumera modalidades, estados y métodos de pago. |
| `app/domain/enums/user_role.py` | Define los roles que el backend reconoce. |
| `app/infrastructure/__init__.py` | Declara el paquete Python `infrastructure`. |
| `app/infrastructure/database/__init__.py` | Declara el paquete Python `database`. |
| `app/infrastructure/database/auth_base.py` | Registra modelos de autenticación en la metadata compartida. |
| `app/infrastructure/database/base.py` | Define la base declarativa de SQLAlchemy. |
| `app/infrastructure/database/connection.py` | Proporciona el motor y un contexto transaccional usado por health. |
| `app/infrastructure/database/session.py` | Construye las sesiones de la API y la dependencia get_db. |
| `app/main.py` | Expone la instancia ASGI que arranco con Uvicorn. |
| `app/models/__init__.py` | Importa los modelos para registrar tablas y relaciones ORM. |
| `app/models/caja.py` | Persiste el estado compartido de la caja para cada día. |
| `app/models/catalogos.py` | Mapea categoría, modalidad, estado, métodos de pago y menú diario. |
| `app/models/inventario.py` | Mapea inventario, insumos, recetas, detalles y movimientos. |
| `app/models/mesa.py` | Mapea las mesas, su capacidad, estado y asignación. |
| `app/models/password_reset_token.py` | Persiste tokens de recuperación y su vencimiento. |
| `app/models/pedido.py` | Mapea pedidos, detalles y ventas. |
| `app/models/plato.py` | Mapea el plato servido por el catálogo y referenciado en pedidos. |
| `app/models/reservas.py` | Mapea reservas de cliente, mesa, horario y estado. |
| `app/models/user.py` | Mapea identidad, perfil, contraseña protegida y rol. |
| `app/models/user_session.py` | Persiste sesiones, actividad y revocación. |
| `app/repositories/__init__.py` | Declara el paquete Python `repositories`. |
| `app/repositories/catalogo.py` | Consulta platos y categorías con filtros de catálogo y selección del día. |
| `app/repositories/inventario.py` | Consulta y guarda inventario, insumos y movimientos. |
| `app/repositories/mesa.py` | Consulta y guarda mesas y valida referencias disponibles. |
| `app/repositories/pedidos.py` | Carga relaciones del pedido, filtra colas y consulta la venta asociada. |
| `app/repositories/reservas.py` | Consulta disponibilidad e historiales y persiste reservas. |
| `app/schemas/__init__.py` | Declara el paquete Python `schemas`. |
| `app/schemas/auth.py` | Valida las solicitudes y las respuestas de autenticación y de perfil. |
| `app/schemas/catalogo.py` | Da forma a las respuestas de producto y categoría. |
| `app/schemas/email.py` | Define la validación reutilizable de direcciones de correo. |
| `app/schemas/inventario.py` | Valida cantidades, tipos de movimiento y datos de insumos. |
| `app/schemas/mesa.py` | Define los cuerpos de alta, edición, estado y respuesta de mesa. |
| `app/schemas/pedidos.py` | Define cuerpos de pedidos, cambios de estado, pagos y respuestas. |
| `app/schemas/reservas.py` | Valida el alta y los estados de reserva. |
| `app/schemas/user.py` | Expone datos seguros del perfil de usuario. |
| `app/services/administracion.py` | Calcula métricas, ventas por período y alertas reales del tablero. |
| `app/services/auth_service.py` | Implementa acceso, registro, JWT, sesiones y recuperación. |
| `app/services/caja.py` | Serializa cobros y cierre de caja sobre una fila diaria. |
| `app/services/catalogo.py` | Aplica filtros y adapta los datos de catálogo a su contrato. |
| `app/services/inventario.py` | Calcula existencias y guarda el movimiento en la misma transacción. |
| `app/services/mesa.py` | Aplica las reglas para crear, modificar o liberar mesas. |
| `app/services/pedidos.py` | Aplica roles, transiciones y reglas de creación y cobro. |
| `app/services/reservas.py` | Valida horario, capacidad, disponibilidad y transiciones de reserva. |
| `migrations/README` | Nota base del entorno de Alembic. |
| `migrations/env.py` | Conecta Alembic a la URL configurada y a la metadata. |
| `migrations/script.py.mako` | Plantilla de archivos de migración nuevos. |
| `migrations/versions/22d405242756_agregar_fecha_creacion_a_reservas.py` | Añade fecha de creación a reservas. |
| `migrations/versions/2ebdd9c3c1be_agregar_estado_activo_a_insumos.py` | Añade la marca de activo para insumos. |
| `migrations/versions/310a4d7768b8_actualizar_stock_por_insumo_correccion_.py` | Migra el stock general a existencias y mínimo por insumo. |
| `migrations/versions/58ef9aca587d_crear_movimientos_de_inventario.py` | Crea la tabla de movimientos de inventario. |
| `migrations/versions/5ab8d1a04c72_integrar_catalogo_inventario.py` | Une ambos historiales de migración en una sola revisión final. |
| `migrations/versions/84b4b07429c2_crear_usuarios_y_sesiones.py` | Crea las tablas iniciales de autenticación. |
| `migrations/versions/b3f1c8a2d904_pedido_mesero_usuario_nullable.py` | Permite pedidos con mesero o usuario según la modalidad. |
| `migrations/versions/c6d2a41ab938_administracion_menu_y_pagos.py` | Añade disponibilidad de pagos, publicaciones diarias y cierre de caja. |
| `migrations/versions/c7d9e1f3a5b6_pedido_usuario_metodo_pago_direccion.py` | Añade usuario, pago y dirección del pedido. |
| `migrations/versions/c9a7d2e84110_ep01_auth_fields_and_password_resets.py` | Amplía el perfil y añade tokens de recuperación. |
| `migrations/versions/e09827dd3b4d_create_business_tables.py` | Crea el esquema de negocio inicial. |
| `migrations/versions/e5f6a7b8c9d0_ep02_catalogo_campos_plato.py` | Amplía los platos para el catálogo público. |
| `requirements.txt` | Dependencias Python de la API, ORM, seguridad y pruebas. |
| `scripts/__init__.py` | Declara el paquete Python `scripts`. |
| `scripts/create_super_admin.py` | Crea por terminal la primera cuenta SUPER_ADMIN. |
| `scripts/menuData.json` | Fuente de datos que carga el catálogo de prueba. |
| `scripts/seed_datos_pedidos.py` | Carga cuentas, platos y mesas para probar pedidos. |
| `scripts/seed_inventario.py` | Inicializa inventario compartido e insumos de prueba. |
| `scripts/seed_pedidos.py` | Carga modalidades, estados y medios de pago. |
| `scripts/seed_platos.py` | Inserta o actualiza categorías y platos del menú de prueba. |
| `tests/__init__.py` | Declara el paquete Python `tests`. |
| `tests/conftest.py` | Crea una base SQLite temporal y sustituye la sesión de API. |
| `tests/test_administracion_api.py` | Verifica criterios de EP-05 y el cobro y cierre reales de EP-06. |
| `tests/test_auth_api.py` | Comprueba registro, acceso, sesiones, perfiles y recuperación. |
| `tests/test_catalogo_api.py` | Verifica categorías, búsquedas, filtros y orden. |
| `tests/test_health.py` | Verifica las respuestas de salud y de conexión. |
| `tests/test_pedidos_api.py` | Comprueba el alta, el historial, las reglas de pedidos y el alcance de listos por rol. |

### SGO Customer

| Archivo | Función |
| --- | --- |
| `.gitignore` | Excluye artefactos de desarrollo de Customer. |
| `.oxlintrc.json` | Fija reglas de análisis estático de JavaScript y React. |
| `ARQUITECTURA-FRONTEND.md` | Registra la arquitectura de Customer de una etapa anterior. |
| `DEPLOYD.md` | Contiene notas históricas de publicación del frontend. |
| `Log.txt` | Conserva un registro histórico de trabajo. |
| `README.md` | Describe la aplicación Customer y su estructura. |
| `db.json` | Contiene datos simulados del prototipo con JSON Server. |
| `index.html` | Entrega el documento inicial y el favicon público. |
| `package-lock.json` | Fija las dependencias resueltas para npm ci. |
| `package.json` | Declara dependencias y comandos de Vite, lint y servidor simulado. |
| `public/favicon.svg` | Proporciona el icono del navegador que también usa Management. |
| `public/icons.svg` | Contiene recursos SVG públicos. |
| `src/App.css` | Conserva estilos generales de la aplicación. |
| `src/App.jsx` | Define rutas públicas, rutas protegidas y estructura con encabezado y pie. |
| `src/Components/CarruselPedidos.jsx` | Pagina tarjetas de pedidos según el espacio y abre su detalle. |
| `src/Components/CartItem.jsx` | Representa un producto del carrito y sus controles de cantidad. |
| `src/Components/Footer.jsx` | Muestra el pie de página de Customer. |
| `src/Components/Header.jsx` | Muestra navegación, sesión y acceso al carrito. |
| `src/Components/MenuCard.jsx` | Representa un plato con precio y acceso al carrito. |
| `src/Components/ProtectedRoute.jsx` | Exige una sesión antes de renderizar páginas privadas. |
| `src/Components/ThemeSelector.jsx` | Aplica opciones de tema de Customer. |
| `src/Components/menuData.js` | Conserva platos y referencias a imágenes del menú local. |
| `src/api/apiClient.js` | Configura Axios, añade el bearer en solicitudes autenticadas y administra expiraciones. |
| `src/assets/CSS/GlobalStyle.md` | Documenta las convenciones CSS de Customer. |
| `src/assets/CSS/brand.css` | Define paleta, tipografía, radios y sombras compartidos por las dos aplicaciones. |
| `src/assets/CSS/carrito.css` | Estilos de la página de carrito. |
| `src/assets/CSS/carrusel-pedidos.css` | Estilos del carrusel del historial. |
| `src/assets/CSS/cart-item.css` | Estilos de las filas del carrito. |
| `src/assets/CSS/chatpedido.css` | Estilos de la interfaz de chat. |
| `src/assets/CSS/cocinero.css` | Estilos de la pantalla anterior de cocina. |
| `src/assets/CSS/dashboard.css` | Estilos del panel administrativo anterior. |
| `src/assets/CSS/footer.css` | Estilos del pie de página. |
| `src/assets/CSS/global.css` | Importa la marca y aplica utilidades, reset y navegación de Customer. |
| `src/assets/CSS/globalColor.css` | Aplica variantes de color del selector de tema de Customer. |
| `src/assets/CSS/inicio.css` | Estilos de portada y secciones públicas. |
| `src/assets/CSS/login.css` | Estilos de la tarjeta de acceso de Customer. |
| `src/assets/CSS/menu-card.css` | Estilos de las tarjetas de platos. |
| `src/assets/CSS/menu.css` | Estilos del menú, la búsqueda y los filtros. |
| `src/assets/CSS/nosotros.css` | Estilos de la página institucional. |
| `src/assets/CSS/pedidos.css` | Estilos de historial y detalle de pedido. |
| `src/assets/CSS/perfil.css` | Estilos del perfil de cliente. |
| `src/assets/CSS/placing-order.css` | Estilos del formulario de checkout. |
| `src/assets/CSS/registro.css` | Estilos del formulario de registro. |
| `src/assets/CSS/theme-selector.css` | Estilos del control de temas. |
| `src/assets/Img/Bebida/champus-valluno-modified.png` | Imagen de champús valluno del menú. |
| `src/assets/Img/Bebida/lulada-individual-modified.png` | Imagen de lulada individual del menú. |
| `src/assets/Img/Desayunos/Arepapanela-modified.png` | Imagen de arepa con panela del menú. |
| `src/assets/Img/Desayunos/Changua-modified.png` | Imagen de changua del menú. |
| `src/assets/Img/Desayunos/chocolate-campesino.png` | Imagen de chocolate campesino del menú. |
| `src/assets/Img/Desayunos/pandebonos-modified.png` | Imagen de pandebonos del menú. |
| `src/assets/Img/Desayunos/pasabocas-calenos-modified.png` | Imagen de pasabocas caleños del menú. |
| `src/assets/Img/caldos/Changua.jpg` | Imagen de changua del menú. |
| `src/assets/Img/caldos/ajiaco.png` | Imagen de ajiaco del menú. |
| `src/assets/Img/caldos/mondongo-modified.png` | Imagen de mondongo del menú. |
| `src/assets/Img/caldos/sancocho-gallina-modified.png` | Imagen de sancocho de gallina del menú. |
| `src/assets/Img/caldos/sancocho-pescado-modified.png` | Imagen de sancocho de pescado del menú. |
| `src/assets/Img/fondo/5b4d1147-df41-4853-83ca-91076d580e62.png` | Imagen de fondo del conjunto de recursos de Customer. |
| `src/assets/Img/fondo/76958051-9681-4a87-9f62-83b165508835.png` | Imagen de fondo del conjunto de recursos de Customer. |
| `src/assets/Img/fondo/78a7399b-81db-41ae-922c-13f380d8e654.png` | Imagen de fondo del conjunto de recursos de Customer. |
| `src/assets/Img/fondo/8df2eb8f-ca5a-40b6-a452-8432aacf835a.png` | Imagen de fondo del conjunto de recursos de Customer. |
| `src/assets/Img/fondo/Cali.jpg` | Foto de Cali para las secciones informativas. |
| `src/assets/Img/fondo/Mesas.jpg` | Foto de mesas para el diseño de Customer. |
| `src/assets/Img/fondo/aa54c5cd-36c8-4576-8f3e-91229ac40e92.png` | Imagen de fondo del conjunto de recursos de Customer. |
| `src/assets/Img/fondo/footer.jpg` | Imagen de fondo del pie de Customer. |
| `src/assets/Img/fondo/picsvg_download.svg` | Gráfico SVG de apoyo para fondos. |
| `src/assets/Img/fondo/vista.jpg` | Foto de ambiente del restaurante. |
| `src/assets/Img/logos/Logo1.png` | Variante de marca usada en Customer. |
| `src/assets/Img/logos/logo.png` | Logo principal que comparten las dos aplicaciones. |
| `src/assets/Img/logos/logo.svg` | Versión vectorial del logo de Customer. |
| `src/assets/Img/platos/Mojarra-frita-modified.png` | Imagen de mojarra frita del menú. |
| `src/assets/Img/platos/arroz-atollado-modified.png` | Imagen de arroz atollado del menú. |
| `src/assets/Img/platos/carne-bistec-modified.png` | Imagen de bistec del menú. |
| `src/assets/Img/platos/cazuela-mariscos-modified.png` | Imagen de cazuela de mariscos del menú. |
| `src/assets/Img/platos/chuleta-almuerzo-modified.png` | Imagen de chuleta para almuerzo del menú. |
| `src/assets/Img/platos/chuleta-valluna-modified.png` | Imagen de chuleta valluna del menú. |
| `src/assets/Img/platos/costillas-guayaba-modified.png` | Imagen de costillas con guayaba del menú. |
| `src/assets/Img/platos/pasta-casera.png` | Imagen de pasta casera del menú. |
| `src/assets/Img/platos/sobrebarriga-hogao-modified.png` | Imagen de sobrebarriga con hogao del menú. |
| `src/index.css` | Define estilos base de la página. |
| `src/main.jsx` | Monta React e importa estilos compartidos y dependencias CSS. |
| `src/pages/Carrito.jsx` | Administra el carrito local y pasa al checkout. |
| `src/pages/ChatPedido.jsx` | Presenta el prototipo de conversación del pedido con estado en el navegador. |
| `src/pages/Cocinero.jsx` | Conserva la pantalla anterior de cocina fuera del router de Customer. |
| `src/pages/DashboardAdmin.jsx` | Conserva la pantalla anterior de administración fuera del router de Customer. |
| `src/pages/Inicio.jsx` | Muestra la portada pública y sus accesos. |
| `src/pages/Login.jsx` | Envía credenciales y dirige al usuario autenticado. |
| `src/pages/Menu.jsx` | Carga, filtra y muestra el menú publicado por la API. |
| `src/pages/Nosotros.jsx` | Presenta la información del restaurante. |
| `src/pages/Pedidos.jsx` | Consulta el historial, despliega detalles y ofrece cancelar pedidos pendientes. |
| `src/pages/Perfil.jsx` | Consulta y edita los datos de la cuenta autenticada. |
| `src/pages/PlacingOrder.jsx` | Valida el carrito y registra el pedido a domicilio en FastAPI. |
| `src/pages/RecuperarClave.jsx` | Solicita o confirma el restablecimiento de contraseña. |
| `src/pages/Registro.jsx` | Registra un cliente mediante la API de autenticación. |
| `src/pages/Reservas.jsx` | Consulta mesas e historial y registra una reserva. |
| `src/services/Auth.js` | Encapsula login, registro, perfil, cierre y recuperación. |
| `src/services/catalogo.js` | Solicita productos y categorías y mantiene una caché por ID. |
| `src/services/pedidos.js` | Adapta el historial al carrusel y conecta creación y cancelación de pedidos. |
| `src/services/reservas.js` | Consulta mesas e historial del cliente y envía reservas. |
| `src/utils/imagenes.js` | Resuelve las referencias del catálogo a imágenes de Vite con respaldo. |
| `vite.config.js` | Configura el plugin React para Vite. |

### SGO Management

| Archivo | Función |
| --- | --- |
| `.env.example` | Contiene el valor de muestra de VITE_API_URL. |
| `.gitignore` | Excluye el entorno local, dependencias y compilaciones. |
| `index.html` | Contiene el documento raíz de Management. |
| `package-lock.json` | Fija el árbol de dependencias instalado con npm ci. |
| `package.json` | Declara React, Router, Axios, iconos y comandos de Vite. |
| `src/admin.jsx` | Implementa tablero, cuentas, catálogo, inventario, reportes, accesos, menú diario y pagos. |
| `src/api.js` | Configura Axios, separa la sesión empresarial y concentra permisos y formatos. |
| `src/main.jsx` | Monta la aplicación, restaura la sesión, arma la navegación por rol y protege las rutas. |
| `src/pages.jsx` | Implementa el resumen del personal, pedidos, mesas, reservas y Caja. |
| `src/realtime.jsx` | Conecta SSE, actualiza las vistas operativas y anuncia pedidos listos según el rol. |
| `src/styles.css` | Aplica la marca compartida al acceso, navegación, paneles y diseños para escritorio y móvil. |
| `src/ui.jsx` | Concentra consultas, acciones, tablas, insignias y mensajes reutilizables. |
| `vite.config.js` | Configura React y permite que el servidor Vite lea los recursos de marca en Customer. |
