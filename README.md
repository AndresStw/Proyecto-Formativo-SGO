# Sabor Caleño SGO · Desarrollo local

En `Develop` ejecuto dos aplicaciones React con una API FastAPI y una base MySQL compartida.

| Servicio       | Carpeta                | URL                        |
| -------------- | ---------------------- | -------------------------- |
| FastAPI        | `Backend/`             | http://127.0.0.1:8000/docs |
| SGO Customer   | `Frontend-Customer/`   | http://127.0.0.1:5173      |
| SGO Management | `Frontend-Management/` | http://127.0.0.1:5174      |

La [documentación técnica](DOCUMENTACION-SGO.md) explica los permisos, la integración y la función de cada archivo. La [matriz de aceptación](MATRIZ-ACEPTACION-SGO.md) cruza la implementación con los criterios de la rama `Documentation`.

## Preparación

En Windows uso Git, PowerShell, Python 3.12, Node.js compatible con Vite 8 y un servidor MySQL 8 local. Vite 8 admite Node.js 20.19 o posterior dentro de la serie 20, o Node.js 22.12 o posterior.

Desde la raíz del repositorio compruebo que estoy en `Develop` y que las tres aplicaciones están presentes.

```powershell
git branch --show-current
Test-Path .\Backend\app\main.py
Test-Path .\Frontend-Customer\package.json
Test-Path .\Frontend-Management\package.json
```

Espero ver `Develop` y tres valores `True`. Conservo los dos frontends en la misma raíz porque Management comparte el logo, el favicon y la paleta de Customer.

## Terminal 1 · FastAPI y MySQL

Inicio MySQL y verifico que exista mi base de pruebas. Desde la raíz preparo el entorno del backend.

