import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface StoredAsset {
  url: string;
  key: string;
  provider: 'cloudinary' | 's3' | 'local';
}

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function hasConfiguredValue(val?: string): boolean {
  const trimmed = (val ?? '').trim();
  return Boolean(
    trimmed &&
      trimmed !== '""' &&
      trimmed !== "''" &&
      !trimmed.includes('your-') &&
      !trimmed.includes('replace-with'),
  );
}

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly localDir = path.resolve(process.cwd(), 'uploads');

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    if (
      this.configService.get<string>('NODE_ENV') === 'production' &&
      !this.isCloudinaryConfigured() &&
      !this.isS3Configured()
    ) {
      this.logger.warn(
        'Running in production without Cloudinary or AWS S3 configured; local disk uploads are ephemeral across container restarts.',
      );
    }
  }

  isCloudinaryConfigured(): boolean {
    return (
      hasConfiguredValue(this.configService.get<string>('CLOUDINARY_CLOUD_NAME')) &&
      hasConfiguredValue(this.configService.get<string>('CLOUDINARY_API_KEY')) &&
      hasConfiguredValue(this.configService.get<string>('CLOUDINARY_API_SECRET'))
    );
  }

  isS3Configured(): boolean {
    return (
      hasConfiguredValue(this.configService.get<string>('AWS_S3_BUCKET')) &&
      hasConfiguredValue(this.configService.get<string>('AWS_REGION')) &&
      hasConfiguredValue(this.configService.get<string>('AWS_ACCESS_KEY_ID')) &&
      hasConfiguredValue(this.configService.get<string>('AWS_SECRET_ACCESS_KEY'))
    );
  }

  getActiveProviderName(): 'cloudinary' | 's3' | 'local' {
    const preferred = (this.configService.get<string>('STORAGE_PROVIDER') || 'cloudinary').toLowerCase();
    if (preferred === 's3' && this.isS3Configured()) return 's3';
    if (this.isCloudinaryConfigured()) return 'cloudinary';
    if (this.isS3Configured()) return 's3';
    return 'local';
  }

  validateImageFile(mimeType: string, sizeBytes: number) {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new BadRequestException('Only PNG, JPEG, and WebP images are permitted.');
    }
    if (sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('Image file size must be between 1 byte and 8 MB.');
    }
  }

  async uploadImageBuffer(params: {
    buffer: Buffer;
    mimeType: string;
    folder: string;
    filenamePrefix: string;
  }): Promise<StoredAsset> {
    this.validateImageFile(params.mimeType, params.buffer.length);

    const provider = this.getActiveProviderName();
    if (provider === 'cloudinary') {
      return this.uploadToCloudinary(params);
    }
    if (provider === 's3') {
      return this.uploadToS3(params);
    }

    return this.uploadToLocalDisk(params);
  }

  private async uploadToCloudinary(params: {
    buffer: Buffer;
    mimeType: string;
    folder: string;
    filenamePrefix: string;
  }): Promise<StoredAsset> {
    const cloudName = this.configService.getOrThrow<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.getOrThrow<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.getOrThrow<string>('CLOUDINARY_API_SECRET');

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `postcraft/${params.folder}`;
    const publicId = `${params.filenamePrefix}-${crypto.randomUUID().slice(0, 8)}`;

    const sigBase = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(sigBase).digest('hex');

    const dataUri = `data:${params.mimeType};base64,${params.buffer.toString('base64')}`;
    const formData = new FormData();
    formData.append('file', dataUri);
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('public_id', publicId);
    formData.append('signature', signature);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Cloudinary upload failed (${res.status}): ${errText.slice(0, 200)}`);
    }

    const json = (await res.json()) as { secure_url: string; public_id: string };
    return {
      url: json.secure_url,
      key: json.public_id,
      provider: 'cloudinary',
    };
  }

  private async uploadToS3(params: {
    buffer: Buffer;
    mimeType: string;
    folder: string;
    filenamePrefix: string;
  }): Promise<StoredAsset> {
    const bucket = this.configService.getOrThrow<string>('AWS_S3_BUCKET');
    const region = this.configService.getOrThrow<string>('AWS_REGION');
    const accessKey = this.configService.getOrThrow<string>('AWS_ACCESS_KEY_ID');
    const secretKey = this.configService.getOrThrow<string>('AWS_SECRET_ACCESS_KEY');

    const ext = params.mimeType === 'image/jpeg' ? 'jpg' : params.mimeType === 'image/webp' ? 'webp' : 'png';
    const cleanPrefix = params.filenamePrefix.replace(/[^a-zA-Z0-9_-]/g, '');
    const key = `postcraft/${params.folder}/${cleanPrefix}-${crypto.randomUUID()}.${ext}`;
    const host = `${bucket}.s3.${region}.amazonaws.com`;

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = crypto.createHash('sha256').update(params.buffer).digest('hex');

    const canonicalHeaders = `content-type:${params.mimeType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = `PUT\n/${key}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${credentialScope}\n${crypto
      .createHash('sha256')
      .update(canonicalRequest)
      .digest('hex')}`;

    const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

    const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const res = await fetch(`https://${host}/${key}`, {
      method: 'PUT',
      headers: {
        'Content-Type': params.mimeType,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: authorization,
      },
      body: new Uint8Array(params.buffer),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`AWS S3 upload failed (${res.status}): ${errText.slice(0, 200)}`);
    }

    return {
      url: `https://${host}/${key}`,
      key,
      provider: 's3',
    };
  }

  private async uploadToLocalDisk(params: {
    buffer: Buffer;
    mimeType: string;
    filenamePrefix: string;
  }): Promise<StoredAsset> {
    await fs.mkdir(this.localDir, { recursive: true });
    const ext = params.mimeType === 'image/jpeg' ? 'jpg' : params.mimeType === 'image/webp' ? 'webp' : 'png';
    const cleanPrefix = params.filenamePrefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'asset';
    const safeKey = `${cleanPrefix}-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.join(this.localDir, safeKey);
    await fs.writeFile(targetPath, params.buffer);

    const apiPort = this.configService.get<string>('API_PORT') || '4000';
    const baseUrl = this.configService.get<string>('API_PUBLIC_URL') || `http://localhost:${apiPort}/api/v1`;
    this.logger.log(`Stored local image asset ${safeKey}`);

    return {
      url: `${baseUrl}/upload/files/${safeKey}`,
      key: safeKey,
      provider: 'local',
    };
  }

  getLocalFilePath(fileKey: string): string {
    const sanitized = path.basename(fileKey);
    return path.join(this.localDir, sanitized);
  }
}
