import { getDiaryPhotoAccess } from "@/modules/internship-management/infrastructure/diaryPhotoAccess";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  deleteDiaryPhoto,
  readDiaryPhoto,
} from "@/modules/internship-management/infrastructure/diaryPhotosDrive";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const invalid = () => NextResponse.json({ error: "Foto não encontrada." }, { status: 404 });

async function access(id: string, photoId: string) {
  if (
    !z.string().uuid().safeParse(id).success ||
    !z
      .string()
      .regex(/^[A-Za-z0-9_-]{10,160}$/)
      .safeParse(photoId).success
  )
    return null;
  return getDiaryPhotoAccess(id);
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string; photoId: string } },
) {
  const state = await access(params.id, params.photoId);
  if (!state) return invalid();
  try {
    const photo = await readDiaryPhoto(state.entry, params.photoId);
    if (!photo) return invalid();
    return new NextResponse(new Uint8Array(photo).buffer, {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Foto temporariamente indisponível." }, { status: 503 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string; photoId: string } },
) {
  const state = await access(params.id, params.photoId);
  if (!state?.owner) return invalid();
  try {
    if (!(await deleteDiaryPhoto(state.entry, params.photoId))) return invalid();
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "Não foi possível excluir a foto." }, { status: 503 });
  }
}
