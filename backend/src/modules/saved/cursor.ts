export interface DecodedCursor {
  updatedAt: Date;
  id: string;
}

export function encodeCursor(updatedAt: Date, id: string): string {
  return Buffer.from(`${updatedAt.toISOString()}|${id}`, "utf8").toString(
    "base64url",
  );
}

export function decodeCursor(cursor: string): DecodedCursor | null {
  try {
    const decoded = Buffer.from(cursor, "base64url").toString("utf8");
    const separator = decoded.indexOf("|");
    if (separator < 0) {
      return null;
    }

    const updatedAt = new Date(decoded.slice(0, separator));
    const id = decoded.slice(separator + 1);
    if (Number.isNaN(updatedAt.getTime()) || id.length === 0) {
      return null;
    }

    return { updatedAt, id };
  } catch {
    return null;
  }
}
