"use server";
import { executeQuery } from "@/src/lib/db";
import { revalidatePath } from "next/cache";

export async function getStockVendedora(vendedoraId: string, genero: string) {
  try {
    const idLimpio = vendedoraId.trim().toLowerCase();
    let sedeId: number;
    
    if (idLimpio === "tumusla") {
      sedeId = 2;
    } else if (idLimpio === "illampu") {
      sedeId = 3;
    } else {
      sedeId = isNaN(Number(vendedoraId)) ? 2 : Number(vendedoraId);
    }

    // 🔥 FUERZA BRUTA 0: Nombre de tienda en minúsculas
    const resSede = await executeQuery(
      'SELECT nombre_tienda AS "nombre_tienda" FROM sucursal WHERE id_sucursal = :1',
      [sedeId]
    ) as any[];
    
    const sedeNombre = resSede.length > 0 ? resSede[0].nombre_tienda : (sedeId === 3 ? "ILLAMPU" : "TUMUSLA");

    // 🔥 FUERZA BRUTA 1: Obligamos a Oracle a darnos el Producto exacto en minúsculas
    const resProd = await executeQuery(
      `
        SELECT 
          p.id_producto AS "id_producto",
          p.nombre AS "nombre",
          (SELECT url_imagen FROM imagen_producto WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) AS "imagen_url"
        FROM producto p
        INNER JOIN categoria c ON p.id_categoria = c.id_categoria
        WHERE LOWER(c.genero) = :1 
        ORDER BY p.nombre ASC
      `,
      [genero.toLowerCase()]
    ) as any[];

    // 🔥 FUERZA BRUTA 2: Obligamos a Oracle a darnos el Modelo exacto en minúsculas
    const resMod = await executeQuery(
      `
        SELECT 
          m.id_modelo AS "id_modelo",
          m.id_producto AS "id_producto",
          m.talla AS "talla",
          m.color AS "color",
          m.precio AS "precio",
          NVL(s.cantidad, 0) AS "cantidad"
        FROM modelo m 
        INNER JOIN producto p ON m.id_producto = p.id_producto
        INNER JOIN categoria c ON p.id_categoria = c.id_categoria
        LEFT JOIN stock s ON m.id_modelo = s.id_modelo AND s.id_sucursal = :1
        WHERE LOWER(c.genero) = :2
        ORDER BY m.talla ASC, m.color ASC
      `,
      [sedeId, genero.toLowerCase()]
    ) as any[];

    // 🔥 LA CURA DEFINITIVA: Aplanamos los objetos para que Next.js no los bloquee
    const productosLimpios = resProd.map((p: any) => ({
      id_producto: p.id_producto !== undefined ? p.id_producto : p.ID_PRODUCTO,
      nombre: p.nombre !== undefined ? p.nombre : p.NOMBRE,
      imagen_url: p.imagen_url || p.IMAGEN_URL ? String(p.imagen_url || p.IMAGEN_URL) : null,
    }));

    const modelosLimpios = resMod.map((m: any) => ({
      id_modelo: m.id_modelo !== undefined ? m.id_modelo : m.ID_MODELO,
      id_producto: m.id_producto !== undefined ? m.id_producto : m.ID_PRODUCTO,
      talla: m.talla !== undefined ? m.talla : m.TALLA,
      color: m.color !== undefined ? m.color : m.COLOR,
      precio: m.precio !== undefined ? m.precio : m.PRECIO,
      cantidad: m.cantidad !== undefined ? m.cantidad : m.CANTIDAD,
    }));

    // 👇 EL MICRÓFONO OCULTO PARA LA TERMINAL DE VSCODE 👇
    console.log(`\n=== 🕵️‍♂️ TEST DE STOCK PARA SEDE ${sedeId} ===`);
    console.log(`Buscando género: ${genero}`);
    console.log(`¿Cuántos modelos llegaron de Oracle?: ${modelosLimpios.length}`);
    
    const modelosConStock = modelosLimpios.filter((m: any) => Number(m.cantidad) > 0);
    console.log(`¿Cuántos tienen stock real > 0?: ${modelosConStock.length}`);
    
    if (modelosConStock.length > 0) {
      console.log("Ejemplo de modelo con stock:", JSON.stringify(modelosConStock[0], null, 2));
    } else {
      console.log("⚠️ ALERTA: Oracle dice que TODO está en 0 para esta sede.");
    }
    console.log("=========================================\n");
    // 👆 FIN DEL MICRÓFONO OCULTO 👆

    // Rompemos la caché para que el stock se actualice al instante
    revalidatePath(`/vendedora/${vendedoraId}`);
    revalidatePath(`/vendedora/${vendedoraId}/stock`);

    return {
      success: true,
      // Usamos JSON.parse(JSON.stringify()) para eliminar cualquier rastro de metadatos de Oracle
      productos: JSON.parse(JSON.stringify(productosLimpios)), 
      modelos: JSON.parse(JSON.stringify(modelosLimpios)),    
      sedeNombre: String(sedeNombre),
      sedeId: Number(sedeId)
    };

  } catch (error) {
    console.error("Error en getStockVendedora:", error);
    return { 
      success: false, 
      error: "Error al cargar inventario",
      productos: [],
      modelos: [],
      sedeNombre: "Error",
      sedeId: 0
    };
  }
}