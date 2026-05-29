"use server";
import { executeQuery } from "@/src/lib/db";
import { revalidatePath } from "next/cache";

export async function asignarStock(
  id_modelo: number, 
  id_sucursal_destino: number, 
  cantidadAMover: number
) {
  try {
    // 0. Reglas de Negocio
    if (Number(id_sucursal_destino) === 4) {
      return { success: false, error: "Operación no permitida: El destino no puede ser el Almacén Central" };
    }

    // 1. Obtener stock del ALMACÉN (ID 4) - 🔥 FUERZA BRUTA: Alias en minúsculas
    const resStockAlmacen = await executeQuery(
      'SELECT id_stock AS "id_stock", cantidad AS "cantidad" FROM stock WHERE id_modelo = :1 AND id_sucursal = 4 FETCH FIRST 1 ROWS ONLY',
      [id_modelo]
    ) as any[];

    // 🔥 FUERZA BRUTA: Alias en minúsculas
    const resModelo = await executeQuery(
      'SELECT stock_admin AS "stock_admin" FROM modelo WHERE id_modelo = :1',
      [id_modelo]
    ) as any[];

    // 🔥 PROTECCIÓN ORACLE EXTREMA: Parseo estricto a entero
    const cantStockRaw = resStockAlmacen.length > 0 ? (resStockAlmacen[0].cantidad ?? resStockAlmacen[0].CANTIDAD) : 0;
    const cantidadEnStock = parseInt(String(cantStockRaw || 0).trim(), 10) || 0;
      
    const cantModRaw = resModelo.length > 0 ? (resModelo[0].stock_admin ?? resModelo[0].STOCK_ADMIN) : 0;
    const cantidadEnModelo = parseInt(String(cantModRaw || 0).trim(), 10) || 0;
    
    const stockDisponible = Math.max(cantidadEnStock, cantidadEnModelo);

    if (stockDisponible < cantidadAMover) {
      return { success: false, error: `Stock insuficiente. Solo hay ${stockDisponible} unidades en Almacén.` };
    }

    // --- INICIO DE ACTUALIZACIÓN DE STOCK ---

    // 2. Descontar del Almacén (ID 4)
    if (resStockAlmacen.length > 0) {
      await executeQuery(
        "UPDATE stock SET cantidad = cantidad - :1 WHERE id_modelo = :2 AND id_sucursal = 4",
        [cantidadAMover, id_modelo]
      );
    } else {
      await executeQuery(
        "INSERT INTO stock (id_modelo, id_sucursal, cantidad) VALUES (:1, 4, :2)",
        [id_modelo, Math.max(0, cantidadEnModelo - cantidadAMover)]
      );
    }

    // Sincronizar espejo en tabla modelo
    await executeQuery(
      "UPDATE modelo SET stock_admin = stock_admin - :1 WHERE id_modelo = :2",
      [cantidadAMover, id_modelo]
    );

    // 3. Asignar a Sede Destino
    await executeQuery(
      `MERGE INTO stock s
       USING (SELECT :1 AS id_modelo, :2 AS id_sucursal, :3 AS cantidad FROM dual) val
       ON (s.id_modelo = val.id_modelo AND s.id_sucursal = val.id_sucursal)
       WHEN MATCHED THEN
         UPDATE SET s.cantidad = s.cantidad + val.cantidad
       WHEN NOT MATCHED THEN
         INSERT (id_modelo, id_sucursal, cantidad) 
         VALUES (val.id_modelo, val.id_sucursal, val.cantidad)`,
      [id_modelo, id_sucursal_destino, cantidadAMover]
    );

    // --- LOGICA DE AUDITORÍA DOBLE (PARA BITÁCORA) ---

    // 🔥 FUERZA BRUTA: Alias en minúsculas
    const resNombreSede = await executeQuery(
      'SELECT nombre_tienda AS "nombre_tienda" FROM sucursal WHERE id_sucursal = :1',
      [id_sucursal_destino]
    ) as any[];
    
    const nombreTienda = resNombreSede.length > 0 
      ? (resNombreSede[0].nombre_tienda || resNombreSede[0].NOMBRE_TIENDA) 
      : `Sucursal ${id_sucursal_destino}`;

    // A. Registro para el ALMACÉN (ID 4): SALIDA
    await executeQuery(
      `INSERT INTO movimiento_inventario (id_modelo, tipo, cantidad, motivo, id_sucursal_origen, id_sucursal_destino) 
       VALUES (:1, 'SALIDA', :2, :3, 4, :4)`,
      [id_modelo, cantidadAMover, `Traspaso: Envío a ${nombreTienda}`, id_sucursal_destino]
    );

    // B. Registro para la SUCURSAL DESTINO (Tumusla/Illampu): ENTRADA
    await executeQuery(
      `INSERT INTO movimiento_inventario (id_modelo, tipo, cantidad, motivo, id_sucursal_origen, id_sucursal_destino) 
       VALUES (:1, 'ENTRADA', :2, :3, 4, :4)`,
      [id_modelo, cantidadAMover, `Traspaso: Recibido de Almacén`, id_sucursal_destino]
    );

    // --- REVALIDACIÓN DE CACHÉ ---
    revalidatePath("/admin/movimientos"); 
    revalidatePath("/admin/stock");
    revalidatePath("/admin/stock/almacen");
    revalidatePath("/admin/stock/tumusla");
    revalidatePath("/admin/stock/illampu");
    revalidatePath("/admin/stock/[sede]", "layout"); 
    revalidatePath("/admin/productos/modelos/[id]", "page"); 
    revalidatePath("/", "layout");
    
    // Rompemos caché de la vendedora
    revalidatePath("/vendedora/2"); 
    revalidatePath("/vendedora/2/stock"); 
    revalidatePath("/vendedora/3"); 
    revalidatePath("/vendedora/3/stock"); 
    revalidatePath("/vendedora/[id]", "layout"); 
    revalidatePath("/vendedora/[id]/stock", "page");
    
    return { success: true };
  } catch (error) {
    console.error("Error crítico en asignarStock:", error);
    return { success: false, error: "Error de base de datos al procesar el traspaso." };
  }
}