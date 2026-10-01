import { randomUUID } from "node:crypto";

const DRIVE = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const MAX_PHOTOS = 3;

type Config = {
  folderId: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  expectedEmail: string;
};

export type DiaryPhoto = { id: string; name: string };
/** Identidade obtida no servidor, depois de autorizar o relato por RLS. */
export type DiaryPhotoEntry = { id: string; studentId: string };
export type DiaryPhotoCadet = { id: string; warName: string | null; studentNumber: number | null };
type DriveFolder = {
  id: string;
  name: string;
  parents?: string[];
  appProperties?: Record<string, string>;
};

export function diaryCadetFolderName(cadet: DiaryPhotoCadet) {
  const name =
    (cadet.warName ?? "Cadete")
      .replace(/[\/\\\x00-\x1f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) || "Cadete";
  return cadet.studentNumber == null
    ? name
    : `${name} — ${String(cadet.studentNumber).padStart(2, "0")}`;
}

export function diaryPhotosConfigured() {
  return Boolean(config());
}

function config(): Config | null {
  if (process.env.DIARY_PHOTOS_ENABLED !== "true") return null;
  const folderId = process.env.DIARY_PHOTOS_DRIVE_FOLDER_ID;
  const clientId = process.env.DIARY_PHOTOS_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.DIARY_PHOTOS_GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.DIARY_PHOTOS_GOOGLE_REFRESH_TOKEN;
  const expectedEmail = process.env.DIARY_PHOTOS_GOOGLE_EMAIL;
  if (!folderId || !clientId || !clientSecret || !refreshToken || !expectedEmail) return null;
  return { folderId, clientId, clientSecret, refreshToken, expectedEmail };
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function token(cfg: Config): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: cfg.refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Drive OAuth: ${response.status}`);
  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("Drive OAuth: token ausente");
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + Math.max(60, data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

async function drive(cfg: Config, path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(path.startsWith("https://") ? path : `${DRIVE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await token(cfg)}`, ...init.headers },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Drive API: ${response.status}`);
  return response;
}

let checkedUntil = 0;
let checkedWrite = false;

/** Recusa a pasta de teste enquanto ela permitir leitura por link. */
async function checkedConfig(requireWrite = false): Promise<Config> {
  const cfg = config();
  if (!cfg) throw new Error("Fotos do diário não configuradas");
  if (checkedUntil > Date.now()) {
    if (requireWrite && !checkedWrite) throw new Error("Pasta do diário sem permissão de escrita");
    return cfg;
  }
  const [about, folder] = await Promise.all([
    drive(cfg, "/about?fields=user(emailAddress)"),
    drive(
      cfg,
      `/files/${encodeURIComponent(cfg.folderId)}?fields=id,mimeType,trashed,capabilities(canAddChildren)&supportsAllDrives=true`,
    ),
  ]);
  const account = (await about.json()) as { user?: { emailAddress?: string } };
  const root = (await folder.json()) as {
    mimeType?: string;
    trashed?: boolean;
    capabilities?: { canAddChildren?: boolean };
  };
  if (account.user?.emailAddress?.toLowerCase() !== cfg.expectedEmail.toLowerCase())
    throw new Error("Conta Google do diário não corresponde à configuração");
  if (root.mimeType !== FOLDER || root.trashed) throw new Error("Pasta do diário indisponível");
  let page = "";
  do {
    const response = await drive(
      cfg,
      `/files/${encodeURIComponent(cfg.folderId)}/permissions?fields=permissions(type),nextPageToken&pageSize=100&supportsAllDrives=true${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`,
    );
    const access = (await response.json()) as {
      permissions?: { type: string }[];
      nextPageToken?: string;
    };
    if (
      !access.permissions ||
      access.permissions.some((permission) => ["anyone", "domain"].includes(permission.type))
    )
      throw new Error("Pasta do diário permite acesso externo");
    page = access.nextPageToken ?? "";
  } while (page);
  checkedWrite = root.capabilities?.canAddChildren === true;
  checkedUntil = Date.now() + 60_000;
  if (requireWrite && !checkedWrite) throw new Error("Pasta do diário sem permissão de escrita");
  return cfg;
}

