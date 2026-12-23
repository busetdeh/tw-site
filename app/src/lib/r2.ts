import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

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
