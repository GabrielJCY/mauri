import oracledb from 'oracledb';

// Configuramos Oracle para que devuelva los datos como objetos JSON, igual que Turso
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

/**
 * Objeto db emulado para mantener compatibilidad con tu código anterior
 * en caso de que en algún lado uses db.execute() directamente.
 */
export const db = {
  async execute({ sql, args = [] }: { sql: string; args?: any[] }) {
    let connection;
    try {
      // Usamos el operador || para forzar los datos si el .env falla por caché
      connection = await oracledb.getConnection({
        user: process.env.ORACLE_USER || "mattxd",
        password: process.env.ORACLE_PASSWORD || "oracle2026",
        connectionString: process.env.ORACLE_CONN_STRING || "localhost:1521/XE",
      });

      const result = await connection.execute(sql, args, { autoCommit: true });
      return { rows: result.rows || [] };
    } catch (error) {
      console.error("Error interno en Oracle DB (db.execute):", error);
      throw error;
    } finally {
      if (connection) {
        try { await connection.close(); } catch (e) { console.error(e); }
      }
    }
  }
};

/**
 * Función principal para ejecutar queries en Oracle de forma sencilla.
 * Mantiene la misma estructura que usabas con Turso para no romper NextAuth ni tus tablas.
 */
export async function executeQuery(sql: string, args: any[] = []) {
  let connection;
  try {
    // Imprimimos en la terminal de Linux qué está leyendo realmente Next.js
    console.log("Intentando conectar con Variables de Entorno:", {
      user: process.env.ORACLE_USER,
      connString: process.env.ORACLE_CONN_STRING
    });

    // Usamos el operador || para forzar los datos si el .env falla por caché
    connection = await oracledb.getConnection({
      user: process.env.ORACLE_USER || "mattxd",
      password: process.env.ORACLE_PASSWORD || "oracle2026",
      connectionString: process.env.ORACLE_CONN_STRING || "localhost:1521/XE",
    });

    const result = await connection.execute(sql, args, { autoCommit: true });
    
    // Devolvemos directamente las filas (rows), tal como lo hacía tu código anterior
    return result.rows || [];
  } catch (error) {
    console.error("Error en Oracle DB (executeQuery):", error);
    throw error;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error("Error cerrando la conexión:", err);
      }
    }
  }
}