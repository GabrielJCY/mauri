"use server";

import { executeQuery } from "@/src/lib/db";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

// --- CREAR ---
export async function crearAdmin(formData: FormData) {
  const nombre = formData.get("nombre") as string;
  const apellido = formData.get("apellido") as string;
  const correo = formData.get("correo") as string;
  const password = formData.get("password") as string;

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    await executeQuery(
      `INSERT INTO admin (nombre, apellido, correo, password) VALUES (:1, :2, :3, :4)`,
      [nombre, apellido, correo, hashedPassword]
    );
  } catch (error: any) {
    console.error("Error al crear admin:", error);
    // Detectamos el error de unicidad (ORA-00001)
    if (error.message && error.message.includes("ORA-00001")) {
      throw new Error("ERROR: Este correo ya está registrado en el sistema.");
    }
    throw new Error("No se pudo registrar el usuario. Intente nuevamente.");
  }

  // Éxito: Redirigir fuera del catch
  revalidatePath("/admin/usuarios");
  redirect("/admin/usuarios");
}

// --- EDITAR ---
export async function editarAdmin(formData: FormData) {
  const id = formData.get("id_admin") as string;
  const nombre = formData.get("nombre") as string;
  const apellido = formData.get("apellido") as string;
  const correo = formData.get("correo") as string;
  const passwordNueva = formData.get("password") as string;

  try {
    if (passwordNueva && passwordNueva.length > 0) {
      const hashedPassword = await bcrypt.hash(passwordNueva, 10);
      await executeQuery(
        `UPDATE admin SET nombre = :1, apellido = :2, correo = :3, password = :4 WHERE id_admin = :5`,
        [nombre, apellido, correo, hashedPassword, id]
      );
    } else {
      await executeQuery(
        `UPDATE admin SET nombre = :1, apellido = :2, correo = :3 WHERE id_admin = :4`,
        [nombre, apellido, correo, id]
      );
    }
  } catch (error) {
    console.error("Error al editar admin:", error);
    throw new Error("No se pudo actualizar el usuario.");
  }

  // Éxito: Redirigir fuera del catch
  revalidatePath("/admin/usuarios");
  redirect("/admin/usuarios");
}

// --- ELIMINAR ---
export async function eliminarAdmin(id: number) {
  try {
    await executeQuery(`DELETE FROM admin WHERE id_admin = :1`, [id]);
    revalidatePath("/admin/usuarios");
  } catch (error) {
    console.error("Error al eliminar admin:", error);
  }
}

// --- VERIFICAR CLAVE ---
export async function verifyAdminKey(passwordIngresada: string) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return { success: false, error: "Sesión no detectada" };
    }

    const result = (await executeQuery(
      `SELECT password AS "password" FROM admin WHERE correo = :1 FETCH FIRST 1 ROWS ONLY`,
      [session.user.email]
    )) as any[];

    const admin = result[0];

    if (!admin) {
      return { success: false, error: "Admin no encontrado" };
    }

    const isMatch = await bcrypt.compare(passwordIngresada, admin.password as string);

    return isMatch ? { success: true } : { success: false, error: "Clave incorrecta" };
  } catch (error) {
    console.error("Error en validación de Admin:", error);
    return { success: false, error: "Error de servidor" };
  }
}