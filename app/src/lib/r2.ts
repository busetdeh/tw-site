import { DeleteObjectsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function getR2Env() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || "";
  const publicUrl = (
    process.env.R2_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
}

export function isR2Configured(): boolean {
  const env = getR2Env();
  return Boolean(
    env.accountId &&
      env.accessKeyId &&
      env.secretAccessKey &&
      env.bucketName &&
      env.publicUrl
  );
}

let cachedClient: S3Client | null = null;
let cachedAccountId: string | null = null;

function getR2Client(): S3Client {
  const env = getR2Env();
  if (!cachedClient || cachedAccountId !== env.accountId) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: `https://${env.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.accessKeyId,
        secretAccessKey: env.secretAccessKey,
      },
    });
    cachedAccountId = env.accountId;
  }
  return cachedClient;
}

export async function uploadBufferToR2(params: {
  key: string;
  body: Buffer;
  contentType: string;
  cacheControl?: string;
}): Promise<{ key: string; publicUrl: string }> {
  const env = getR2Env();
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 environment variables are not configured.");
  }

  const client = getR2Client();
  const cleanKey = params.key.replace(/^\/+/, "");

  await client.send(
    new PutObjectCommand({
      Bucket: env.bucketName,
      Key: cleanKey,
      Body: params.body,
      ContentType: params.contentType,
      CacheControl:
        params.cacheControl ?? "public, max-age=31536000, immutable",
    })
  );

  return {
    key: cleanKey,
    publicUrl: `${env.publicUrl}/${cleanKey}`,
  };
}

export function getR2ObjectKeyFromPublicUrl(publicUrl: string): string | null {
  const env = getR2Env();
  const prefix = `${env.publicUrl}/`;
  if (!env.publicUrl || !publicUrl.startsWith(prefix)) return null;

  const key = decodeURIComponent(publicUrl.slice(prefix.length).split(/[?#]/)[0]);
  return key || null;
}

export async function deleteObjectsFromR2(keys: string[]): Promise<number> {
  const env = getR2Env();
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 environment variables are not configured.");
  }

  const uniqueKeys = Array.from(
    new Set(keys.map((key) => key.replace(/^\/+/, "")).filter(Boolean))
  );
  if (uniqueKeys.length === 0) return 0;

  const client = getR2Client();
  for (let index = 0; index < uniqueKeys.length; index += 1000) {
    const batch = uniqueKeys.slice(index, index + 1000);
    await client.send(
      new DeleteObjectsCommand({
        Bucket: env.bucketName,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: true,
        },
      })
    );
  }

  return uniqueKeys.length;
}
