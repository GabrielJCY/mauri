"use server";

import { executeQuery } from "@/src/lib/db"; // Actualizado a la nueva función de Oracle
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

/**
 * OBTIENE EMPLEADOS
 * Limpiamos los objetos para que sean "Plain Objects" y Next.js no dé error
 * al pasarlos de Server a Client Components.
 */
export async function getEmpleados() {
  // CORREGIDO PARA ORACLE: Alias con comillas dobles y ejecución directa sin .rows
  const rows = (await executeQuery(`
    SELECT 
      id_empleado AS "id_empleado", 
      nombre AS "nombre", 
      apellido AS "apellido", 
      correo AS "correo", 
      telefono AS "telefono" 
    FROM empleado 
    ORDER BY nombre ASC
  `)) as any[];
  
  // Mapeo manual para asegurar que los datos sean tipos primitivos puros
  return rows.map((row: any) => ({
    id_empleado: Number(row.id_empleado),
    nombre: String(row.nombre || ""),
    apellido: String(row.apellido || ""),
    correo: String(row.correo || ""),
    telefono: String(row.telefono || ""),
  }));
}

/**
 * CREA EMPLEADO
 */
export async function crearEmpleado(formData: FormData) {
  const nombre = formData.get("nombre") as string;
  const apellido = formData.get("apellido") as string;
  const correo = formData.get("correo") as string;
  const telefono = formData.get("telefono") as string;
  const password = formData.get("password") as string;

  const hashedPw = await bcrypt.hash(password, 10);

  // CORREGIDO PARA ORACLE: Marcadores :1, :2...
  await executeQuery(
    `INSERT INTO empleado (nombre, apellido, correo, telefono, password) 
     VALUES (:1, :2, :3, :4, :5)`,
    [nombre, apellido, correo, telefono, hashedPw]
  );

  // INVALIDACIÓN DE CACHÉ TOTAL
  revalidatePath("/admin/empleados");
  revalidatePath("/", "layout"); 
}

/**
 * EDITA EMPLEADO
 * Solo actualiza la contraseña si se proporciona una nueva.
 */
export async function editarEmpleado(formData: FormData) {
  const id_empleado = formData.get("id_empleado") as string;
  const nombre = formData.get("nombre") as string;
  const apellido = formData.get("apellido") as string;
  const correo = formData.get("correo") as string;
  const telefono = formData.get("telefono") as string;
  const password = formData.get("password") as string;

  if (password && password.trim() !== "") {
    const hashedPw = await bcrypt.hash(password, 10);
    // CORREGIDO PARA ORACLE: Marcadores :1, :2...
    await executeQuery(
      `UPDATE empleado 
       SET nombre = :1, apellido = :2, correo = :3, telefono = :4, password = :5 
       WHERE id_empleado = :6`,
      [nombre, apellido, correo, telefono, hashedPw, id_empleado]
    );
  } else {
    // CORREGIDO PARA ORACLE: Marcadores :1, :2...
    await executeQuery(
      `UPDATE empleado 
       SET nombre = :1, apellido = :2, correo = :3, telefono = :4 
       WHERE id_empleado = :5`,
      [nombre, apellido, correo, telefono, id_empleado]
    );
  }

  // INVALIDACIÓN DE CACHÉ TOTAL
  revalidatePath("/admin/empleados");
  revalidatePath("/", "layout");
}

/**
 * ELIMINA EMPLEADO
 * Maneja el error de restricción de llave foránea para proteger la integridad de los datos.
 */
export async function eliminarEmpleado(id: number) {
  try {
    // CORREGIDO PARA ORACLE: Marcador :1
    await executeQuery(`DELETE FROM empleado WHERE id_empleado = :1`, [id]);
    
    // INVALIDACIÓN DE CACHÉ TOTAL
    revalidatePath("/admin/empleados");
    revalidatePath("/", "layout");

    return { success: true };
  } catch (error: any) {
    // CORREGIDO PARA ORACLE: El error de llave foránea en Oracle es ORA-02292
    if (error.message && (error.message.includes("FOREIGN KEY") || error.message.includes("ORA-02292"))) {
      return { 
        success: false, 
        message: "PROTECCIÓN DE DATOS: No se puede eliminar este empleado porque tiene registros de ventas, pedidos o historial asociados en el sistema." 
      };
    }

    // Otros errores de base de datos
    return { 
      success: false, 
      message: "Error de sistema al intentar eliminar el registro." 
    };
  }
}