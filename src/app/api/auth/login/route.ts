import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/auth/login
 * Returns encrypted blob for client to decrypt
 */
export async function POST(request: NextRequest) {
  const { email } = await request.json();

  try {
    const emailHash = hashEmail(email);

    const user = await prisma.user.findUnique({
      where: { emailHash },
      include: { encryptedData: true },
    });

    if (!user || !user.encryptedData) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Return encrypted blob (server never decrypts this)
    return NextResponse.json({
      userId: user.id,
      encryptedBlob: {
        salt: user.encryptedData.salt,
        encryptedDEK: user.encryptedData.encryptedDEK,
        dekNonce: user.encryptedData.dekNonce,
        ciphertext: user.encryptedData.ciphertext,
        dataNonce: user.encryptedData.dataNonce,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Login failed" },
      { status: 500 }
    );
  }
}

function hashEmail(email: string): string {
  const hash = require("crypto").createHash("sha256");
  return hash.update(email).digest("hex");
}