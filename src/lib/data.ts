import { executeQuery } from "./db";

/**
 * Función auxiliar para limpiar y normalizar los datos.
 * Busca las claves tanto en mayúsculas como en minúsculas (compatibilidad Oracle/SQLite).
 */
function mapPlainObject(row: any) {
  if (!row) return null;

  // Helper para obtener valor sin importar si viene como "PRECIO" o "precio"
  const get = (key: string) => row[key] ?? row[key.toUpperCase()] ?? row[key.toLowerCase()];

  const pOferta = get('precio_oferta');
  const precioOfertaLimpio = pOferta && Number(pOferta) > 0 ? Number(pOferta) : undefined;

  return {
    ...row,
    id_producto: Number(get('id_producto') ?? 0),
    id_categoria: Number(get('id_categoria') ?? 0),
    id_modelo: Number(get('id_modelo') ?? 0),
    nombre: get('nombre'),
    descripcion: get('descripcion'),
    precio: Number(get('precio') ?? 0),
    precio_oferta: precioOfertaLimpio, 
    likes: Number(get('likes') ?? 0),
    ya_tiene_like: Number(get('ya_tiene_like') ?? 0) > 0,
    imagen_url: get('imagen_url') || get('url_imagen')
  };
}

/**
 * Obtiene los productos para la Home con soporte para búsqueda y verificación de Like.
 */
export async function getProductosHome(idCliente?: number, filtro: string = "") {
  try {
    const idCliNum = idCliente ? Number(idCliente) : 0;
    const params: any[] = [idCliNum];
    let paramIndex = 2;

    let sql = `
      SELECT 
        p.id_producto, 
        p.nombre, 
        p.id_categoria,
        p.descripcion,
        (SELECT id_modelo FROM modelo WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) as id_modelo,
        (SELECT MIN(precio) FROM modelo WHERE id_producto = p.id_producto) as precio,
        NULL as precio_oferta,
        (SELECT url_imagen FROM imagen_producto WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) as imagen_url,
        (SELECT COUNT(*) FROM like_producto lp 
         JOIN modelo m ON lp.id_modelo = m.id_modelo 
         WHERE m.id_producto = p.id_producto) as likes,
        (SELECT COUNT(*) FROM like_producto lp 
         JOIN modelo m ON lp.id_modelo = m.id_modelo 
         WHERE m.id_producto = p.id_producto AND lp.id_cliente = :1) as ya_tiene_like
      FROM producto p
    `;

    // Si hay un texto en el buscador, añadimos la condición WHERE
    if (filtro) {
      sql += ` WHERE (p.nombre LIKE :${paramIndex} OR p.descripcion LIKE :${paramIndex + 1})`;
      params.push(`%${filtro}%`, `%${filtro}%`);
      paramIndex += 2;
    }

    sql += " ORDER BY p.id_producto DESC FETCH FIRST 12 ROWS ONLY";
    
    const productos = await executeQuery(sql, params);
    return productos.map(mapPlainObject);
  } catch (error) {
    console.error("❌ Error en getProductosHome:", error);
    return [];
  }
}

/**
 * Obtiene todos los productos con filtros (Categoría y Búsqueda).
 */
export async function getTodosLosProductos(
  idCategoria?: number, 
  filtro = "", 
  idCliente?: number,
  genero = "" 
) {
  try {
    const idCliNum = idCliente ? Number(idCliente) : 0;

    let sql = `
      SELECT 
        p.*, 
        c.genero as genero_cat,
        (SELECT id_modelo FROM modelo WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) as id_modelo,
        (SELECT MIN(precio) FROM modelo WHERE id_producto = p.id_producto) as precio,
        NULL as precio_oferta,
        (SELECT url_imagen FROM imagen_producto WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) as imagen_url,
        (SELECT COUNT(*) FROM like_producto lp 
         JOIN modelo m ON lp.id_modelo = m.id_modelo 
         WHERE m.id_producto = p.id_producto) as likes,
        (SELECT COUNT(*) FROM like_producto lp 
         JOIN modelo m ON lp.id_modelo = m.id_modelo 
         WHERE m.id_producto = p.id_producto AND lp.id_cliente = :1) as ya_tiene_like
      FROM producto p
      JOIN categoria c ON p.id_categoria = c.id_categoria
    `;
    
    const params: any[] = [idCliNum];
    const conditions: string[] = [];
    let paramIndex = 2;

    if (idCategoria) {
      const idCatNum = Number(idCategoria);
      if (!isNaN(idCatNum)) {
        conditions.push(`p.id_categoria = :${paramIndex}`);
        params.push(idCatNum);
        paramIndex++;
      }
    }

    if (filtro) {
      conditions.push(`(p.nombre LIKE :${paramIndex} OR p.descripcion LIKE :${paramIndex + 1})`);
      params.push(`%${filtro}%`, `%${filtro}%`);
      paramIndex += 2;
    }

    if (genero === "Hombre") {
      conditions.push("(c.genero = 'Hombre' OR c.genero = 'Unisex')");
    } else if (genero === "Mujer") {
      conditions.push("(c.genero = 'Mujer' OR c.genero = 'Unisex')");
    }

    if (conditions.length > 0) {
      sql += " WHERE " + conditions.join(" AND ");
    }

    sql += " ORDER BY p.id_producto DESC";

    const productos = await executeQuery(sql, params);
    return productos.map(mapPlainObject);
    
  } catch (error) {
    console.error("❌ Error en getTodosLosProductos:", error);
    return [];
  }
}

