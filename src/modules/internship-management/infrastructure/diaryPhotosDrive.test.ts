import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const json = (value: unknown) =>
  new Response(JSON.stringify(value), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

describe("acesso à pasta de fotos", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("DIARY_PHOTOS_ENABLED", "true");
    vi.stubEnv("DIARY_PHOTOS_DRIVE_FOLDER_ID", "root-folder");
    vi.stubEnv("DIARY_PHOTOS_GOOGLE_CLIENT_ID", "client");
    vi.stubEnv("DIARY_PHOTOS_GOOGLE_CLIENT_SECRET", "secret");
    vi.stubEnv("DIARY_PHOTOS_GOOGLE_REFRESH_TOKEN", "refresh");
    vi.stubEnv("DIARY_PHOTOS_GOOGLE_EMAIL", "owner@example.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("bloqueia a consulta se o Drive permitir acesso por link", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("oauth2.googleapis.com")) return json({ access_token: "token" });
      if (url.includes("/about?")) return json({ user: { emailAddress: "owner@example.com" } });
      if (url.includes("/permissions?"))
        return json({ permissions: [{ type: "user" }, { type: "anyone" }] });
      return json({
        mimeType: "application/vnd.google-apps.folder",
        capabilities: { canAddChildren: true },
      });
    });
    vi.stubGlobal("fetch", fetcher);
    const { listDiaryPhotos } = await import("./diaryPhotosDrive");
    await expect(listDiaryPhotos({ id: "entry-id", studentId: "student-id" })).rejects.toThrow(
      "acesso externo",
    );
    expect(fetcher.mock.calls.some(([url]) => url.includes("/files?q="))).toBe(false);
  });

  it("bloqueia a conta Google errada antes de acessar arquivos", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("oauth2.googleapis.com")) return json({ access_token: "token" });
      if (url.includes("/about?")) return json({ user: { emailAddress: "other@example.com" } });
      return json({
        mimeType: "application/vnd.google-apps.folder",
        capabilities: { canAddChildren: true },
      });
    });
    vi.stubGlobal("fetch", fetcher);
    const { listDiaryPhotos } = await import("./diaryPhotosDrive");
    await expect(listDiaryPhotos({ id: "entry-id", studentId: "student-id" })).rejects.toThrow(
      "Conta Google",
    );
  });
});

type DriveItem = {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  appProperties?: Record<string, string>;
  trashed?: boolean;
};
const FOLDER = "application/vnd.google-apps.folder";
const cadet = { id: "cadet-1", warName: "SILVA", studentNumber: 1 };
const entry = { id: "entry-1", studentId: cadet.id };

function fakeDrive(initial: DriveItem[] = []) {
  const items = new Map(initial.map((item) => [item.id, structuredClone(item)]));
  let nextId = 0;
  const fetcher = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const method = init.method ?? "GET";
    if (url.hostname === "oauth2.googleapis.com") return json({ access_token: "token" });
    if (url.pathname.endsWith("/about"))
      return json({ user: { emailAddress: "owner@example.com" } });
    if (url.pathname.endsWith("/permissions")) return json({ permissions: [{ type: "user" }] });
    if (url.pathname.endsWith("/files/root-folder"))
      return json({ mimeType: FOLDER, capabilities: { canAddChildren: true } });
    if (url.pathname === "/upload/drive/v3/files") {
      const metadata = JSON.parse(
        Buffer.from(init.body as Uint8Array)
          .toString()
          .split("\r\n\r\n")[1]!
          .split("\r\n")[0]!,
      );
      const file = { ...metadata, id: `photo-${++nextId}` };
      items.set(file.id, file);
      return json({ id: file.id, name: file.name });
    }
    if (url.pathname === "/drive/v3/files" && method === "POST") {
      const file = { ...JSON.parse(init.body as string), id: `folder-${++nextId}` };
      items.set(file.id, file);
      return json(file);
    }
    if (url.pathname === "/drive/v3/files" && method === "GET") {
      const query = url.searchParams.get("q")!;
      const parent = query.match(/^'([^']+)' in parents/)![1]!;
      const property = query.match(/key='([^']+)' and value='([^']+)'/);
      return json({
        files: [...items.values()].filter(
          (file) =>
            file.parents.includes(parent) &&
            !file.trashed &&
            (!query.includes("mimeType") || file.mimeType === FOLDER) &&
            (!property || file.appProperties?.[property[1]!] === property[2]),
        ),
      });
    }
    const id = url.pathname.split("/").at(-1)!;
    const item = items.get(id);
    if (!item) return new Response(null, { status: 404 });
    if (method === "DELETE") {
      items.delete(id);
      return new Response(null, { status: 204 });
    }
    if (method === "PATCH") {
      Object.assign(item, JSON.parse(init.body as string));
      const remove = url.searchParams.get("removeParents");
      const add = url.searchParams.get("addParents");
      if (remove) item.parents = item.parents.filter((parent) => parent !== remove);
      if (add) item.parents.push(add);
      return json(item);
    }
    if (url.searchParams.get("alt") === "media") return new Response(new Uint8Array([1, 2, 3]));
    return json(item);
  });
  vi.stubGlobal("fetch", fetcher);
  return { items, fetcher };
}

