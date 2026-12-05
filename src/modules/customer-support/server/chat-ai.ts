import { prisma } from "@/modules/database/server/prisma";
import { decryptProviderApiKey } from "@/modules/ai-provider/server/credentials";
import { generateProviderJson, type AIProviderConfigInput } from "@/modules/ai-provider/server/client";

type Article = {
  id: string;
  category: string;
  question: string;
  answer: string;
  keywords: string[];
};

const STOP_WORDS = new Set([
  "yang", "dan", "atau", "untuk", "dari", "dengan", "bagaimana", "gimana",
  "cara", "saya", "aku", "anda", "kamu", "apa", "ini", "itu", "bisa",
  "apakah", "mengapa", "kenapa", "dimana", "mana", "sudah", "belum",
  "tolong", "mohon", "dong", "ya", "nih", "sih", "tentang", "mengenai",
  "idebisnispro",
]);

function words(value: string) {
  const normalized = value.toLocaleLowerCase("id-ID")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/customer service|layanan pelanggan/g, " cs ")
    .replace(/buku digital|buku elektronik|e[ -]?book/g, " ebook ")
    .replace(/top[ -]?up|isi ulang/g, " poin ")
    .replace(/pembelian|membeli|pemesanan|memesan/g, " beli ")
    .replace(/pembayaran|membayar|transfer|qris|midtrans/g, " bayar ")
    .replace(/kata sandi|password/g, " password ")
    .replace(/tautan|link/g, " link ")
    .replace(/kode referal|kode referral|ajak teman|mengajak teman/g, " referral ")
    .replace(/lokasi usaha|tempat usaha|tempat jualan|lokasi jualan/g, " lokasi bisnis ")
    .replace(/ide usaha|gagasan bisnis|generator ide bisnis|buat ide bisnis/g, " ide bisnis ")
    .replace(/registrasi|mendaftar|buat akun|membuat akun/g, " daftar ")
    .replace(/masuk akun|log ?in/g, " login ")
    .replace(/menghubungi/g, " hubungi ")
    .replace(/menggunakan/g, " gunakan ")
    .replace(/membaca/g, " baca ")
    .replace(/membuka/g, " buka ")
    .replace(/mengakses/g, " akses ")
    .replace(/transaksi/g, " pesanan ")
    .replace(/perpustakaan/g, " ebook ")
    .replace(/tidak dapat|nggak bisa|enggak bisa/g, " gagal ")
    .replace(/gimana/g, " bagaimana ");
  return normalized
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

export function rankSupportArticles(question: string, articles: Article[]) {
  const queryWords = [...new Set(words(question))];
  if (!queryWords.length) return [];
  return articles.map((article) => {
    const questionWords = new Set(words(article.question));
    const keywordWords = new Set(words(article.keywords.join(" ")));
    const categoryWords = new Set(words(article.category));
    const answerWords = new Set(words(article.answer));
    let score = 0;
    let matched = 0;
    for (const word of queryWords) {
      let weight = 0;
      if (questionWords.has(word)) weight = 4;
      else if (keywordWords.has(word)) weight = 3;
      else if (categoryWords.has(word)) weight = 1.5;
      else if (answerWords.has(word)) weight = 0.25;
      if (weight > 0) {
        score += weight;
        matched += 1;
      }
    }
    return { article, score, coverage: matched / queryWords.length };
  }).filter((item) => item.score >= 2 && (queryWords.length <= 2 || item.coverage >= 0.2))
    .sort((a, b) => b.score - a.score || b.coverage - a.coverage)
    .slice(0, 8);
}

async function activeProviders(): Promise<AIProviderConfigInput[]> {
  const now = new Date();
  const saved = await prisma.aIProviderConfig.findMany({
    where: { isActive: true, OR: [{ cooldownUntil: null }, { cooldownUntil: { lte: now } }] },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
  });
  const providers: AIProviderConfigInput[] = [];
  for (const row of saved) {
    try {
      providers.push({
        id: row.id, name: row.name, provider: row.provider, baseUrl: row.baseUrl,
        model: row.model, apiKey: decryptProviderApiKey(row.encryptedApiKey),
      });
    } catch (error) {
      console.error("Kredensial chatbot tidak dapat dibuka:", row.id, error);
    }
  }

  const hasSavedGemini = saved.some((row) => row.provider.toUpperCase() === "GEMINI");
  const legacyKey = process.env.GEMINI_API_KEY?.trim();
  if (legacyKey && !hasSavedGemini) {
    const settings = await prisma.aISettings.findFirst({ orderBy: { updatedAt: "desc" } });
    providers.push({
      id: "support-legacy-gemini", name: "Gemini ENV", provider: "GEMINI",
      baseUrl: null, model: settings?.model || "gemini-3.5-flash", apiKey: legacyKey,
    });
  }
  return providers;
}

const NO_MATCH_ANSWER = "Saya belum menemukan informasi yang cukup untuk menjawab pertanyaan tersebut. Boleh jelaskan bagian yang ingin Anda ketahui? Jika pertanyaan berkaitan dengan transaksi atau Anda ingin berbicara dengan petugas, saya bisa mengarahkan ke Customer Service.";

