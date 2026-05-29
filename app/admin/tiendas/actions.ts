"use server";

import { executeQuery } from "@/src/lib/db"; // Actualizado a la nueva función
import { revalidatePath } from "next/cache";

/**
 * Guarda o actualiza una sucursal en la base de datos.
 * Maneja tanto la creación (INSERT) como la edición (UPDATE).
 */
export async function saveSucursal(formData: FormData) {
  // Extraemos los datos del FormData
  const id = formData.get("id") as string;
  const nombre_tienda = formData.get("nombre_tienda") as string;
  const direccion = formData.get("direccion") as string;
  const ciudad = formData.get("ciudad") as string;
  const telefono = formData.get("telefono") as string;
  const horario = formData.get("horario") as string;
  const google_maps_url = formData.get("google_maps_url") as string;
  const imagen_url = formData.get("imagen_url") as string;

  try {
    if (id && id !== "") {
      // MODO EDICIÓN: UPDATE (CORREGIDO PARA ORACLE: :1, :2...)
      await executeQuery(
        `UPDATE sucursal 
         SET nombre_tienda = :1, 
             direccion = :2, 
             ciudad = :3, 
             telefono = :4, 
             horario = :5, 
             google_maps_url = :6, 
             imagen_url = :7 
         WHERE id_sucursal = :8`,
        [
          nombre_tienda, 
          direccion, 
          ciudad, 
          telefono, 
          horario, 
          google_maps_url, 
          imagen_url, 
          Number(id)
        ]
      );
      console.log(`✅ Sucursal actualizada: ${nombre_tienda}`);
    } else {
      // MODO NUEVO: INSERT (CORREGIDO PARA ORACLE: :1, :2...)
      await executeQuery(
        `INSERT INTO sucursal 
         (nombre_tienda, direccion, ciudad, telefono, horario, google_maps_url, imagen_url) 
         VALUES (:1, :2, :3, :4, :5, :6, :7)`,
        [
          nombre_tienda, 
          direccion, 
          ciudad, 
          telefono, 
          horario, 
          google_maps_url, 
          imagen_url
        ]
      );
      console.log(`✅ Nueva sucursal creada: ${nombre_tienda}`);
    }

    // --- REVALIDACIÓN DE CACHÉ ---
    revalidatePath("/tiendas");
    revalidatePath("/admin/tiendas");
    revalidatePath("/", "layout"); 
    
    return { success: true };

  } catch (error) {
    console.error("❌ Error en saveSucursal:", error);
    return { 
      success: false, 
      message: "Error al procesar la base de datos. Revisa la consola." 
    };
  }
}

/**
 * Elimina una sucursal permanentemente.
 */
export async function deleteSucursal(id: number) {
  try {
    const idSucursal = Number(id);

    // CORREGIDO PARA ORACLE: :1
    await executeQuery(
      `DELETE FROM sucursal WHERE id_sucursal = :1`,
      [idSucursal]
    );

    console.log(`🗑️ Sucursal eliminada ID: ${idSucursal}`);

    // --- REVALIDACIÓN DE CACHÉ ---
    revalidatePath("/tiendas");
    revalidatePath("/admin/tiendas");
    revalidatePath("/", "layout");

    return { success: true };

  } catch (error) {
    console.error("❌ Error al eliminar sucursal:", error);
    return { 
      success: false, 
      message: "No se pudo eliminar la sucursal de la base de datos." 
    };
  }
}