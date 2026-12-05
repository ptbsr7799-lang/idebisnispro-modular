
import { prisma } from "@/modules/database/server/prisma";

export type ContentModerationResult = {
  needsReview: boolean;
  matchedWords: string[];
};

function normalizeText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("id-ID")
    .trim()
    .replace(/\s+/g, " ");
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Mencocokkan kata utuh atau frasa.
 * Huruf besar/kecil tidak dibedakan.
 * Contoh: "bisnis palsu" cocok dengan "BISNIS   PALSU".
 */
function matchesFilterWord(content: string, filterWord: string): boolean {
  const normalizedWord = normalizeText(filterWord);

  if (!normalizedWord) {
    return false;
  }

  const pattern = normalizedWord
    .split(" ")
    .map(escapeRegex)
    .join("\\s+");

  const regex = new RegExp(
    `(^|[^\\p{L}\\p{N}_])${pattern}(?=$|[^\\p{L}\\p{N}_])`,
    "u"
  );

  return regex.test(content);
}

/**
 * Mengambil hanya filter yang aktif dari database.
 * Fungsi ini dapat digunakan kembali oleh komentar artikel
 * dan nantinya oleh postingan atau chat forum.
 */
export async function contentNeedsReview(
  content: string
): Promise<ContentModerationResult> {
  const normalizedContent = normalizeText(content);

  if (!normalizedContent) {
    return {
      needsReview: false,
      matchedWords: [],
    };
  }

  const filters = await prisma.contentFilterWord.findMany({
    where: {
      isActive: true,
    },
    select: {
      word: true,
    },
  });

  const matchedWords = filters
    .filter((filter) =>
      matchesFilterWord(normalizedContent, filter.word)
    )
    .map((filter) => filter.word);

  return {
    needsReview: matchedWords.length > 0,
    matchedWords,
  };
}
