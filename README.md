# Sabor Caleño SGO · Pruebas locales en Develop

Esta guía levanta FastAPI, React y MySQL en un equipo de desarrollo con Windows y PowerShell.

| Componente   | Carpeta     | URL local                    |
| ------------ | ----------- | ---------------------------- |
| API FastAPI  | `Backend/`  | `http://127.0.0.1:8000`      |
| Swagger      | `Backend/`  | `http://127.0.0.1:8000/docs` |
| SGO Customer | `Frontend-Customer/` | `http://127.0.0.1:5173`      |
| SGO Management | `Frontend-Management/` | `http://127.0.0.1:5174` |

## Requisitos

- Python con soporte para `venv`.
- Node.js compatible con Vite y npm. Para la versión instalada en este proyecto, usa Node 20.19 o posterior dentro de la serie 20, o Node 22.12 o posterior.
- MySQL local, por ejemplo el servicio MySQL de XAMPP.
- La rama `Develop` activa y las carpetas `Backend`, `Frontend-Customer` y `Frontend-Management` en la raíz.

```powershell
git branch --show-current
Test-Path ".\Backend\app\main.py"
Test-Path ".\Frontend-Customer\package.json"
Test-Path ".\Frontend-Customer\src\api\apiClient.js"
```

La salida esperada es `Develop` y tres valores `True`.

## Terminal 1 · Backend

Enciende MySQL en XAMPP. Desde la raíz del repositorio:

```powershell
cd .\Backend

if (-not (Test-Path ".\.env")) { Copy-Item ".\.env.example" ".\.env" }
if (-not (Test-Path ".\.venv\Scripts\python.exe")) { python -m venv .venv }

.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Edita `Backend/.env` con los datos de tu base local. Sustituye `USUARIO` y `CLAVE` por tus valores locales.

```dotenv
APP_ENV=development
DATABASE_URL=mysql+pymysql://USUARIO:CLAVE@127.0.0.1:3306/sabor_caleno_sgo_end
CORS_ORIGINS=http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:5174,http://localhost:5174
PASSWORD_RESET_URL=http://127.0.0.1:5173/reset-password
```

Si la base de desarrollo ya existe, puedes consultar su revisión de Alembic:

```powershell
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic heads
```

Para preparar una base MySQL **vacía de pruebas**, crea primero la base en MySQL, apunta `DATABASE_URL` a ella y ejecuta:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m scripts.seed_pedidos
.\.venv\Scripts\python.exe -m scripts.seed_platos
.\.venv\Scripts\python.exe -m scripts.seed_datos_pedidos
```

Levanta FastAPI y deja esa terminal abierta:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## Terminal 2 · Frontend

Abre una segunda terminal en la raíz del repositorio:

```powershell
(Invoke-RestMethod "http://127.0.0.1:8000/health").status
(Invoke-RestMethod "http://127.0.0.1:8000/health/db").database
cd .\Frontend-Customer
```

Los resultados esperados son `ok` y `connected`. `health/db` devuelve HTTP 200 incluso si la base está desconectada, así que revisa el valor de `database`.

Crea `Frontend-Customer/.env.local` al lado de `package.json`:

```dotenv
VITE_API_URL=http://127.0.0.1:8000/api/v1
VITE_PLATOS_LOCAL={}
```

El mapa vacío sirve para empezar con autenticación y perfil. Si `package.json` aún carece de Axios, ejecuta `npm install axios` una vez para actualizar las dependencias y el lockfile. Después instala, compila y arranca:

```powershell
npm ci
npm run build
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Abre `http://127.0.0.1:5173`. Reinicia Vite cuando cambies `.env.local`.

## Pruebas funcionales

En el navegador, usa **F12 → Red** y filtra por `/api/v1`.

| Prueba               | Resultado esperado                                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Registrar un cliente | `POST /api/v1/auth/register` devuelve `201` y abre Menú.                                                                           |
| Iniciar sesión      | `POST /api/v1/auth/login` devuelve `200`.                                                                                          |
| Consultar menú      | `GET /api/v1/productos` devuelve `200` y los 21 platos cargados por `seed_platos`.                                                 |
| Consultar perfil     | `GET /api/v1/auth/me` devuelve `200` y muestra los datos de la cuenta.                                                             |
| Editar perfil        | Guarda una dirección. `PUT /api/v1/auth/me` devuelve `200` y el dato queda guardado al recargar.                                   |
| Consultar pedidos    | `GET /api/v1/pedidos` devuelve `200`. Una cuenta nueva muestra su historial vacío.                                                 |
| Crear reserva        | Abre `/reservas`, elige una mesa y una fecha futura. `POST /api/v1/reservas/` devuelve `201` y la reserva aparece en el historial. |
| Cerrar sesión        | `POST /api/v1/auth/logout` devuelve `204`. Volver a Perfil lleva a Login.                                                          |

