"use server";
import { executeQuery } from "@/src/lib/db";

export async function getDashboardData() {
  try {
    const [
      resVentas, resPedidos, resStock, 
      resProductos, resCategorias, resMovimientos,
      resClientes, resResenas, resLikes,
      resAnuncios, resUsuarios
    ] = await Promise.all([
      // CORRECCIÓN PARA ORACLE: executeQuery y alias con comillas dobles
      executeQuery(`SELECT SUM(total) AS "ingresos" FROM venta`),
      
      // --- CAMBIO CLAVE AQUÍ ---
      // Usamos NOT IN para excluir todos los estados que ya no son "pendientes"
      // Añadimos TRIM y LOWER para que no falle por espacios o mayúsculas
      executeQuery(`
        SELECT COUNT(*) AS "total" 
        FROM pedido 
        WHERE TRIM(LOWER(estado)) NOT IN ('completado', 'entregado', 'cancelado')
      `),
      executeQuery(`SELECT COUNT(*) AS "total" FROM stock WHERE cantidad < 5`), // Alertas
      executeQuery(`SELECT COUNT(*) AS "total" FROM producto`),
      executeQuery(`SELECT COUNT(*) AS "total" FROM categoria`),
      executeQuery(`SELECT COUNT(*) AS "total" FROM movimiento_inventario`),
      executeQuery(`SELECT COUNT(*) AS "total" FROM cliente`),
      executeQuery(`SELECT COUNT(*) AS "total" FROM resena`),
      executeQuery(`SELECT COUNT(*) AS "total" FROM like_producto`),
      executeQuery(`SELECT COUNT(*) AS "total" FROM anuncio WHERE activo = 1`),
      executeQuery(`SELECT COUNT(*) AS "total" FROM admin`)
    ]) as any[][];

    // CORRECCIÓN PARA ORACLE: Quitamos el ".rows" porque executeQuery ya devuelve el arreglo directo
    return {
      ingresos: Number(resVentas[0]?.ingresos || 0),
      pedidos: Number(resPedidos[0]?.total || 0),
      alertasStock: Number(resStock[0]?.total || 0),
      productos: Number(resProductos[0]?.total || 0),
      categorias: Number(resCategorias[0]?.total || 0),
      movimientos: Number(resMovimientos[0]?.total || 0),
      clientes: Number(resClientes[0]?.total || 0),
      resenas: Number(resResenas[0]?.total || 0),
      likes: Number(resLikes[0]?.total || 0),
      anuncios: Number(resAnuncios[0]?.total || 0),
      usuarios: Number(resUsuarios[0]?.total || 0)
    };
  } catch (error) {
    console.error("Error en DB:", error);
    return { 
      ingresos: 0, pedidos: 0, alertasStock: 0, productos: 0, 
      categorias: 0, movimientos: 0, clientes: 0, resenas: 0, 
      likes: 0, anuncios: 0, usuarios: 0 
    };
  }
}