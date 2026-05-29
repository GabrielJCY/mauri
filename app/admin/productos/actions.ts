"use server";

import { executeQuery } from "@/src/lib/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/**
 * --- CREAR PRODUCTO ---
 * Adaptado para la arquitectura de Oracle y obtención segura de ID.
 */
export async function addProducto(formData: FormData) {
  console.log("--- REGISTRANDO PRODUCTO ---");
  
  const nombre = formData.get("nombre") as string;
  const descripcion = formData.get("descripcion") as string;
  const id_categoria = formData.get("id_categoria") as string;
  const tabla_medidas_url = formData.get("tabla_medidas_url") as string;

  if (!nombre || !id_categoria) {
    return { error: "Nombre y Categoría son requeridos." };
  }

  let newId;

  try {
    // 1. Insertamos el registro de forma limpia (CORREGIDO PARA ORACLE)
    await executeQuery(
      `INSERT INTO producto (nombre, descripcion, id_categoria, tabla_medidas_url) 
       VALUES (:1, :2, :3, :4)`,
      [
        nombre.toUpperCase(), 
        descripcion || null, 
        id_categoria, 
        tabla_medidas_url || null 
      ]
    );
    
    // 2. Obtenemos el ID recién asignado por la identidad de Oracle
    const resId = (await executeQuery(
      `SELECT id_producto AS "id_producto" 
       FROM producto 
       WHERE nombre = :1 
       ORDER BY id_producto DESC FETCH FIRST 1 ROWS ONLY`,
      [nombre.toUpperCase()]
    )) as any[];

    newId = resId[0]?.id_producto;

    if (!newId) {
      throw new Error("No se pudo recuperar el ID del producto creado.");
    }

  } catch (error) {
    console.error("Error SQL al crear:", error);
    return { error: "Error de base de datos." };
  }

  revalidatePath("/admin/productos");
  revalidatePath("/", "layout"); 
  
  // REDIRECCIÓN ESTRATÉGICA: Vamos directo a crear las tallas/modelos
  redirect(`/admin/productos/modelos/${newId}`);
}

/**
 * --- EDITAR PRODUCTO ---
 */
export async function updateProducto(formData: FormData) {
  const id = formData.get("id") as string;
  const nombre = formData.get("nombre") as string;
  const descripcion = formData.get("descripcion") as string;
  const id_categoria = formData.get("id_categoria") as string;
  const tabla_medidas_url = formData.get("tabla_medidas_url") as string;

  if (!id || !nombre || !id_categoria) {
    return { error: "Faltan parámetros críticos." };
  }

  try {
    // CORREGIDO PARA ORACLE: executeQuery y marcadores :1, :2...
    await executeQuery(
      `UPDATE producto 
       SET nombre = :1, descripcion = :2, id_categoria = :3, tabla_medidas_url = :4 
       WHERE id_producto = :5`,
      [
        nombre.toUpperCase(), 
        descripcion || null, 
        id_categoria, 
        tabla_medidas_url || null, 
        id
      ]
    );
  } catch (error) {
    console.error("Error SQL al editar:", error);
    return { error: "Error de base de datos al actualizar." };
  }

  revalidatePath("/admin/productos");
  revalidatePath("/", "layout");
  redirect("/admin/productos");
}

/**
 * --- CONTAR MODELOS ---
 */
export async function countModelos(id: number) {
  // CORREGIDO PARA ORACLE: Alias con comillas dobles y desestructuración limpia
  const result = (await executeQuery(
    `SELECT COUNT(*) AS "total" FROM modelo WHERE id_producto = :1`,
    [id]
  )) as any[];
  
  return Number(result[0]?.total || 0);
}

/**
 * --- ELIMINAR PRODUCTO (PROTEGIDO 🔒) ---
 */
export async function deleteProducto(id: number) {
  const total = await countModelos(id);
  
  if (total > 0) {
    return { 
      error: `No se puede eliminar: Tiene ${total} modelos asociados.` 
    };
  }

  try {
    // CORREGIDO PARA ORACLE
    await executeQuery(
      `DELETE FROM producto WHERE id_producto = :1`,
      [id]
    );
    
    revalidatePath("/admin/productos");
    revalidatePath("/", "layout");
    
    return { success: true };
  } catch (e) {
    return { error: "Ocurrió un error inesperado." };
  }
}

/**
 * --- REGISTRAR VENTA QR ---
 */
export async function registrarVentaQR(idModelo: number, idSucursal: number) {
  try {
    // CORREGIDO PARA ORACLE: Alias con comillas dobles
    const res = (await executeQuery(
      `SELECT cantidad AS "cantidad" FROM stock WHERE id_modelo = :1 AND id_sucursal = :2`,
      [idModelo, idSucursal]
    )) as any[];

    const cantidad = Number(res[0]?.cantidad || 0);

    if (cantidad <= 0) {
      return { success: false, error: "Sin stock en esta sucursal." };
    }

    // CORREGIDO PARA ORACLE
    await executeQuery(
      `UPDATE stock SET cantidad = cantidad - 1 WHERE id_modelo = :1 AND id_sucursal = :2`,
      [idModelo, idSucursal]
    );

    revalidatePath("/admin/productos");
    revalidatePath("/", "layout");

    return { success: true };
  } catch (error) {
    console.error("Error en registrarVentaQR:", error);
    return { success: false, error: "Error al procesar la venta." };
  }
}