### Probar un pedido real

Consulta un plato del menú en tu MySQL de pruebas:

```sql
SELECT idPlato, nombre, precio, disponible
FROM plato
WHERE nombre = 'Sancocho de Gallina';
```

Si `disponible` es `1`, configura `VITE_PLATOS_LOCAL` con el `idPlato` y el precio de **tu consulta**. Por ejemplo, si tu resultado fue `2` y `22000`:

```dotenv
VITE_PLATOS_LOCAL={"Sancocho de Gallina":{"id_plato":2,"precio":22000}}
```

Reinicia Vite, agrega ese plato al carrito y confirma. El checkout admite un solo tipo de plato y entre 1 y 50 unidades. `POST /api/v1/pedidos/domicilio` debe devolver `201` y mostrar el pedido pendiente en el historial. Desde allí puedes cancelarlo mientras esté pendiente.

### Pruebas automatizadas

Desde `Backend/`, con la venv preparada:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

Desde `Frontend-Customer/`, con las dependencias instaladas:

```powershell
npm run build
```

## Errores comunes

| Síntoma                                    | Qué comprobar                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `npm` muestra `ENOENT` para `package.json` | Ejecuta el comando desde `Frontend-Customer/`.                                                                                 |
| `/health/db` devuelve `disconnected`       | Revisa que MySQL esté encendido y que `Backend/.env` apunte a la base correcta.                                       |
| El navegador muestra un error CORS         | Comprueba que la URL de Vite esté en `CORS_ORIGINS` y reinicia FastAPI si cambiaste el `.env`.                        |
| La petición va al puerto `3000`            | Revisa `VITE_API_URL` y comprueba que `Frontend-Customer/src/services/Auth.js` use el cliente Axios de `src/api/apiClient.js`. |
| El backend devuelve `401`                  | Inicia sesión de nuevo con una cuenta de pruebas.                                                                     |

Mantén `Develop` activa durante las pruebas. Antes de cambiar de rama, detén ambos servidores con `Ctrl+C`. La opción **Limpieza completa** de Git Branch Manager usa `git stash --all`, por lo que también guarda y retira archivos ignorados de la carpeta seleccionada.


## Terminal 3 · SGO Management

Abre una terminal en la raíz. El backend de la terminal 1 atiende las dos aplicaciones. Añade el origen de Management al `CORS_ORIGINS` de tu `Backend/.env` existente y reinicia FastAPI si editaste ese archivo.

```powershell
cd .\Frontend-Management
if (-not (Test-Path ".\.env.local")) { Copy-Item ".\.env.example" ".\.env.local" }
npm ci
npm run build
npm run dev
```

Abre [SGO Management local](http://127.0.0.1:5174). Usa cuentas de personal de la base de prueba. Puedes crear la primera cuenta con `python -m scripts.create_super_admin` desde Backend y después crear meseros, cocineros, cajeros o administradores desde **Usuarios**.

| Flujo | Rol | Verificación esperada |
| --- | --- | --- |
| Autenticación | Personal activo | `POST /api/v1/auth/login` devuelve 200 y muestra los módulos del rol. Una cuenta cliente no entra al panel. |
| Pedido presencial | Mesero | `POST /api/v1/pedidos/local` devuelve 201. Para Mesa elige una mesa libre y un plato disponible. |
| Cocina | Cocinero, administrador | `GET /api/v1/pedidos/pendientes` devuelve la cola. `PATCH /api/v1/pedidos/{id}/status` permite transiciones válidas. |
| Mesas y reservas | Personal | Consulta el estado en ambos módulos y cámbialo. Administración también puede crear, editar y eliminar mesas según las reglas de FastAPI. |
| Catálogo | Personal | `GET /api/v1/productos` y `GET /api/v1/categorias` cargan el menú y los filtros. |
| Usuarios | Administrador | `GET /api/v1/auth/users` lista cuentas y `POST /api/v1/auth/users` crea personal. |
| Pedido a domicilio | Cliente desde Customer | `POST /api/v1/pedidos/domicilio` devuelve 201 y Cocina ve el pedido pendiente. |

Inventario, reportes y cobros quedan pendientes de sus contratos de API. El catálogo actual es de consulta.

El archivo privado de conexión se guarda en `Backend/.env`. Si tu copia local todavía lo tiene en el índice, usa `git rm --cached -- Backend/.env` para conservar el archivo de trabajo y retirarlo del seguimiento.
