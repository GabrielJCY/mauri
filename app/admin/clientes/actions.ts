"use server";

import { executeQuery } from "@/src/lib/db"; // Actualizado a la nueva función
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";

/**
 * --- GUARDAR / ACTUALIZAR CLIENTE ---
 * Maneja tanto la creación como la edición, incluyendo el hash de contraseña.
 */
export async function saveCliente(formData: FormData) {
  const id_cliente = formData.get("id_cliente") as string;
  const nombre = formData.get("nombre") as string;
  const apellido = formData.get("apellido") as string;
  const correo = formData.get("correo") as string;
  const telefono = formData.get("telefono") as string;
  const password = formData.get("password") as string;

  try {
    if (id_cliente) {
      // --- LÓGICA DE ACTUALIZACIÓN ---
      if (password && password.length > 0) {
        // Si el admin escribió una nueva contraseña, la hasheamos
        const salt = await bcrypt.genSalt(10);
        const hashed = await bcrypt.hash(password, salt);
        // CORREGIDO PARA ORACLE: Marcadores numéricos
        await executeQuery(
          `UPDATE cliente SET nombre=:1, apellido=:2, correo=:3, telefono=:4, password=:5 WHERE id_cliente=:6`,
          [nombre, apellido, correo, telefono, hashed, id_cliente]
        );
      } else {
        // Si no hay contraseña nueva, actualizamos solo los datos básicos
        await executeQuery(
          `UPDATE cliente SET nombre=:1, apellido=:2, correo=:3, telefono=:4 WHERE id_cliente=:5`,
          [nombre, apellido, correo, telefono, id_cliente]
        );
      }
    } else {
      // --- LÓGICA DE CREACIÓN ---
      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash(password, salt);
      // CORREGIDO PARA ORACLE: Marcadores numéricos
      await executeQuery(
        `INSERT INTO cliente (nombre, apellido, correo, telefono, password) VALUES (:1, :2, :3, :4, :5)`,
        [nombre, apellido, correo, telefono, hashed]
      );
    }

    // INVALIDACIÓN DE CACHÉ:
    // Forzamos la actualización de la ruta específica y del layout global
    revalidatePath("/admin/clientes");
    revalidatePath("/", "layout"); 

    return { success: true };
  } catch (error) {
    console.error("Error al guardar cliente:", error);
    return { success: false, message: "Error en la base de datos al guardar." };
  }
}

/**
 * --- ELIMINAR CLIENTE (CON PROTECCIÓN CONTABLE) ---
 */
export async function deleteCliente(id_cliente: number) {
  try {
    // 1. VERIFICACIÓN DE VENTAS: Consultamos la tabla de ventas
    // CORREGIDO PARA ORACLE: Alias con comillas dobles y marcador :1
    const checkVentas = (await executeQuery(
      `SELECT COUNT(*) AS "total" FROM venta WHERE id_cliente = :1`,
      [id_cliente]
    )) as any[];

    // CORREGIDO PARA ORACLE: Acceso directo al array, sin .rows
    const totalVentas = Number(checkVentas[0]?.total || 0);

    // Si tiene ventas, bloqueamos el borrado para mantener integridad referencial
    if (totalVentas > 0) {
      return { 
        success: false, 
        message: `ACCIÓN DENEGADA: El cliente tiene ${totalVentas} venta(s) registrada(s). No se puede eliminar para no romper el historial contable de Matt Bolivia.` 
      };
    }

    // 2. LIMPIEZA DE DATOS SECUNDARIOS (Cascada manual)
    // Borramos datos que no afectan la contabilidad (likes y reseñas)
    await executeQuery(`DELETE FROM like_producto WHERE id_cliente = :1`, [id_cliente]);
    await executeQuery(`DELETE FROM resena WHERE id_cliente = :1`, [id_cliente]);
    
    // 3. BORRADO FINAL
    await executeQuery(`DELETE FROM cliente WHERE id_cliente = :1`, [id_cliente]);
    
    // INVALIDACIÓN DE CACHÉ:
    revalidatePath("/admin/clientes");
    revalidatePath("/", "layout");

    return { success: true };

  } catch (error: any) {
    console.error("Error al eliminar cliente:", error);
    
    // CORREGIDO PARA ORACLE: Validación con ORA-02292 para Foreign Keys
    if (error.message?.includes('FOREIGN KEY') || error.message?.includes('ORA-02292')) {
      return { 
        success: false, 
        message: "No se puede eliminar: Existen registros vinculados que impiden el borrado por seguridad de datos." 
      };
    }

    return { 
      success: false, 
      message: "Error inesperado: No se pudo procesar la eliminación." 
    };
  }
}