
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/modules/database/server/prisma";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/modules/authentication/server/auth";
import {
  supabaseAdmin,
  EBOOKS_HTML_BUCKET,
} from "@/modules/database/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

async function getAdmin(request: NextRequest) {
  const session = verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value
  );

  if (!session) {
    return {
      response: NextResponse.json(
        {
          success: false,
          message: "Silakan login terlebih dahulu.",
        },
        { status: 401 }
      ),
    };
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      role: true,
    },
  });

  if (!admin || admin.role !== "ADMIN") {
    return {
      response: NextResponse.json(
        {
          success: false,
          message: "Akses khusus admin.",
        },
        { status: 403 }
      ),
    };
  }

  return { admin };
}

export async function POST(request: NextRequest) {
  try {
    // 1. Verifikasi akses admin.
    const access = await getAdmin(request);

    if ("response" in access) {
      return access.response;
    }

    // 2. Ambil file dari FormData.
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          success: false,
          message: "File HTML belum dipilih.",
        },
        { status: 400 }
      );
    }

    // 3. Validasi nama dan ekstensi.
    if (!file.name.toLowerCase().endsWith(".html")) {
      return NextResponse.json(
        {
          success: false,
          message: "File harus menggunakan ekstensi .html.",
        },
        { status: 400 }
      );
    }

    // 4. Validasi MIME type.
    if (file.type !== "text/html") {
      return NextResponse.json(
        {
          success: false,
          message: "Tipe file harus text/html.",
        },
        { status: 400 }
      );
    }

    // 5. Validasi ukuran file.
    if (file.size === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "File HTML kosong.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          message: "Ukuran file HTML maksimal 10 MB.",
        },
        { status: 400 }
      );
    }

    // 6. Baca dan periksa isi file.
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);
    const htmlContent = fileBuffer.toString("utf8");

    if (
      htmlContent.includes("\u0000") ||
      !/<html[\s>]/i.test(htmlContent)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Isi file tidak dikenali sebagai dokumen HTML.",
        },
        { status: 400 }
      );
    }

    // 7. Buat nama file unik agar file lama tidak tertimpa.
    const filePath = `${crypto.randomUUID()}.html`;

    // 8. Upload ke bucket privat Supabase.
    const { error } = await supabaseAdmin.storage
      .from(EBOOKS_HTML_BUCKET)
      .upload(filePath, fileBuffer, {
        contentType: "text/html",
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      console.error("Upload HTML Supabase gagal:", error);

      return NextResponse.json(
        {
          success: false,
          message: "File HTML gagal diunggah ke penyimpanan.",
        },
        { status: 500 }
      );
    }

    // 9. Kembalikan path, bukan URL publik.
    return NextResponse.json(
      {
        success: true,
        message: "File HTML berhasil diunggah.",
        data: {
          htmlUrl: filePath,
          fileName: file.name,
          size: file.size,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Kesalahan API upload HTML:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Terjadi kesalahan saat mengunggah file HTML.",
      },
      { status: 500 }
    );
  }
}