/**
 * Detalle de producto por ID.
 */
export async function getProductoById(id: number | string, idCliente?: number) {
  try {
    const idNum = Number(id);
    const idCliNum = idCliente ? Number(idCliente) : 0;
    
    if (isNaN(idNum) || !isFinite(idNum)) return null;

    const sql = `
      SELECT p.*,
      (SELECT id_modelo FROM modelo WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) as id_modelo,
      (SELECT COUNT(*) FROM like_producto lp 
          JOIN modelo m ON lp.id_modelo = m.id_modelo 
          WHERE m.id_producto = p.id_producto) as likes,
      (SELECT COUNT(*) FROM like_producto lp 
          JOIN modelo m ON lp.id_modelo = m.id_modelo 
          WHERE m.id_producto = p.id_producto AND lp.id_cliente = :1) as ya_tiene_like
      FROM producto p 
      WHERE p.id_producto = :2
    `;
    
    const resultado = await executeQuery(sql, [idCliNum, idNum]);
    
    if (!resultado || resultado.length === 0) return null;
    return mapPlainObject(resultado[0]);
  } catch (error) {
    console.error(`❌ Error al obtener producto ${id}:`, error);
    return null;
  }
}

/**
 * Obtiene los modelos (tallas/variaciones) de un producto específico.
 */
export async function getModelosDeProducto(idProducto: number | string, idCliente?: number) {
  try {
    const idNum = Number(idProducto);
    const idCliNum = idCliente ? Number(idCliente) : 0;

    if (isNaN(idNum) || !isFinite(idNum)) return [];

    const sql = `
      SELECT m.*, 
      (SELECT COUNT(*) FROM like_producto WHERE id_modelo = m.id_modelo) as likes,
      (SELECT COUNT(*) FROM like_producto WHERE id_modelo = m.id_modelo AND id_cliente = :1) as ya_tiene_like
      FROM modelo m 
      WHERE m.id_producto = :2
    `;
    
    const modelos = await executeQuery(sql, [idCliNum, idNum]);
    return modelos.map(mapPlainObject);
  } catch (error) {
    console.error("❌ Error en getModelosDeProducto:", error);
    return [];
  }
}

export async function checkUserLike(idModelo: number, idCliente: number) {
  try {
    const idModNum = Number(idModelo);
    const idCliNum = Number(idCliente);
    if (isNaN(idModNum) || isNaN(idCliNum)) return false;
    
    const sql = "SELECT 1 FROM like_producto WHERE id_modelo = :1 AND id_cliente = :2";
    const result = await executeQuery(sql, [idModNum, idCliNum]);
    return result.length > 0;
  } catch { return false; }
}

export async function getResenasProducto(idProducto: number | string) {
  try {
    const idNum = Number(idProducto);
    if (isNaN(idNum) || !isFinite(idNum)) return [];

    const sql = `
      SELECT r.*, c.nombre as nombre_cliente
      FROM resena r
      JOIN cliente c ON r.id_cliente = c.id_cliente
      JOIN modelo m ON r.id_modelo = m.id_modelo
      WHERE m.id_producto = :1
      ORDER BY r.fecha DESC
    `;
    const resenas = await executeQuery(sql, [idNum]);
    return resenas.map((r: any) => {
      const get = (key: string) => r[key] ?? r[key.toUpperCase()] ?? r[key.toLowerCase()];
      return {
        ...r,
        id_resena: Number(get('id_resena') ?? 0),
        id_modelo: Number(get('id_modelo') ?? 0),
        id_cliente: Number(get('id_cliente') ?? 0),
        calificacion: Number(get('calificacion') ?? 0),
        nombre_cliente: get('nombre_cliente')
      };
    });
  } catch { return []; }
}