function legacyFolder(): DriveItem {
  return {
    id: "old-entry-folder",
    name: entry.id,
    mimeType: FOLDER,
    parents: ["root-folder"],
    appProperties: { cfo_diary_entry: entry.id },
  };
}
function oldPhoto(): DriveItem {
  return {
    id: "old-photo",
    name: "original.jpg",
    mimeType: "image/jpeg",
    parents: ["old-entry-folder"],
  };
}

describe("pastas por cadete", () => {
  beforeEach(() => {
    vi.resetModules();
    for (const [key, value] of Object.entries({
      DIARY_PHOTOS_ENABLED: "true",
      DIARY_PHOTOS_DRIVE_FOLDER_ID: "root-folder",
      DIARY_PHOTOS_GOOGLE_CLIENT_ID: "client",
      DIARY_PHOTOS_GOOGLE_CLIENT_SECRET: "secret",
      DIARY_PHOTOS_GOOGLE_REFRESH_TOKEN: "refresh",
      DIARY_PHOTOS_GOOGLE_EMAIL: "owner@example.com",
    }))
      vi.stubEnv(key, value);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("salva fotos de dois relatos na mesma pasta identificada por cadete", async () => {
    const { items } = fakeDrive();
    const { uploadDiaryPhoto, listDiaryPhotos } = await import("./diaryPhotosDrive");
    const first = await uploadDiaryPhoto(entry, new Uint8Array([1]), cadet);
    await uploadDiaryPhoto({ ...entry, id: "entry-2" }, new Uint8Array([2]), cadet);
    const cadetFolders = [...items.values()].filter((item) => item.parents.includes("root-folder"));
    expect(cadetFolders).toHaveLength(1);
    expect(cadetFolders[0]).toMatchObject({
      name: "SILVA — 01",
      appProperties: { cfo_diary_student: cadet.id },
    });
    const entryFolders = [...items.values()].filter((item) =>
      item.parents.includes(cadetFolders[0]!.id),
    );
    expect(entryFolders).toHaveLength(2);
    expect(await listDiaryPhotos(entry)).toEqual([first]);
  });

  it("reutiliza a identidade quando o nome muda e não confunde cadetes homônimos", async () => {
    const { items } = fakeDrive();
    const { ensureDiaryCadetFolder } = await import("./diaryPhotosDrive");
    const id = await ensureDiaryCadetFolder(cadet);
    expect(await ensureDiaryCadetFolder({ ...cadet, warName: "NOVO NOME" })).toBe(id);
    expect(items.get(id)?.name).toBe("NOVO NOME — 01");
    expect(await ensureDiaryCadetFolder({ ...cadet, id: "outro-cadete" })).not.toBe(id);
  });

  it("coalesce a criação simultânea de uma pasta na mesma instância", async () => {
    const { items } = fakeDrive();
    const { ensureDiaryCadetFolder } = await import("./diaryPhotosDrive");
    const ids = await Promise.all([ensureDiaryCadetFolder(cadet), ensureDiaryCadetFolder(cadet)]);
    expect(ids[0]).toBe(ids[1]);
    expect(items.size).toBe(1);
  });

  it("lista e lê o formato antigo sem mover arquivos durante GET", async () => {
    const { fetcher } = fakeDrive([legacyFolder(), oldPhoto()]);
    const { listDiaryPhotos, readDiaryPhoto } = await import("./diaryPhotosDrive");
    expect(await listDiaryPhotos(entry)).toEqual([{ id: "old-photo", name: "original.jpg" }]);
    expect(await readDiaryPhoto(entry, "old-photo")).toEqual(new Uint8Array([1, 2, 3]));
    expect(
      fetcher.mock.calls.filter(
        ([url, init]) =>
          url.includes("www.googleapis.com") && init?.method && init.method !== "GET",
      ),
    ).toHaveLength(0);
  });

  it("move a pasta antiga sem recriar fotos nem mudar seus IDs", async () => {
    const { items, fetcher } = fakeDrive([legacyFolder(), oldPhoto()]);
    const { organizeDiaryPhotoEntry, listDiaryPhotos } = await import("./diaryPhotosDrive");
    await organizeDiaryPhotoEntry(entry, cadet);
    const parent = items.get("old-entry-folder")!.parents[0]!;
    expect(items.get(parent)?.name).toBe("SILVA — 01");
    expect(items.get("old-photo")?.parents).toEqual(["old-entry-folder"]);
    expect(await listDiaryPhotos(entry)).toEqual([{ id: "old-photo", name: "original.jpg" }]);
    expect(
      fetcher.mock.calls.some(
        ([url]) => url.includes("addParents=") && url.includes("removeParents=root-folder"),
      ),
    ).toBe(true);
    await organizeDiaryPhotoEntry(entry, cadet);
    expect(items.size).toBe(3);
  });

  it("inventário da migração ignora pastas de cadetes e pastas sem etiqueta do aplicativo", async () => {
    fakeDrive([
      legacyFolder(),
      {
        id: "cadet-folder",
        name: "SILVA — 01",
        mimeType: FOLDER,
        parents: ["root-folder"],
        appProperties: { cfo_diary_student: cadet.id },
      },
      { id: "unrelated", name: "Documentos", mimeType: FOLDER, parents: ["root-folder"] },
    ]);
    const { listLegacyDiaryPhotoEntryIds } = await import("./diaryPhotosDrive");
    expect(await listLegacyDiaryPhotoEntryIds()).toEqual([entry.id]);
  });

  it("recusa usar a pasta de outro cadete no upload", async () => {
    const { items } = fakeDrive();
    const { uploadDiaryPhoto } = await import("./diaryPhotosDrive");
    await expect(
      uploadDiaryPhoto(entry, new Uint8Array([1]), { ...cadet, id: "outro" }),
    ).rejects.toThrow("autor");
    expect(items.size).toBe(0);
  });

  it("foto de outro relato não pode ser lida ou excluída pelo ID", async () => {
    fakeDrive([legacyFolder(), { ...oldPhoto(), parents: ["other-entry-folder"] }]);
    const { readDiaryPhoto, deleteDiaryPhoto } = await import("./diaryPhotosDrive");
    expect(await readDiaryPhoto(entry, "old-photo")).toBeNull();
    expect(await deleteDiaryPhoto(entry, "old-photo")).toBe(false);
  });

  it("exclui somente a subpasta do relato, preservando cadete e outros relatos", async () => {
    const { items } = fakeDrive();
    const { uploadDiaryPhoto, deleteDiaryPhotoFolder, listDiaryPhotos } =
      await import("./diaryPhotosDrive");
    await uploadDiaryPhoto(entry, new Uint8Array([1]), cadet);
    const other = { ...entry, id: "entry-2" };
    const photo = await uploadDiaryPhoto(other, new Uint8Array([1]), cadet);
    await deleteDiaryPhotoFolder(entry);
    expect([...items.values()].filter((item) => item.mimeType === FOLDER)).toHaveLength(2);
    expect(await listDiaryPhotos(entry)).toEqual([]);
    expect(await listDiaryPhotos(other)).toEqual([photo]);
  });

  it("conserva o limite de três fotos depois de reorganizar", async () => {
    fakeDrive([legacyFolder(), oldPhoto()]);
    const { uploadDiaryPhoto, listDiaryPhotos } = await import("./diaryPhotosDrive");
    await uploadDiaryPhoto(entry, new Uint8Array([1]), cadet);
    await uploadDiaryPhoto(entry, new Uint8Array([1]), cadet);
    await expect(uploadDiaryPhoto(entry, new Uint8Array([1]), cadet)).rejects.toThrow("três fotos");
    expect(await listDiaryPhotos(entry)).toHaveLength(3);
  });
});
