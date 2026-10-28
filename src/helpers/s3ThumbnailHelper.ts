import { generateS3Thumbnail } from "@/aws/fileUpload";

/**
 * Mirrors backend uploadHelper.buildThumbnailKey —
 * original: profile/xxx.jpg → thumbnail: profile/thumbnail/xxx.webp
 */
export function buildS3ThumbnailKey(s3Key: string): string | null {
   const trimmed = s3Key?.replace(/^\/+|\/+$/g, "").trim();
   if (!trimmed || trimmed.includes("/thumbnail/")) return null;

   const parts = trimmed.split("/").filter(Boolean);
   const originalFilename = parts[parts.length - 1] || "file";
   const extIndex = originalFilename.lastIndexOf(".");
   const baseName = extIndex > 0 ? originalFilename.slice(0, extIndex) : originalFilename;
   const parent = parts.slice(0, -1).filter((part) => part !== "thumbnail").join("/");
   return parent ? `${parent}/thumbnail/${baseName}.webp` : `thumbnail/${baseName}.webp`;
}

export function s3PublicUrl(s3Key: string | null | undefined): string | null {
   if (!s3Key) return null;
   const base = process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL;
   if (!base) return null;
   return `${base}/${s3Key.replace(/^\/+/, "")}`;
}

export function isImageUploadFile(file: File): boolean {
   if (file?.type === "image/svg+xml" || /\.svg$/i.test(file?.name || "")) {
      return false;
   }
   return (
      !!file?.type?.startsWith("image/") ||
      /\.(jpe?g|png|gif|bmp|webp)$/i.test(file?.name || "")
   );
}

export function isVideoUploadFile(file: File): boolean {
   return (
      !!file?.type?.startsWith("video/") ||
      /\.(mp4|mov|avi|mkv|webm|ogg)$/i.test(file?.name || "")
   );
}

/** Generate S3 thumbnail for an uploaded image/video; other types return null. */
export async function generateThumbnailForUploadedPath(
   file: File,
   s3Path: string
): Promise<string | null> {
   if (!s3Path) return null;
   if (!isImageUploadFile(file) && !isVideoUploadFile(file)) return null;
   const thumb = await generateS3Thumbnail(s3Path);
   if (thumb.success) return thumb.s3Key;
   console.warn("Document thumbnail failed:", thumb.error);
   return null;
}

export type UploadedDocumentPayload = {
   name: string;
   size: number;
   type: string;
   path: string;
   thumbnail: string;
};

/** Map S3 upload results to document payloads with generated image thumbnails. */
export async function mapUploadedDocumentsWithThumbnails(
   files: File[],
   uploaded: { path: string }[]
): Promise<UploadedDocumentPayload[]> {
   return Promise.all(
      uploaded.map(async (item, index) => {
         const file = files[index];
         const thumbnail = await generateThumbnailForUploadedPath(file, item.path);
         return {
            name: file.name,
            size: file.size,
            type: file.type,
            path: item.path,
            // Prefer "" over null — several API validators reject null for thumbnail
            thumbnail: thumbnail || "",
         };
      })
   );
}
