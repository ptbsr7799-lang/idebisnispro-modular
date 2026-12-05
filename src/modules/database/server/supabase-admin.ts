import "server-only";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error("SUPABASE_URL belum diatur di file .env");
}

if (!supabaseServiceRoleKey) {
  throw new Error(
    "SUPABASE_SERVICE_ROLE_KEY belum diatur di file .env"
  );
}

export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  }
);

// Bucket khusus file PDF ebook lama.
export const EBOOKS_BUCKET = "ebooks-pdf";

// Bucket khusus file HTML ebook baru.
export const EBOOKS_HTML_BUCKET = "ebooks-html";

// Bucket publik untuk gambar sampul produk ebook.
export const IMAGES_BUCKET = "images";
