import { NextRequest, NextResponse } from "next/server";
// import { verifySessionToken } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

/**
 * PUT /api/grades/update
 * Update encrypted data (re-encrypted by client)
 */
export async function PUT(request: NextRequest) {
  const token = request.headers.get("X-Session-Token");

  if (!token /*|| !verifySessionToken(token)*/) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { userId, ciphertext, dataNonce } = await request.json();

  try {
    // Update only the ciphertext and nonce
    // Salt and encryptedDEK remain unchanged
    const updated = await prisma.encryptedData.update({
      where: { userId },
      data: {
        ciphertext,
        dataNonce,
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, updated });
  } catch (error) {
    console.error("Update error:", error);
    return NextResponse.json(
      { error: "Update failed" },
      { status: 500 }
    );
  }
}