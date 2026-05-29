"use server";
import { executeQuery } from "@/src/lib/db";
import { revalidatePath } from "next/cache";

/**
 * 🛠️ GENERADOR DE TIEMPO OFICIAL - MATT BOLIVIA
 * Fuerza la zona horaria a La Paz para evitar desfasajes con Oracle (UTC).
 */
const obtenerFechaBolivia = () => {
  const ahora = new Date();
  const opciones: Intl.DateTimeFormatOptions = {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  };

  const formatter = new Intl.DateTimeFormat('en-GB', opciones);
  const partes = formatter.formatToParts(ahora);
  const d: { [key: string]: string } = {};
  partes.forEach(({ type, value }) => { d[type] = value; });

  return `${d.year}-${d.month}-${d.day} ${d.hour}:${d.minute}:${d.second}`;
};

export async function buscarStockSede(idSucursal: string, termino: string) {
  try {
    const sql = `
      SELECT m.id_modelo, m.nombre, m.precio, s.cantidad
      FROM modelo m
      JOIN stock s ON m.id_modelo = s.id_modelo
      WHERE s.id_sucursal = :1 
      AND s.cantidad > 0
      AND UPPER(m.nombre) LIKE UPPER(:2)
    `;
    return await executeQuery(sql, [Number(idSucursal), `%${termino}%`]);
  } catch (error) {
    console.error("Error al buscar stock:", error);
    return [];
  }
}

export async function registrarVentaManual(datos: {
  sedeId: number,
  items: any[],
  total: number,
  metodoPago: string
}) {
  try {
    const { sedeId, items, total, metodoPago } = datos;
    
    // 🔥 1. Obtenemos la hora real en Bolivia
    const ahoraBolivia = obtenerFechaBolivia();
    
    // 2. Cabecera Venta (Inyectamos la hora forzada)
    await executeQuery(
      `INSERT INTO venta (id_sucursal, total, metodo_pago, id_cliente, id_empleado, id_producto, cantidad, fecha) 
       VALUES (:1, :2, :3, 1, 1, :4, :5, TO_DATE(:6, 'YYYY-MM-DD HH24:MI:SS'))`, 
      [sedeId, total, metodoPago, items[0].id_producto, items.length, ahoraBolivia]
    );

    // 3. Obtener el ID de la venta recién creada
    const resId = await executeQuery("SELECT MAX(id_venta) as ID FROM venta", []);
    const idVenta = Number((resId[0] as any).ID);

    // 4. Procesar detalle, stock y movimiento
    for (const item of items) {
      // Registrar detalle
      await executeQuery(
        "INSERT INTO detalle_venta (id_venta, id_modelo, cantidad, precio) VALUES (:1, :2, :3, :4)",
        [idVenta, item.id_modelo, item.cantidad, item.precio]
      );
      
      // 🔥 AL HACER ESTE UPDATE, EL TRIGGER DE ORACLE REGISTRA LA SALIDA AL KARDEX AUTOMÁTICAMENTE
      await executeQuery(
        "UPDATE stock SET cantidad = cantidad - :1 WHERE id_modelo = :2 AND id_sucursal = :3",
        [item.cantidad, item.id_modelo, sedeId]
      );
    }

    // Revalidar ruta para actualizar el dashboard
    revalidatePath("/admin/ventas");
    
    return { success: true, idVenta };
  } catch (err) {
    console.error("Error crítico en proceso de venta:", err);
    return { success: false, error: "Error interno en la base de datos." };
  }
}