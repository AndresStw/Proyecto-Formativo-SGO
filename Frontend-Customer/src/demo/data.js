const categorias = [
  { id: 1, categoria: "platos-fuertes", nombre: "Platos fuertes" },
  { id: 2, categoria: "sopas-y-caldos", nombre: "Sopas y caldos" },
  { id: 3, categoria: "bebidas", nombre: "Bebidas" },
  { id: 4, categoria: "entradas", nombre: "Entradas" },
];

const platos = [
  ["Pasta Casera", 20000, 1, "platos/pasta-casera.png", "Pasta de la casa con salsa, hierbas y queso.", 25, 450, 4.3],
  ["Chuleta Valluna", 22000, 1, "platos/chuleta-valluna-modified.png", "Chuleta crujiente con papas y ensalada.", 25, 500, 4.9],
  ["Arroz atollado", 23500, 1, "platos/arroz-atollado-modified.png", "Arroz cremoso con cerdo y verduras.", 30, 560, 4.8],
  ["Ajiaco", 23000, 2, "caldos/ajiaco.png", "Sopa de pollo, papa y mazorca.", 30, 420, 4.7],
  ["Sancocho de gallina", 26000, 2, "caldos/sancocho-gallina-modified.png", "Caldo con gallina, yuca y plátano.", 30, 480, 4.9],
  ["Lulada", 8000, 3, "Bebida/lulada-individual-modified.png", "Bebida fría de lulo con limón.", 10, 120, 4.8],
  ["Champús valluno", 8500, 3, "Bebida/champus-valluno-modified.png", "Bebida de maíz, lulo y piña.", 10, 160, 4.6],
  ["Pandebonos", 7000, 4, "Desayunos/pandebonos-modified.png", "Panecillos de queso recién horneados.", 12, 220, 4.6],
];

export const productos = platos.map(([nombre, precio, id_categoria, imagen, descripcion, minutos, calorias, rating], index) => {
  const { categoria, nombre: nombre_categoria } = categorias.find(({ id }) => id === id_categoria);
  return {
    id: index + 1, nombre, precio, id_categoria, categoria, nombre_categoria,
    imagen, descripcion, calorias, rating, tiempo: minutos + " min", disponible: true,
  };
});

const metodosPago = [
  { id: 1, nombre: "Efectivo", activo: true },
  { id: 2, nombre: "Transferencia", activo: true },
];

const mesas = [
  { id_mesa: 1, numero_mesa: "1", estado: "libre", capacidad: 4, mesero_id_mesero: 4 },
  { id_mesa: 2, numero_mesa: "2", estado: "ocupado", capacidad: 2, mesero_id_mesero: 4 },
  { id_mesa: 3, numero_mesa: "3", estado: "libre", capacidad: 6, mesero_id_mesero: 4 },
  { id_mesa: 4, numero_mesa: "4", estado: "libre", capacidad: 4, mesero_id_mesero: 4 },
];

const insumos = [
  { idInsumo: 1, nombre: "Arroz", unidadMedida: "kg", stockActual: 18, stockMinimo: 6, activo: true },
  { idInsumo: 2, nombre: "Lulo", unidadMedida: "kg", stockActual: 3, stockMinimo: 5, activo: true },
  { idInsumo: 3, nombre: "Papa", unidadMedida: "kg", stockActual: 14, stockMinimo: 4, activo: true },
];

const usuario = (id, first_name, role) => ({
  id, first_name, last_name: "Demo", role, email: role.toLowerCase() + "@sgo.example", is_active: true,
});

export const clientes = {
  customer: usuario(1, "Cliente", "CLIENTE"),
  management: usuario(2, "Administración", "SUPER_ADMIN"),
};

export const fechaDemo = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bogota" }).format(new Date());

export function datosIniciales(app) {
  const fecha = fechaDemo();
  const dateTime = new Date().toISOString();
  const historial = app === "management" ? [
    { id_pedido: 103, id_plato: 1, cantidad: 2, estado: "Pendiente", modalidad: "Mesa", id_mesa: 2, total: 40000 },
    { id_pedido: 102, id_plato: 2, cantidad: 1, estado: "En preparación", modalidad: "Domicilio", total: 22000 },
    { id_pedido: 101, id_plato: 4, cantidad: 1, estado: "Listo", modalidad: "Para llevar", total: 23000 },
  ] : [
    { id_pedido: 101, id_plato: 3, cantidad: 1, estado: "Entregado", modalidad: "Domicilio", total: 23500 },
  ];

  return {
    categorias,
    productos,
    metodosPago,
    mesas,
    insumos,
    movimientos: [
      { idMovimiento: 1, idInsumo: 1, tipoMovimiento: "Entrada", cantidad: 8, fecha: dateTime, observacion: "Movimiento de ejemplo" },
    ],
    cuentas: [clientes.management, usuario(3, "Cocina", "COCINERO"), usuario(4, "Mesero", "MESERO"), usuario(5, "Caja", "CAJERO")],
    accesos: [{ id: 1, usuario_id: 2, correo: clientes.management.email, fecha: dateTime }],
    reservas: [
      { id_reserva: 301, mesa_id_mesa: 3, cliente_id_cliente: 1, fecha, hora: "18:00:00", cantidad_personas: 4, estado: "Pendiente" },
    ],
    pedidos: historial.map((item) => ({
      ...item,
      precio_unitario: item.total / item.cantidad,
      fecha_hora: dateTime,
      metodo_pago: "Efectivo",
    })),
    menu: {},
  };
}
