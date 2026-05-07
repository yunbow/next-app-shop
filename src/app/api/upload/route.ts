import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { R2_ENABLED, generateStorageKey, uploadToR2 } from "@/lib/storage/r2";

const IMAGE_SIGNATURES: { type: string; signatures: number[][] }[] = [
  { type: "image/jpeg", signatures: [[0xff, 0xd8, 0xff]] },
  {
    type: "image/png",
    signatures: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  },
  {
    type: "image/gif",
    signatures: [
      [0x47, 0x49, 0x46, 0x38, 0x37, 0x61],
      [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
    ],
  },
  { type: "image/webp", signatures: [[0x52, 0x49, 0x46, 0x46]] },
];

function validateImageMagicNumber(buffer: Buffer): string | null {
  for (const { type, signatures } of IMAGE_SIGNATURES) {
    for (const signature of signatures) {
      if (buffer.length < signature.length) continue;
      const matches = signature.every((byte, index) => buffer[index] === byte);
      if (matches) {
        if (type === "image/webp") {
          if (buffer.length < 12) continue;
          const webpMatches = [0x57, 0x45, 0x42, 0x50].every(
            (byte, index) => buffer[8 + index] === byte,
          );
          if (!webpMatches) continue;
        }
        return type;
      }
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  if (!R2_ENABLED) {
    return NextResponse.json(
      {
        error:
          "ストレージが設定されていません。R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_ENDPOINT を設定してください。",
      },
      { status: 503 },
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "ファイルが選択されていません" },
        { status: 400 },
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "ファイルサイズは5MB以下にしてください" },
        { status: 400 },
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const mimeType = validateImageMagicNumber(buffer);
    if (!mimeType) {
      return NextResponse.json(
        { error: "JPEG、PNG、GIF、WebP形式の画像のみアップロードできます" },
        { status: 400 },
      );
    }

    const key = generateStorageKey("uploads", session.user.id, buffer, mimeType);
    const url = await uploadToR2({ key, body: buffer, contentType: mimeType });

    return NextResponse.json({ url });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "アップロードに失敗しました" },
      { status: 500 },
    );
  }
}
