"use server";

import { executeQuery } from "@/src/lib/db"; // Actualizado al import correcto de tu proyecto
import { revalidatePath } from "next/cache";

/**
 * 1. REGISTRAR INTENCIÓN (Público)
 * Eliminamos el envío manual de fecha para que Oracle use su 
 * DEFAULT CURRENT_TIMESTAMP / SYSDATE de forma natural.
 */
export async function registrarIntencionPedido(id_cliente: number, id_producto: number) {
  try {
    // 🔥 MIGRADO A ORACLE: Uso de :1, :2 en lugar de ?
    await executeQuery(
      "INSERT INTO pedido (id_cliente, id_producto, estado) VALUES (:1, :2, 'pendiente')",
      [id_cliente, id_producto]
    );
    
    revalidatePath("/admin/pedidos");
    revalidatePath("/admin/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Error al registrar intención de pedido:", error);
    return { success: false };
  }
}

/**
 * 2. ACTUALIZAR ESTADO Y SELECCIONAR MODELO (Admin)
 */
export async function actualizarEstadoPedido(
  id_pedido: number, 
  nuevoEstado: string, 
  id_modelo_seleccionado?: number 
) {
  try {
    const estadoLimpio = nuevoEstado.toLowerCase();

    if (estadoLimpio === 'entregado' && id_modelo_seleccionado) {
      // A. Restamos del stock
      await executeQuery(
        "UPDATE stock SET cantidad = cantidad - 1 WHERE id_modelo = :1 AND cantidad > 0",
        [id_modelo_seleccionado]
      );

      // B. Obtenemos el precio (FETCH FIRST 1 ROWS ONLY para Oracle)
      const modeloRes = await executeQuery(
        "SELECT precio FROM modelo WHERE id_modelo = :1 FETCH FIRST 1 ROWS ONLY",
        [id_modelo_seleccionado]
      ) as any[];
      
      // Protección de Oracle (mayúsculas o minúsculas)
      const precioVenta = modeloRes[0] ? (modeloRes[0].PRECIO || modeloRes[0].precio || 0) : 0;

      // C. Insertamos detalle
      await executeQuery(
        "INSERT INTO detalle_pedido (id_pedido, id_modelo, cantidad, precio) VALUES (:1, :2, 1, :3)",
        [id_pedido, id_modelo_seleccionado, precioVenta]
      );

      // D. Vinculamos modelo al pedido
      try {
        await executeQuery(
          "UPDATE pedido SET id_modelo = :1 WHERE id_pedido = :2",
          [id_modelo_seleccionado, id_pedido]
        );
      } catch (e) {
        console.log("Nota: Columna id_modelo no existe o ya vinculada.");
      }
    }

    // E. Actualizamos estado final
    await executeQuery(
      "UPDATE pedido SET estado = :1 WHERE id_pedido = :2",
      [estadoLimpio, id_pedido]
    );

    revalidatePath("/admin/pedidos");
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/ventas"); 
    
    return { success: true };
  } catch (error) {
    console.error("Error al actualizar estado:", error);
    return { success: false };
  }
}

/**
 * 3. REGISTRAR PAGO (Admin)
 * Usamos la fecha por defecto de Oracle para consistencia.
 */
export async function registrarPagoPedido(
  id_pedido: number, 
  monto: number, 
  metodo: 'QR' | 'Efectivo'
) {
  try {
    // Insertamos pago dejando que la DB ponga la fecha
    await executeQuery(
      "INSERT INTO pago (id_pedido, monto, metodo_pago, estado) VALUES (:1, :2, :3, 'completado')",
      [id_pedido, monto, metodo]
    );

    // Confirmamos el pedido
    await executeQuery(
      "UPDATE pedido SET estado = 'confirmado' WHERE id_pedido = :1 AND estado = 'pendiente'",
      [id_pedido]
    );

    revalidatePath("/admin/pedidos");
    revalidatePath("/admin/dashboard");
    return { success: true };
  } catch (error) {
    console.error("Error al registrar pago:", error);
    return { success: false };
  }
}