function escaped(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/** Consulta paginada por identidade estável, independente do nome visível da pasta. */
async function folders(
  cfg: Config,
  parent: string,
  key?: string,
  value?: string,
): Promise<DriveFolder[]> {
  const property =
    key && value
      ? ` and appProperties has { key='${escaped(key)}' and value='${escaped(value)}' }`
      : "";
  const query = `'${escaped(parent)}' in parents and mimeType = '${FOLDER}'${property} and trashed = false`;
  const result: DriveFolder[] = [];
  let page = "";
  do {
    const params = new URLSearchParams({
      q: query,
      fields: "files(id,name,parents,appProperties),nextPageToken",
      pageSize: "100",
      orderBy: "createdTime,name",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (page) params.set("pageToken", page);
    const response = await drive(cfg, `/files?${params}`);
    const data = (await response.json()) as { files?: DriveFolder[]; nextPageToken?: string };
    result.push(...(data.files ?? []));
    page = data.nextPageToken ?? "";
  } while (page);
  return result;
}

// Reutiliza a criação em andamento nas requisições atendidas pela mesma instância.
// O provisionamento administrativo cria previamente uma pasta por cadete da turma.
const pendingFolders = new Map<string, Promise<string>>();
async function cadetFolder(cfg: Config, cadet: DiaryPhotoCadet): Promise<string> {
  const key = `${cfg.folderId}:${cadet.id}`;
  const pending = pendingFolders.get(key);
  if (pending) return pending;
  const operation = (async () => {
    const existing = await folders(cfg, cfg.folderId, "cfo_diary_student", cadet.id);
    const name = diaryCadetFolderName(cadet);
    if (existing[0]) {
      if (existing[0].name !== name)
        await drive(cfg, `/files/${encodeURIComponent(existing[0].id)}?supportsAllDrives=true`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
      return existing[0].id;
    }
    const response = await drive(cfg, "/files?fields=id&supportsAllDrives=true", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        mimeType: FOLDER,
        parents: [cfg.folderId],
        appProperties: { cfo_diary_student: cadet.id },
      }),
    });
    const folder = (await response.json()) as { id?: string };
    if (!folder.id) throw new Error("Drive não confirmou a pasta do cadete");
    return folder.id;
  })();
  pendingFolders.set(key, operation);
  try {
    return await operation;
  } finally {
    pendingFolders.delete(key);
  }
}

/** Provisionamento das pastas dos cadetes antes de mover os relatos antigos. */
export async function ensureDiaryCadetFolder(cadet: DiaryPhotoCadet): Promise<string> {
  return cadetFolder(await checkedConfig(true), cadet);
}

/** Inventário restrito às pastas de relatos que o aplicativo criou na raiz. */
export async function listLegacyDiaryPhotoEntryIds(): Promise<string[]> {
  const cfg = await checkedConfig();
  return [
    ...new Set(
      (await folders(cfg, cfg.folderId)).flatMap((folder) =>
        folder.appProperties?.cfo_diary_entry ? [folder.appProperties.cfo_diary_entry] : [],
      ),
    ),
  ];
}

async function entryFolders(cfg: Config, entry: DiaryPhotoEntry): Promise<DriveFolder[]> {
  const [cadets, legacy] = await Promise.all([
    folders(cfg, cfg.folderId, "cfo_diary_student", entry.studentId),
    folders(cfg, cfg.folderId, "cfo_diary_entry", entry.id),
  ]);
  const nested = await Promise.all(
    cadets.map((cadet) => folders(cfg, cadet.id, "cfo_diary_entry", entry.id)),
  );
  // Só admite a identidade do autor obtida no banco; nunca a de quem está visualizando.
  return [...nested.flat(), ...legacy].filter(
    (folder) =>
      !folder.appProperties?.cfo_diary_student ||
      folder.appProperties.cfo_diary_student === entry.studentId,
  );
}

async function prepareEntryFolders(
  cfg: Config,
  entry: DiaryPhotoEntry,
  cadet: DiaryPhotoCadet,
  create: boolean,
) {
  if (entry.studentId !== cadet.id) throw new Error("Cadete não corresponde ao autor do relato");
  const parent = await cadetFolder(cfg, cadet);
  const existing = await entryFolders(cfg, entry);
  for (const folder of existing) {
    if (!folder.parents?.includes(cfg.folderId)) continue;
    // Confere novamente o pai antes de mover e remove apenas a pasta raiz conhecida.
    const response = await drive(
      cfg,
      `/files/${encodeURIComponent(folder.id)}?fields=id,mimeType,parents,appProperties,trashed&supportsAllDrives=true`,
    );
    const current = (await response.json()) as DriveFolder & {
      mimeType?: string;
      trashed?: boolean;
    };
    if (
      current.trashed ||
      current.mimeType !== FOLDER ||
      current.appProperties?.cfo_diary_entry !== entry.id
    )
      throw new Error("Pasta do relato mudou durante a organização");
    if (current.parents?.includes(parent)) continue;
    if (!current.parents?.includes(cfg.folderId))
      throw new Error("Pasta do relato foi movida para outro local");
    const moved = await drive(
      cfg,
      `/files/${encodeURIComponent(folder.id)}?addParents=${encodeURIComponent(parent)}&removeParents=${encodeURIComponent(cfg.folderId)}&fields=id,parents&supportsAllDrives=true`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appProperties: { ...current.appProperties, cfo_diary_student: entry.studentId },
        }),
      },
    );
    const result = (await moved.json()) as { parents?: string[] };
    if (!result.parents?.includes(parent) || result.parents.includes(cfg.folderId))
      throw new Error("Drive não confirmou a organização do relato");
  }
  if (existing.length || !create) return existing.map((folder) => folder.id);
  const response = await drive(cfg, "/files?fields=id&supportsAllDrives=true", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: entry.id,
      mimeType: FOLDER,
      parents: [parent],
      appProperties: { cfo_diary_entry: entry.id, cfo_diary_student: entry.studentId },
    }),
  });
  const folder = (await response.json()) as { id?: string };
  if (!folder.id) throw new Error("Drive não confirmou a pasta do relato");
  return [folder.id];
}