export async function getImagenesProducto(idProducto: number | string) {
  try {
    const idNum = Number(idProducto);
    if (isNaN(idNum) || !isFinite(idNum)) return [];

    const sql = "SELECT url_imagen FROM imagen_producto WHERE id_producto = :1";
    const imagenes = await executeQuery(sql, [idNum]);
    return imagenes.map((img: any) => ({
        url_imagen: img.URL_IMAGEN || img.url_imagen 
    }));
  } catch { return []; }
}

export async function getCategoriasConImagen() {
  try {
    const sql = `
      SELECT c.*,
      (SELECT ip.url_imagen FROM imagen_producto ip
       JOIN producto p ON ip.id_producto = p.id_producto 
       WHERE p.id_categoria = c.id_categoria FETCH FIRST 1 ROWS ONLY) as imagen_url
      FROM categoria c
    `;
    const categorias = await executeQuery(sql);
    return categorias.map((cat: any) => {
      const get = (key: string) => cat[key] ?? cat[key.toUpperCase()] ?? cat[key.toLowerCase()];
      return {
        ...cat,
        id_categoria: Number(get('id_categoria') ?? 0),
        nombre: get('nombre'),
        imagen_url: get('imagen_url') || get('url_imagen')
      };
    });
  } catch { return []; }
}

export async function getAnuncios() {
  try {
    const sql = "SELECT * FROM anuncio WHERE activo = 1 ORDER BY id_anuncio DESC";
    const anuncios = await executeQuery(sql);
    return anuncios.map((a: any) => {
      const get = (key: string) => a[key] ?? a[key.toUpperCase()] ?? a[key.toLowerCase()];
      return {
        ...a,
        id_anuncio: Number(get('id_anuncio') ?? 0),
        id_producto: get('id_producto') ? Number(get('id_producto')) : null,
        descuento: Number(get('descuento') ?? 0),
        imagen_url: get('imagen_url') || get('url_imagen') || get('imagen_fondo'),
        titulo: get('titulo'),
        descripcion: get('descripcion')
      };
    });
  } catch (error) {
    console.error("❌ Error en getAnuncios:", error);
    return [];
  }
}

/**
 * Obtiene los productos favoritos del cliente.
 */
export async function getProductosFavoritos(idCliente: number) {
  try {
    const idCliNum = Number(idCliente);
    if (!idCliNum) return [];

    const sql = `
      SELECT DISTINCT
        p.id_producto, 
        p.nombre, 
        p.id_categoria,
        p.descripcion,
        m.id_modelo, 
        m.precio,
        NULL as precio_oferta,
        (SELECT url_imagen FROM imagen_producto WHERE id_producto = p.id_producto FETCH FIRST 1 ROWS ONLY) as imagen_url,
        (SELECT COUNT(*) FROM like_producto lp2 
         JOIN modelo m2 ON lp2.id_modelo = m2.id_modelo 
         WHERE m2.id_producto = p.id_producto) as likes,
        1 as ya_tiene_like 
      FROM producto p
      INNER JOIN modelo m ON p.id_producto = m.id_producto
      INNER JOIN like_producto lp ON m.id_modelo = lp.id_modelo
      WHERE lp.id_cliente = :1
      ORDER BY lp.id_like DESC
    `;

    const productos = await executeQuery(sql, [idCliNum]);
    return productos.map(mapPlainObject);
  } catch (error) {
    console.error("❌ Error en getProductosFavoritos:", error);
    return [];
  }
}

export async function getCategoriasPorGenero(genero = "") {
  try {
    let sql = `
      SELECT DISTINCT c.* FROM categoria c
      JOIN producto p ON c.id_categoria = p.id_categoria
    `;
    
    const params: any[] = []; 

    if (genero === "Hombre") {
      sql += " WHERE (p.genero = 'Hombre' OR p.genero = 'Unisex')";
    } else if (genero === "Mujer") {
      sql += " WHERE (p.genero = 'Mujer' OR p.genero = 'Unisex')";
    }

    sql += " ORDER BY c.nombre ASC";
    
    const categorias = await executeQuery(sql, params);
    
    return categorias.map((cat: any) => {
      const get = (key: string) => cat[key] ?? cat[key.toUpperCase()] ?? cat[key.toLowerCase()];
      return {
        ...cat,
        id_categoria: Number(get('id_categoria') ?? 0),
        nombre: get('nombre'),
        genero: get('genero')
      };
    });
  } catch (error) {
    console.error("❌ Error en getCategoriasPorGenero:", error);
    return [];
  }
}