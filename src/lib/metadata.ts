import { keccak256, toHex } from "viem";

export type NonprofitMetadata = {
  name: string;
  slug: string;
  description?: string;
  website?: string;
  category?: string;
  logoUrl?: string;
};

const MAX_URI_LENGTH = 16_000;

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function normalizeMetadata(input: {
  name: string;
  slug?: string;
  description?: string;
  website?: string;
  category?: string;
  logoUrl?: string;
}): NonprofitMetadata {
  const name = input.name.trim().slice(0, 120);
  const slug = slugify(input.slug?.trim() || name) || "nonprofit";

  return {
    name,
    slug,
    description: input.description?.trim().slice(0, 600) || undefined,
    website: input.website?.trim().slice(0, 300) || undefined,
    category: input.category?.trim().slice(0, 60) || undefined,
    logoUrl: input.logoUrl?.trim().slice(0, 500) || undefined,
  };
}

export function encodeMetadata(metadata: NonprofitMetadata): {
  metadataHash: `0x${string}`;
  metadataUri: string;
} {
  const json = JSON.stringify(metadata);
  return {
    metadataHash: keccak256(toHex(json)),
    metadataUri: `data:application/json;base64,${Buffer.from(json).toString("base64")}`,
  };
}

export function decodeMetadata(uri: string): NonprofitMetadata | null {
  if (!uri || uri.length > MAX_URI_LENGTH) return null;

  try {
    if (uri.startsWith("data:application/json;base64,")) {
      const json = Buffer.from(uri.slice("data:application/json;base64,".length), "base64").toString(
        "utf8"
      );
      return JSON.parse(json) as NonprofitMetadata;
    }

    if (uri.startsWith("data:application/json,")) {
      const json = decodeURIComponent(uri.slice("data:application/json,".length));
      return JSON.parse(json) as NonprofitMetadata;
    }
  } catch {
    return null;
  }

  return null;
}
