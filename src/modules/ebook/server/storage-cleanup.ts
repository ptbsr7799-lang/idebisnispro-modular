import { prisma } from "@/modules/database/server/prisma";
import { supabaseAdmin, EBOOKS_BUCKET, EBOOKS_HTML_BUCKET, IMAGES_BUCKET } from "@/modules/database/server/supabase-admin";

type EbookStorageAssets = {
  coverUrl?: string | null;
  pdfUrl?: string | null;
  htmlUrl?: string | null;
};

function storagePathFromUrl(value: string | null | undefined, bucket: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const configuredUrl = process.env.SUPABASE_URL;
    if (!configuredUrl || url.origin !== new URL(configuredUrl).origin) return null;
    const prefix = "/storage/v1/object/";
    if (!url.pathname.startsWith(prefix)) return null;
    const remainder = url.pathname.slice(prefix.length);
    const segments = remainder.split("/");
    if (!["public", "sign", "authenticated"].includes(segments[0]) || segments[1] !== bucket) return null;
    const path = decodeURIComponent(segments.slice(2).join("/"));
    if (!path || path.split("/").some((part) => !part || part === "." || part === "..")) return null;
    return path;
  } catch {
    return null;
  }
}

function storagePathFromReference(value: string | null | undefined, bucket: string): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return storagePathFromUrl(value, bucket);
  const path = value.trim();
  if (!path || path.startsWith("/") || path.includes("\\") || path.includes("?") || path.includes("#") || path.includes("%")) return null;
  if (path.split("/").some((part) => !part || part === "." || part === ".." || part.trim() !== part)) return null;
  return path;
}

export async function removeReplacedEbookAssets(
  previous: EbookStorageAssets,
  current: EbookStorageAssets,
  excludeEbookId?: string
): Promise<boolean> {
  const oldValues = [previous.coverUrl, previous.pdfUrl, previous.htmlUrl].filter(
    (value): value is string => Boolean(value)
  );
  const otherEbooks = oldValues.length
    ? await prisma.ebook.findMany({
        where: {
          ...(excludeEbookId ? { id: { not: excludeEbookId } } : {}),
          OR: [
            ...(previous.coverUrl ? [{ coverUrl: previous.coverUrl }] : []),
            ...(previous.pdfUrl ? [{ pdfUrl: previous.pdfUrl }] : []),
            ...(previous.htmlUrl ? [{ htmlUrl: previous.htmlUrl }] : []),
          ],
        },
        select: { coverUrl: true, pdfUrl: true, htmlUrl: true },
      })
    : [];
  const stillReferenced = new Set(
    otherEbooks.flatMap((ebook) => [ebook.coverUrl, ebook.pdfUrl, ebook.htmlUrl]).filter(
      (value): value is string => Boolean(value)
    )
  );

  const candidates = [
    { bucket: IMAGES_BUCKET, oldValue: previous.coverUrl, newValue: current.coverUrl, getPath: (v: string | null | undefined) => storagePathFromUrl(v, IMAGES_BUCKET) },
    { bucket: EBOOKS_BUCKET, oldValue: previous.pdfUrl, newValue: current.pdfUrl, getPath: (v: string | null | undefined) => storagePathFromReference(v, EBOOKS_BUCKET) },
    { bucket: EBOOKS_HTML_BUCKET, oldValue: previous.htmlUrl, newValue: current.htmlUrl, getPath: (v: string | null | undefined) => storagePathFromReference(v, EBOOKS_HTML_BUCKET) },
  ];

  let allRemoved = true;
  for (const item of candidates) {
    if (!item.oldValue || item.oldValue === item.newValue || stillReferenced.has(item.oldValue)) continue;
    const oldPath = item.getPath(item.oldValue);
    if (!oldPath) continue;
    const { error } = await supabaseAdmin.storage.from(item.bucket).remove([oldPath]);
    if (error) {
      allRemoved = false;
      console.error("Gagal menghapus file ebook lama dari bucket " + item.bucket + ":", oldPath, error);
    }
  }
  return allRemoved;
}
