"use server";

import { executeQuery } from "@/src/lib/db";
import { revalidatePath } from "next/cache";

/**
 * 🛠️ GENERADOR DE TIEMPO OFICIAL - MATT BOLIVIA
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

/**
 * 📊 1. OBTENER DATOS (CON SOPORTE DE MÚLTIPLES DESCUENTOS)
 */
export async function getDatosFormularioVenta(idProductoFiltro?: number) {
  try {
    const resProductos = await executeQuery('SELECT id_producto AS "id_producto", nombre AS "nombre" FROM producto ORDER BY nombre ASC');
    const resClientes = await executeQuery('SELECT id_cliente AS "id_cliente", nombre AS "nombre", apellido AS "apellido" FROM cliente ORDER BY nombre ASC');
    const resEmpleados = await executeQuery('SELECT id_empleado AS "id_empleado", nombre AS "nombre" FROM empleado');

    let sqlModelos = `
      SELECT 
        m.id_modelo AS "id_modelo", 
        m.id_producto AS "id_producto", 
        m.color AS "color", 
        m.talla AS "talla", 
        m.precio AS "precio",
        (
          SELECT LISTAGG(an.descuento, ',') WITHIN GROUP (ORDER BY an.descuento) 
          FROM anuncio an 
          WHERE an.id_producto = m.id_producto AND an.activo = 1
        ) as "lista_descuentos",
        CAST(COALESCE((SELECT cantidad FROM stock WHERE id_modelo = m.id_modelo AND id_sucursal = 3), 0) AS INTEGER) as "stock_illampu",
        CAST(COALESCE((SELECT cantidad FROM stock WHERE id_modelo = m.id_modelo AND id_sucursal = 2), 0) AS INTEGER) as "stock_tumusla",
        CAST(COALESCE(
          (SELECT cantidad FROM stock WHERE id_modelo = m.id_modelo AND id_sucursal = 4), 
          m.stock_admin, 
          0
        ) AS INTEGER) as "stock_almacen"
      FROM modelo m
      WHERE 1=1
    `;
    
    const args: any[] = [];
    if (idProductoFiltro) {
      sqlModelos += " AND m.id_producto = :1";
      args.push(idProductoFiltro);
    }
    sqlModelos += " ORDER BY m.talla ASC, m.color ASC";

    const resModelos = await executeQuery(sqlModelos, args);

    return {
      success: true,
      productos: resProductos,
      modelos: resModelos,
      clientes: resClientes,
      empleados: resEmpleados
    };
  } catch (error: any) {
    console.error("❌ ERROR AL OBTENER DATOS:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * 💸 2. REGISTRAR VENTA FÍSICA (ATÓMICO CON PROCEDIMIENTO ALMACENADO)
 */
export async function registrarVentaFisica(data: {
  id_modelo: number;
  id_cliente: number;
  id_empleado: number;
  id_sucursal: number;
  total: number;
  cantidad: number;
  metodo_pago: string;
  id_pedido?: number | null; 
}) {
  try {
    const idCliente = Math.floor(Number(data.id_cliente));
    const idModelo = Math.floor(Number(data.id_modelo));
    const idSucursal = Math.floor(Number(data.id_sucursal));
    const cantidad = Math.floor(Number(data.cantidad));
    const totalPagado = Number(data.total);
    // AJUSTE: Normalización robusta para cumplir con CHECK CONSTRAINT de Oracle
    const metodoNormalizado = data.metodo_pago.trim().toUpperCase() === "QR" ? "QR" : "Efectivo";
    const idPedido = data.id_pedido || null;

    if (!idCliente || idCliente <= 0) throw new Error("Cliente no válido.");

    // 🔥 INVOCACIÓN DEL PROCEDIMIENTO ALMACENADO DE ORACLE 🔥
    await executeQuery(
      `BEGIN SP_REGISTRAR_VENTA_FISICA(:1, :2, :3, :4, :5, :6, :7, :8); END;`,
      [idModelo, idCliente, data.id_empleado, idSucursal, totalPagado, cantidad, metodoNormalizado, idPedido]
    );

    revalidatePath("/admin/ventas");
    revalidatePath("/admin/pedido");
    revalidatePath("/admin/inventario");
    
    return { success: true };

  } catch (error: any) {
    console.error("❌ ERROR EN PROCESO DE VENTA:", error.message);
    return { success: false, error: "Error interno al registrar la transacción en Oracle." };
  }
}

/**
 * 🔄 3. ANULAR VENTA (CORREGIDO PARA ORACLE Y MULTI-PRODUCTO)
 */
export async function anularVenta(id_venta: number) {
  try {
    // 🔥 SOLUCIÓN ORA-00918: Especificamos de qué tabla viene cada columna
    const resVenta = await executeQuery(`
      SELECT 
        v.id_sucursal AS "id_sucursal", 
        dv.id_modelo AS "id_modelo", 
        dv.cantidad AS "cantidad" 
      FROM venta v 
      JOIN detalle_venta dv ON v.id_venta = dv.id_venta 
      WHERE v.id_venta = :1
    `, [id_venta]);

    if (resVenta.length === 0) throw new Error("Venta no encontrada");
    
    // 🔥 CORRECCIÓN: Bucle para devolver todos los items de la venta al inventario
    for (const item of resVenta) {
      const sucursal = Number((item as any).id_sucursal);
      const modelo = Number((item as any).id_modelo);
      const cantidad = Number((item as any).cantidad);

      if (sucursal === 4) {
        await executeQuery("UPDATE modelo SET stock_admin = stock_admin + :1 WHERE id_modelo = :2", [cantidad, modelo]);
      } else {
        // 🔥 AL HACER ESTE UPDATE, EL TRIGGER DE ORACLE REGISTRA LA ENTRADA AL KARDEX AUTOMÁTICAMENTE
        await executeQuery("UPDATE stock SET cantidad = cantidad + :1 WHERE id_modelo = :2 AND id_sucursal = :3", [cantidad, modelo, sucursal]);
      }
    }

    // Anulamos la cabecera
    await executeQuery("UPDATE venta SET total = 0 WHERE id_venta = :1", [id_venta]);

    revalidatePath("/admin/ventas");
    revalidatePath("/admin/inventario");
    return { success: true };

  } catch (error: any) {
    console.error("❌ ERROR EN ANULACIÓN:", error.message);
    return { success: false, error: error.message };
  }
}

/**
 * 👤 4. REGISTRAR CLIENTE RÁPIDO
 */
export async function registrarClienteRapido(data: { nombre: string, apellido: string, telefono: string }) {
  try {
    await executeQuery(`INSERT INTO cliente (nombre, apellido, telefono, password) 
            VALUES (:1, :2, :3, 'matt123')`, 
      [data.nombre, data.apellido, data.telefono]);

    const res = await executeQuery('SELECT id_cliente AS "id_cliente", nombre AS "nombre", apellido AS "apellido" FROM cliente ORDER BY id_cliente DESC FETCH FIRST 1 ROWS ONLY');
    
    revalidatePath("/admin/ventas/nueva");
    return { success: true, cliente: res[0] };
  } catch (error: any) {
    console.error("Error al registrar cliente:", error.message);
    return { success: false, error: "No se pudo registrar el cliente" };
  }
}

/**
 * 🏆 5. OBTENER PRODUCTOS MÁS VENDIDOS (EXCLUYE ANULADOS)
 */
export async function obtenerProductosMasVendidos() {
  try {
    const res = await executeQuery(`
      SELECT * FROM (
        SELECT 
          p.nombre AS "producto", 
          SUM(dv.cantidad) AS "total_vendido"
        FROM detalle_venta dv
        JOIN modelo m ON dv.id_modelo = m.id_modelo
        JOIN producto p ON m.id_producto = p.id_producto
        JOIN venta v ON dv.id_venta = v.id_venta
        WHERE v.total > 0
        GROUP BY p.id_producto, p.nombre
        ORDER BY total_vendido DESC
      ) WHERE ROWNUM <= 10
    `);
    
    return res;
  } catch (error: any) {
    console.error("❌ ERROR AL OBTENER TOP PRODUCTOS:", error.message);
    return [];
  }
}

/**
 * 💰 6. GENERAR REPORTE DE COMISIONES (Usando CURSORES de Oracle)
 */
export async function generarYObtenerComisiones(mes: number, anio: number) {
    try {
        // 1. Ejecutamos el procedimiento que activa el CURSOR en Oracle
        await executeQuery(`BEGIN SP_GENERAR_COMISIONES(:1, :2); END;`, [mes, anio]);

        // 2. Leemos la tabla ya procesada para dibujarla en el frontend
        const resultados = await executeQuery(`
            SELECT 
                r.id_reporte AS "id_reporte",
                e.nombre || ' ' || COALESCE(e.apellido, '') AS "empleado",
                r.total_ventas AS "total_ventas",
                r.comision AS "comision",
                TO_CHAR(FROM_TZ(CAST(r.fecha_generacion AS TIMESTAMP), 'UTC') AT TIME ZONE 'America/La_Paz', 'YYYY-MM-DD HH24:MI:SS') AS "ultima_actualizacion"
            FROM REPORTE_CIERRE r
            JOIN empleado e ON r.id_empleado = e.id_empleado
            WHERE r.mes = :1 AND r.anio = :2
            ORDER BY r.comision DESC
        `, [mes, anio]);

        return { success: true, data: JSON.parse(JSON.stringify(resultados)) };
        
    } catch (error: any) {
        console.error("❌ ERROR AL GENERAR COMISIONES:", error.message);
        return { success: false, error: error.message };
    }
}