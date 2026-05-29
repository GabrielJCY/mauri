"use server";

import { executeQuery } from "@/src/lib/db";
import { revalidatePath } from "next/cache";
import { v2 as cloudinary } from 'cloudinary';

// CONFIGURACIÓN CLOUDINARY
cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// --- GESTIÓN DE MODELOS Y STOCK ---

export async function getStockModelo(id_modelo: number) {
  try {
    // CORREGIDO PARA ORACLE: FETCH FIRST, :1 y Alias
    const res = (await executeQuery(
      `SELECT cantidad AS "cantidad" FROM stock WHERE id_modelo = :1 AND id_sucursal = 4 FETCH FIRST 1 ROWS ONLY`,
      [id_modelo]
    )) as any[];
    return res[0] ? Number(res[0].cantidad) : 0;
  } catch (error) {
    console.error("Error al obtener stock:", error);
    return 0;
  }
}

export async function addModelo(formData: FormData) {
  const id_producto = formData.get("id_producto") as string;
  const talla = formData.get("talla") as string;
  const color = formData.get("color") as string;
  const precio = formData.get("precio") as string;
  const cantidadInicial = Number(formData.get("cantidad") || 0);

  try {
    // 1. Insertamos el modelo (CORREGIDO PARA ORACLE)
    await executeQuery(
      `INSERT INTO modelo (id_producto, talla, color, precio, nombre, stock_admin) 
       VALUES (:1, :2, :3, :4, :5, :6)`,
      [id_producto, talla, color, precio, `${talla} - ${color}`, cantidadInicial]
    );

    // 2. Obtenemos el ID generado (Truco para reemplazar RETURNING)
    const resId = (await executeQuery(
      `SELECT id_modelo AS "id_modelo" 
       FROM modelo 
       WHERE id_producto = :1 AND talla = :2 AND color = :3 
       ORDER BY id_modelo DESC FETCH FIRST 1 ROWS ONLY`,
      [id_producto, talla, color]
    )) as any[];

    const newId = resId[0]?.id_modelo;

    if (!newId) throw new Error("No se pudo obtener el ID del modelo");

    // 3. Insertamos el stock inicial
    await executeQuery(
      `INSERT INTO stock (id_modelo, cantidad, id_sucursal) VALUES (:1, :2, :3)`,
      [newId, cantidadInicial, 4]
    );

    // 4. Registramos el movimiento si hay stock
    if (cantidadInicial > 0) {
      await executeQuery(
        `INSERT INTO movimiento_inventario (id_modelo, tipo, cantidad, motivo, id_sucursal_destino) 
         VALUES (:1, :2, :3, :4, :5)`,
        [newId, 'ENTRADA', cantidadInicial, 'Carga inicial de stock al crear modelo', 4]
      );
    }

    revalidatePath(`/admin/productos/modelos/${id_producto}`);
    revalidatePath(`/admin/stock`);
    revalidatePath("/", "layout");
    
    return { success: true, message: "Modelo creado correctamente" };
  } catch (error) {
    console.error("Error en addModelo:", error);
    return { success: false, message: "Error al crear el modelo" };
  }
}

export async function updateStock(id_modelo: number, nuevaCantidad: number, id_producto: string) {
  try {
    const res = (await executeQuery(
      `SELECT cantidad AS "cantidad" FROM stock WHERE id_modelo = :1 FETCH FIRST 1 ROWS ONLY`,
      [id_modelo]
    )) as any[];
    
    const cantidadAnterior = Number(res[0]?.cantidad || 0);
    const diferencia = nuevaCantidad - cantidadAnterior;

    if (diferencia === 0) return { success: true };

    const tipo = diferencia > 0 ? 'ENTRADA' : 'SALIDA';
    const motivo = "Ajuste manual desde el panel de control";

    await executeQuery(
      `UPDATE stock SET cantidad = :1 WHERE id_modelo = :2`,
      [nuevaCantidad, id_modelo]
    );

    await executeQuery(
      `UPDATE modelo SET stock_admin = :1 WHERE id_modelo = :2`,
      [nuevaCantidad, id_modelo]
    );

    await executeQuery(
      `INSERT INTO movimiento_inventario (id_modelo, tipo, cantidad, motivo, id_sucursal_destino) 
       VALUES (:1, :2, :3, :4, :5)`,
      [id_modelo, tipo, Math.abs(diferencia), motivo, 4]
    );

    revalidatePath(`/admin/productos/modelos/${id_producto}`);
    revalidatePath(`/admin/stock`);
    revalidatePath("/", "layout");
    
    return { success: true };
  } catch (error) {
    console.error("Error en updateStock:", error);
    return { success: false };
  }
}

