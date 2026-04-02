import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/auth/signup
 * Receives encrypted blob, stores without ever seeing plaintext
 */
export async function POST(request: NextRequest) {
  const { email, encryptedBlob } = await request.json();

  try {
    // Step 1: Hash email for lookup (without decrypting data)
    const emailHash = hashEmail(email);

    // Step 2: Create user with encrypted blob
    const user = await prisma.user.create({
      data: {
        email,
        emailHash,
        encryptedData: {
          create: {
            salt: encryptedBlob.salt,
            encryptedDEK: encryptedBlob.encryptedDEK,
            dekNonce: encryptedBlob.dekNonce,
            ciphertext: encryptedBlob.ciphertext,
            dataNonce: encryptedBlob.dataNonce,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
      },
      include: { encryptedData: true },
    });

    return NextResponse.json(
      { userId: user.id, success: true },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Signup failed" },
      { status: 500 }
    );
  }
}

function hashEmail(email: string): string {
  // Use a hash function to obscure email
  const hash = require("crypto").createHash("sha256");
  return hash.update(email).digest("hex");
}