async function findSemanticArticles(
  question: string,
  articles: Article[],
  providers: AIProviderConfigInput[],
): Promise<Article[]> {
  if (!articles.length || !providers.length) return [];
  const catalog = articles.map((article) => ({
    id: article.id,
    category: article.category,
    question: article.question,
    keywords: article.keywords,
  }));
  const prompt = [
    "Anda adalah mesin pencari artikel FAQ untuk IdeBisnisPro, bukan penjawab pertanyaan.",
    "Cocokkan maksud pertanyaan pengguna dengan artikel meskipun kata, ejaan, singkatan, atau susunan kalimat berbeda. Pahami bahasa Indonesia sehari-hari dan sinonim.",
    "Pilih maksimal 5 artikel yang benar-benar relevan. Jangan memilih artikel hanya karena memiliki satu kata umum yang sama. Jika tidak ada artikel yang cukup relevan, kembalikan array kosong.",
    "Gunakan hanya ID yang benar-benar ada pada katalog. Kembalikan JSON valid dengan bentuk {\"articleIds\":[\"id-artikel\"]}.",
    "PERTANYAAN PENGGUNA: " + question,
    "KATALOG FAQ: " + JSON.stringify(catalog),
  ].join("\n\n");

  for (const provider of providers) {
    try {
      const result = await generateProviderJson(provider, prompt);
      const ids = Array.isArray(result.articleIds)
        ? result.articleIds.filter((id): id is string => typeof id === "string").slice(0, 5)
        : [];
      const selected = ids
        .map((id) => articles.find((article) => article.id === id))
        .filter((article): article is Article => Boolean(article));
      if (selected.length) return selected;
    } catch (error) {
      console.error("Pencarian FAQ semantik gagal:", provider.name, error);
    }
  }
  return [];
}

export async function answerFromKnowledge(question: string, articles: Article[]) {
  const normalizedQuestion = question.toLocaleLowerCase("id-ID").trim();
  if (/^(halo|hai|hi|hello|helo|selamat pagi|selamat siang|selamat sore|selamat malam|assalamualaikum)[!.\s]*$/i.test(normalizedQuestion)) {
    return {
      answer: "Halo! 👋 Selamat datang di Pusat Bantuan IdeBisnisPro. Saya siap membantu menjawab pertanyaan seputar ebook, pembayaran, poin AI, fitur bisnis, dan referral. Apa yang ingin Anda ketahui?",
      matchedArticleIds: [] as string[],
      aiUsed: false,
    };
  }

  const ranked = rankSupportArticles(question, articles);
  let providers: AIProviderConfigInput[] = [];
  try {
    providers = await activeProviders();
  } catch (error) {
    console.error("Konfigurasi AI chatbot gagal dimuat:", error);
  }

  // Jika hasil kata kunci kosong atau keyakinannya rendah, minta AI mencari FAQ
  // berdasarkan makna dari katalog artikel, bukan langsung menampilkan fallback.
  const needsSemanticSearch = !ranked.length ||
    ranked[0].coverage < 0.45 ||
    (ranked[0].score < 5 && ranked[0].coverage < 0.8);
  let semantic: Article[] = [];
  if (needsSemanticSearch) {
    semantic = await findSemanticArticles(question, articles, providers);
  }

  const selectedById = new Map<string, Article>();
  for (const article of semantic) selectedById.set(article.id, article);
  for (const item of ranked) selectedById.set(item.article.id, item.article);
  const selected = [...selectedById.values()].slice(0, 5);

  if (!selected.length) {
    return {
      answer: NO_MATCH_ANSWER,
      matchedArticleIds: [] as string[],
      aiUsed: false,
    };
  }

  const context = selected.map((article) => ({
    category: article.category, question: article.question, answer: article.answer,
  }));
  const fallback = selected[0].answer;
  const prompt = [
    "Anda adalah asisten layanan pelanggan resmi IdeBisnisPro. Jawab dalam bahasa Indonesia yang ramah, ringkas, dan mudah dipahami.",
    "Artikel berikut sudah dipilih karena relevan dengan maksud pertanyaan. Gunakan HANYA fakta dari BASIS PENGETAHUAN. Jangan menambah harga, nomor, masa proses, kebijakan, status transaksi, jaminan, atau langkah yang tidak tertulis di sana.",
    "Jika basis pengetahuan tidak cukup untuk menjawab, katakan dengan jelas bahwa informasi belum tersedia dan sarankan menghubungi Customer Service.",
    "Jangan pernah mengaku telah memeriksa atau mengubah transaksi, pembayaran, saldo, poin, atau akun. Jangan meminta PIN, OTP, kata sandi, atau data kartu.",
    "Jika ada beberapa artikel yang relevan, gabungkan informasi yang saling melengkapi tanpa mengulang. Jangan mencampur informasi dari topik yang berbeda.",
    "Kembalikan hanya JSON valid dengan bentuk {\"answer\":\"jawaban\"}.",
    "PERTANYAAN PENGGUNA: " + question,
    "BASIS PENGETAHUAN: " + JSON.stringify(context),
  ].join("\n\n");

  for (const provider of providers) {
    try {
      const result = await generateProviderJson(provider, prompt);
      const answer = typeof result.answer === "string" ? result.answer.trim() : "";
      if (answer && answer.length <= 4000) {
        return { answer, matchedArticleIds: selected.map((article) => article.id), aiUsed: true };
      }
    } catch (error) {
      console.error("Penyedia AI chatbot gagal:", provider.name, error);
    }
  }

  return {
    answer: fallback,
    matchedArticleIds: selected.map((article) => article.id),
    aiUsed: false,
  };
}