/** Migração sem cópia/exclusão das fotos; preserva IDs e o acesso pelo aplicativo. */
export async function organizeDiaryPhotoEntry(
  entry: DiaryPhotoEntry,
  cadet: DiaryPhotoCadet,
): Promise<void> {
  await prepareEntryFolders(await checkedConfig(true), entry, cadet, false);
}

async function files(cfg: Config, folderId: string): Promise<DiaryPhoto[]> {
  const result: DiaryPhoto[] = [];
  let page = "";
  do {
    const params = new URLSearchParams({
      q: `'${escaped(folderId)}' in parents and trashed = false`,
      fields: "files(id,name,mimeType),nextPageToken",
      pageSize: "100",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (page) params.set("pageToken", page);
    const response = await drive(cfg, `/files?${params}`);
    const data = (await response.json()) as {
      files?: { id: string; name: string; mimeType: string }[];
      nextPageToken?: string;
    };
    result.push(
      ...(data.files ?? [])
        .filter((file) => file.mimeType === "image/jpeg")
        .map(({ id, name }) => ({ id, name })),
    );
    page = data.nextPageToken ?? "";
  } while (page);
  return result;
}

export async function listDiaryPhotos(entry: DiaryPhotoEntry): Promise<DiaryPhoto[]> {
  const cfg = await checkedConfig();
  const found = await entryFolders(cfg, entry);
  return (await Promise.all(found.map((folder) => files(cfg, folder.id)))).flat();
}

export async function uploadDiaryPhoto(
  entry: DiaryPhotoEntry,
  bytes: Uint8Array,
  cadet: DiaryPhotoCadet,
): Promise<DiaryPhoto> {
  const cfg = await checkedConfig(true);
  const folderIds = await prepareEntryFolders(cfg, entry, cadet, true);
  const folderId = folderIds[0];
  if (!folderId) throw new Error("Pasta do relato indisponível");
  if ((await Promise.all(folderIds.map((id) => files(cfg, id)))).flat().length >= MAX_PHOTOS)
    throw new RangeError("Limite de três fotos por relato");
  const name = `${randomUUID()}.jpg`;
  const boundary = `cfo-${randomUUID()}`;
  const header = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, mimeType: "image/jpeg", parents: [folderId] })}\r\n--${boundary}\r\nContent-Type: image/jpeg\r\n\r\n`,
  );
  const body = Buffer.concat([header, Buffer.from(bytes), Buffer.from(`\r\n--${boundary}--`)]);
  const response = await drive(
    cfg,
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name&supportsAllDrives=true",
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  const photo = (await response.json()) as DiaryPhoto;
  if (!photo.id) throw new Error("Drive não confirmou o envio");
  return photo;
}

async function checkedPhoto(cfg: Config, entry: DiaryPhotoEntry, photoId: string) {
  const found = await entryFolders(cfg, entry);
  if (!found.length) return false;
  const response = await drive(
    cfg,
    `/files/${encodeURIComponent(photoId)}?fields=id,mimeType,parents,trashed&supportsAllDrives=true`,
  );
  const file = (await response.json()) as {
    mimeType?: string;
    parents?: string[];
    trashed?: boolean;
  };
  return (
    !file.trashed &&
    file.mimeType === "image/jpeg" &&
    found.some((folder) => file.parents?.includes(folder.id))
  );
}

export async function readDiaryPhoto(
  entry: DiaryPhotoEntry,
  photoId: string,
): Promise<Uint8Array | null> {
  const cfg = await checkedConfig();
  if (!(await checkedPhoto(cfg, entry, photoId))) return null;
  const response = await drive(
    cfg,
    `/files/${encodeURIComponent(photoId)}?alt=media&supportsAllDrives=true`,
  );
  return new Uint8Array(await response.arrayBuffer());
}

export async function deleteDiaryPhoto(entry: DiaryPhotoEntry, photoId: string): Promise<boolean> {
  const cfg = await checkedConfig(true);
  if (!(await checkedPhoto(cfg, entry, photoId))) return false;
  await drive(cfg, `/files/${encodeURIComponent(photoId)}?supportsAllDrives=true`, {
    method: "DELETE",
  });
  return true;
}

export async function deleteDiaryPhotoFolder(entry: DiaryPhotoEntry): Promise<void> {
  const cfg = await checkedConfig(true);
  const found = await entryFolders(cfg, entry);
  for (const folder of found)
    await drive(cfg, `/files/${encodeURIComponent(folder.id)}?supportsAllDrives=true`, {
      method: "DELETE",
    });
}