export async function deleteModelo(id_modelo: number, id_producto: string) {
  try {
    await executeQuery(`DELETE FROM movimiento_inventario WHERE id_modelo = :1`, [id_modelo]);
    await executeQuery(`DELETE FROM stock WHERE id_modelo = :1`, [id_modelo]);
    await executeQuery(`DELETE FROM modelo WHERE id_modelo = :1`, [id_modelo]);
    
    revalidatePath(`/admin/productos/modelos/${id_producto}`);
    revalidatePath(`/admin/stock`);
    revalidatePath("/", "layout");
    
    return { success: true };
  } catch (error) {
    console.error("Error al eliminar modelo:", error);
    return { success: false };
  }
}

export async function updateModelo(formData: FormData) {
  const id_modelo = formData.get("id_modelo") as string;
  const id_producto = formData.get("id_producto") as string;
  const talla = formData.get("talla") as string;
  const color = formData.get("color") as string;
  const precio = formData.get("precio") as string;
  
  const cantidadASumar = formData.get("cantidad") ? Number(formData.get("cantidad")) : 0;

  try {
    await executeQuery(
      `UPDATE modelo SET talla = :1, color = :2, precio = :3, nombre = :4 WHERE id_modelo = :5`,
      [talla, color, precio, `${talla} - ${color}`, id_modelo]
    );

    if (cantidadASumar > 0) {
      await executeQuery(
        `UPDATE stock SET cantidad = cantidad + :1 WHERE id_modelo = :2 AND id_sucursal = 4`,
        [cantidadASumar, id_modelo]
      );

      await executeQuery(
        `UPDATE modelo SET stock_admin = stock_admin + :1 WHERE id_modelo = :2`,
        [cantidadASumar, id_modelo]
      );

      await executeQuery(
        `INSERT INTO movimiento_inventario (id_modelo, tipo, cantidad, motivo, id_sucursal_destino) 
         VALUES (:1, :2, :3, :4, :5)`,
        [id_modelo, 'ENTRADA', cantidadASumar, "Entrada de stock (Suma)", 4]
      );
    }
    
    revalidatePath(`/admin/productos/modelos/${id_producto}`);
    revalidatePath(`/admin/stock`);
    revalidatePath("/", "layout");
    
    return { success: true };
  } catch (error) {
    console.error("Error al actualizar modelo:", error);
    return { success: false };
  }
}

// --- GESTIÓN DE IMÁGENES ---

export async function uploadImagenProducto(formData: FormData) {
  const file = formData.get("imagen") as File;
  const id_producto_raw = formData.get("id_producto");
  const id_producto = id_producto_raw ? Number(id_producto_raw) : null;

  if (!file || file.size === 0 || !id_producto) {
    return { success: false, message: "Datos de imagen no válidos" };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const uploadResult: any = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: "matt-bolivia/productos", resource_type: "auto" },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(buffer);
    });

    await executeQuery(
      `INSERT INTO imagen_producto (id_producto, url_imagen) VALUES (:1, :2)`,
      [id_producto, uploadResult.secure_url]
    );

    revalidatePath(`/admin/productos/modelos/${id_producto}`);
    revalidatePath("/", "layout");
    
    return { success: true, url: uploadResult.secure_url };
  } catch (error) {
    console.error("Error en uploadImagenProducto:", error);
    return { success: false, message: "Error al subir la imagen" };
  }
}

export async function deleteImagen(id_imagen: number, id_producto: string) {
  try {
    await executeQuery(
      `DELETE FROM imagen_producto WHERE id_imagen = :1`,
      [id_imagen]
    );
    
    revalidatePath(`/admin/productos/modelos/${id_producto}`);
    revalidatePath("/", "layout");
    
    return { success: true };
  } catch (error) {
    console.error("Error al eliminar imagen:", error);
    return { success: false };
  }
}