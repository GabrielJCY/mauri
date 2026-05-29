"use server";

import { executeQuery } from "@/src/lib/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/**
 * --- CREAR CATEGORÍA ---
 */
export async function addCategoria(formData: FormData) {
  const nombre = formData.get("nombre") as string;
  const genero = formData.get("genero") as string;

  // CORREGIDO PARA ORACLE
  await executeQuery(
    `INSERT INTO categoria (nombre, genero) VALUES (:1, :2)`,
    [nombre, genero]
  );

  // Limpiamos la ruta específica y el layout global para refrescar selectores en otras páginas
  revalidatePath("/admin/categorias");
  revalidatePath("/", "layout"); 
}

/**
 * --- ELIMINAR CATEGORÍA ---
 * Incluye validación de integridad referencial manual.
 */
export async function deleteCategoria(id: number) {
  try {
    // 1. Verificamos si existen productos usando esta categoría (CORREGIDO PARA ORACLE)
    const resCheck = (await executeQuery(
      `SELECT COUNT(*) AS "total" FROM producto WHERE id_categoria = :1`,
      [id]
    )) as any[];

    const totalProductos = Number(resCheck[0]?.total || 0);

    // 2. Si hay productos, lanzamos un error para detener la operación
    if (totalProductos > 0) {
      throw new Error(`BLOQUEO DE SEGURIDAD: No puedes eliminar esta categoría porque tiene ${totalProductos} productos vinculados.`);
    }

    // 3. Si está limpia, procedemos a borrar (CORREGIDO PARA ORACLE)
    await executeQuery(
      `DELETE FROM categoria WHERE id_categoria = :1`,
      [id]
    );

    // Forzamos la actualización de la interfaz
    revalidatePath("/admin/categorias");
    revalidatePath("/", "layout");
    
    return { success: true };

  } catch (error: any) {
    console.error("Error al eliminar categoría:", error.message);
    return { error: error.message };
  }
}

/**
 * --- EDITAR CATEGORÍA ---
 */
export async function updateCategoria(formData: FormData) {
  const id = formData.get("id") as string;
  const nombre = formData.get("nombre") as string;
  const genero = formData.get("genero") as string;

  // CORREGIDO PARA ORACLE
  await executeQuery(
    `UPDATE categoria SET nombre = :1, genero = :2 WHERE id_categoria = :3`,
    [nombre, genero, id]
  );

  // 1. Limpiamos caché
  revalidatePath("/admin/categorias");
  revalidatePath("/", "layout");

  // 2. Redireccionamos (El redirect debe ir siempre al final)
  redirect("/admin/categorias");
}