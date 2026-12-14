import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

import { authorizeApiRequest } from "@/lib/auth/api-authorization";
import { USER_ROLES } from "@/lib/auth/roles";
import { jsonError, jsonSuccess } from "@/lib/api/response";

const ALLOWED_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request) {
  const authorization = await authorizeApiRequest([USER_ROLES.OWNER]);

  if (!authorization.user) {
    return jsonError(
      new Error(authorization.error),
      authorization.status,
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("image");

    if (!(file instanceof File)) {
      return jsonError(new Error("File gambar wajib dipilih."), 400);
    }

    const extension = ALLOWED_TYPES.get(file.type);

    if (!extension) {
      return jsonError(
        new Error("Format gambar harus JPEG, PNG, atau WebP."),
        400,
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return jsonError(
        new Error("Ukuran gambar maksimal 5 MB."),
        400,
      );
    }

    const filename = `${randomUUID()}${extension}`;
    const uploadDirectory = join(process.cwd(), "public", "uploads");
    const filePath = join(uploadDirectory, filename);
    const bytes = Buffer.from(await file.arrayBuffer());

    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(filePath, bytes);

    return jsonSuccess(
      {
        url: `/uploads/${filename}`,
        filename,
      },
      201,
    );
  } catch (error) {
    return jsonError(error, 400);
  }
}