```powershell
cd .\Backend
if (-not (Test-Path ".\.env")) { Copy-Item ".\.env.example" ".\.env" }
if (-not (Test-Path ".\.venv\Scripts\python.exe")) { python -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Configuro mi conexión en `Backend/.env`. Sustituyo el usuario, la contraseña y el nombre de la base por los de mi entorno. Si la contraseña contiene caracteres reservados como `@`, los codifico para la URL de conexión.

```dotenv
APP_ENV=development
DATABASE_URL=mysql+pymysql://USUARIO:CLAVE@127.0.0.1:3306/sabor_caleno_sgo_end
CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:5174,http://localhost:5174
PASSWORD_RESET_URL=http://127.0.0.1:5173/reset-password
```

### Migrar la base de pruebas

Si la base ya existe, consulto su revisión de Alembic y respaldo los datos que quiero conservar.

```powershell
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic heads
```

En esta entrega, la revisión `c6d2a41ab938` agrega el menú diario, la disponibilidad de métodos de pago y el cierre de caja. En una base vacía o que ya siga el historial de Alembic, aplico las migraciones pendientes.

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

Si MySQL ya tiene tablas y `alembic current` sale vacío, reviso el historial de esa base antes de ejecutar el upgrade.

### Preparar una base vacía

Una vez migrada mi base de pruebas, cargo los datos desde `Backend/`.

```powershell
.\.venv\Scripts\python.exe -m scripts.seed_pedidos
.\.venv\Scripts\python.exe -m scripts.seed_platos
.\.venv\Scripts\python.exe -m scripts.seed_datos_pedidos
.\.venv\Scripts\python.exe -m scripts.create_super_admin
.\.venv\Scripts\python.exe -m scripts.seed_inventario
```

`create_super_admin` pide los datos y la contraseña en la terminal. Si ya tengo un `ADMIN` o `SUPER_ADMIN` activo, puedo inicializar el inventario con esa cuenta existente.

### Arrancar FastAPI

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Dejo esta terminal abierta.

## Terminal 2 · SGO Customer

Abro una terminal en la raíz del repositorio. Compruebo la API y su conexión a MySQL.

```powershell
(Invoke-RestMethod "http://127.0.0.1:8000/health").status
(Invoke-RestMethod "http://127.0.0.1:8000/health/db").database
cd .\Frontend-Customer
```

Espero `ok` y `connected`. `/health/db` responde con HTTP 200 también cuando la base está desconectada, así que reviso el valor de `database`.

Creo o edito `Frontend-Customer/.env.local` junto a `package.json`.

```dotenv
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_MANAGEMENT_URL=http://127.0.0.1:5174
```

```powershell
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Abro [SGO Customer](http://127.0.0.1:5173) con una cuenta de cliente. El catálogo de FastAPI provee el ID y el precio de cada plato para el checkout. `VITE_PLATOS_LOCAL` es un respaldo opcional para entradas del menú anterior que aún carezcan de un ID de la API.

## Terminal 3 · SGO Management

Abro otra terminal en la raíz.

```powershell
cd .\Frontend-Management
if (-not (Test-Path ".\.env.local")) { Copy-Item ".\.env.example" ".\.env.local" }
npm ci
npm run dev
```

En `Frontend-Management/.env.local` verifico que `VITE_API_URL=http://127.0.0.1:8000/api/v1`. Abro [SGO Management](http://127.0.0.1:5174) con una cuenta de personal. Desde **Usuarios**, un administrador puede crear accesos de prueba para los demás roles. Si cambio la configuración de entorno, reinicio el proceso correspondiente.

## Si faltan datos de prueba

Con FastAPI corriendo, abro otra terminal en la raíz y entro a `Backend`. Ejecuto solo el comando del dato que falta y uso la misma configuración de base que Uvicorn.

```powershell
cd .\Backend
```

| Qué falta                                        | Comando desde `Backend/`                                     | Resultado                                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Modalidades, estados o métodos de pago iniciales | `& .\.venv\Scripts\python.exe -m scripts.seed_pedidos`       | Completa el catálogo de pedidos. Si un método ya existe y está inactivo, lo activo desde **Métodos de pago**.               |
| Categorías y platos de ejemplo                   | `& .\.venv\Scripts\python.exe -m scripts.seed_platos`        | Carga el menú base y actualiza los platos que coincidan por nombre con `scripts/menuData.json`.                             |
| Cuentas, mesas y algunos platos de prueba        | `& .\.venv\Scripts\python.exe -m scripts.seed_datos_pedidos` | Crea datos de ejemplo para pedidos y reservas. También puedo crear cuentas de personal desde **Usuarios**.                  |
| Primera cuenta de superadministración            | `& .\.venv\Scripts\python.exe -m scripts.create_super_admin` | Pide los datos de la cuenta si aún no existe un `SUPER_ADMIN`.                                                              |
| Inventario compartido                            | `& .\.venv\Scripts\python.exe -m scripts.seed_inventario`    | Crea el inventario y agrega los insumos iniciales que falten, con existencia cero. Conserva las existencias ya registradas. |

### Inventario compartido

Si Management muestra **No existe el inventario compartido del restaurante**, compruebo que exista un `ADMIN` o `SUPER_ADMIN` activo en la base de pruebas. Desde `Backend/` ejecuto:

```powershell
.\.venv\Scripts\python.exe -m scripts.seed_inventario
```

Espero el mensaje **Carga del inventario finalizada**. Vuelvo a **Inventario → Actualizar** y compruebo que se habilite **Nuevo insumo**. Si el mensaje continúa, verifico que el script y Uvicorn estén conectados a la misma base MySQL.

## Pruebas de integración

Abro **F12 → Red** y filtro por `/api/v1`. Para comprobar los avisos en tiempo real, mantengo Cocina y Caja abiertas en pestañas distintas con sus cuentas correspondientes.

| Flujo                  | Verificación                                                                                                                                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cuenta de cliente      | Registro una cuenta, inicio sesión y guardo una dirección en el perfil. La dirección sigue visible al recargar.                                                                                                                                                                            |
| Pedido desde Customer  | Agrego un tipo de plato y entre 1 y 50 unidades. Confirmo el pedido a domicilio. `POST /pedidos/domicilio` devuelve `201` y el historial muestra `Pendiente`.                                                                                                                              |
| Cocina                 | Con `COCINERO`, paso el pedido a `En preparación`. Desde esa pestaña, pulso **Marcar listo**.                                                                                                                                                                                              |
| Caja                   | Con `CAJERO`, compruebo que el pedido listo aparezca sin recargar. Cobro con un método activo. El pedido sale de la cola, Customer muestra `Pagado` al recargar y el reporte suma la venta. Dejo el cierre de caja para el final, porque bloquea los cobros restantes del día en esa base. |
| Administración         | Ingreso con `ADMIN` o `SUPER_ADMIN` y abro `/admin`. Reviso las ventas, los pedidos activos, las reservas y las alertas. En **Reportes** consulto los cobros del día y del mes.                                                                                                            |
| Catálogo y menú diario | Creo una categoría y un plato, los verifico en Customer y publico una selección desde **Menú diario**. Al inactivar un plato, queda fuera de las opciones disponibles para pedido.                                                                                                         |
| Métodos y usuarios     | Agrego o desactivo un método y reviso las opciones en checkout. Edito una cuenta de prueba y la desactivo para comprobar que pierde su sesión. En **Accesos** verifico los inicios de sesión.                                                                                              |
| Servicio de mesa       | Con `MESERO`, registro un pedido presencial. En **Pedidos → Listos** veo los pedidos listos de mi cuenta.                                                                                                                                                                                  |
| Reservas y mesas       | Creo una reserva futura desde Customer. Con mesero o administración la consulto y confirmo en Management. Administración también puede crear y editar mesas.                                                                                                                               |
| Inventario             | Creo un insumo con existencia `5` y mínimo `3`. Registro una salida de `3` y compruebo que queden `2` unidades y aparezca la alerta. Registro una entrada de `2` y verifico que queden `4` unidades, desaparezca la alerta y se vean ambos movimientos en el historial.                    |
| Permisos y cierre      | Compruebo que Cliente carece de acceso a Management. Con Mesero abro `/inventario` y verifico la redirección al resumen. Al cerrar sesión, el token revocado devuelve `401` al consultar `/auth/me`.                                                                                       |

### Pruebas automatizadas y compilación

Desde la raíz ejecuto las pruebas del backend en su carpeta. La suite usa SQLite temporal y mantiene separada la base MySQL de las pruebas manuales.

```powershell
Push-Location .\Backend
try {
    .\.venv\Scripts\python.exe -m pytest -q
} finally {
    Pop-Location
}
```

Con las dependencias instaladas, compilo ambos frontends desde la raíz.

```powershell
npm --prefix .\Frontend-Customer run build
npm --prefix .\Frontend-Management run build
```

## Actualización y errores comunes

`git pull --ff-only origin Develop` incorpora commits publicados en la rama. `Actualizar-SGO.ps1` sincroniza cambios de las ramas de origen de Backend y Customer hacia sus carpetas de integración **si la base configurada coincide**. Los cambios a Management se incorporan directamente en `Develop`. Si el script indica que un parche no aplica, reviso `git status`, el archivo indicado y la base antes de reintentar.

| Síntoma                       | Qué reviso                                                                |
| ----------------------------- | ------------------------------------------------------------------------- |
| `ENOENT` al ejecutar npm      | Verifico que esté en la carpeta del frontend con su `package.json`.       |
| `database: disconnected`      | Reviso MySQL, el puerto y `DATABASE_URL` en `Backend/.env`.               |
| Error CORS                    | Comparo el origen exacto de Vite con `CORS_ORIGINS` y reinicio FastAPI.   |
| `401` o `403`                 | Compruebo que la sesión siga activa y que el rol tenga permiso.           |
| Inventario compartido ausente | Sigo el [procedimiento de inventario compartido](#inventario-compartido). |

Los archivos `.env` y `.env.local` son privados y están ignorados por Git. Antes de usar Git Branch Manager detengo los tres procesos con `Ctrl+C`. Si la opción de limpieza usa `git stash --all`, también puede guardar y retirar archivos ignorados.

### Prevenir errores de CORS en SGO Management

Si FastAPI registra `OPTIONS /api/v1/auth/login` con estado `400`, el navegador bloqueó el inicio de sesión antes de enviar las credenciales. `http://localhost:5174` y `http://127.0.0.1:5174` cuentan como orígenes distintos.

En desarrollo uso el proxy de Vite. Management envía las peticiones a `/api/v1` en su propio puerto `5174` y Vite las reenvía a FastAPI en el puerto `8000`.

1. En `Frontend-Management/vite.config.js`, agrego esta línea dentro del bloque `server` existente:

   ```js
   proxy: { "/api/v1": "http://127.0.0.1:8000" },
   ```

2. En `Frontend-Management/src/api.js`, configuro la URL base dentro de `axios.create`:

   ```js
   baseURL: import.meta.env.VITE_API_URL ||
     (import.meta.env.DEV ? "/api/v1" : "http://127.0.0.1:8000/api/v1"),
   ```

3. En `Frontend-Management/.env.local`, guardo la ruta relativa y reinicio Vite con `npm run dev`:

   ```dotenv
   VITE_API_URL=/api/v1
   ```

Con FastAPI y Vite corriendo, inicio sesión con una cuenta de personal y verifico en **F12 → Red** que el `POST` a `http://localhost:5174/api/v1/auth/login` devuelve `200`. [Abrir SGO Management](http://localhost:5174/)

Para las peticiones que van directamente a FastAPI, mantengo estos orígenes en `Backend/.env` junto con cualquier otro origen que use. Si cambio la lista, reinicio FastAPI.

```dotenv
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174
```

# Otro error conocido + Solución

![alt text](image.png)
mkdir "C:\ProgramData\MySQL\MySQL Server 8.0\Uploads"
net start MySQL80
