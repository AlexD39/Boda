import { adminPinIsValid } from "../../../lib/db";
import { uploadGalleryImage } from "../../../lib/supabase-storage";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!adminPinIsValid(request)) return Response.json({ error: "NIP incorrecto" }, { status: 401 });

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return Response.json({ error: "Selecciona una imagen" }, { status: 400 });
    }

    return Response.json(await uploadGalleryImage(file), { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "No fue posible subir la imagen" },
      { status: 500 },
    );
  }
}
