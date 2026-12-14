import { mediaUrl } from "./validation";

export type MediaItem = {
  key: string;
  url: string;
  size: number;
  contentType: string;
  uploadedAt: string;
  originalName: string;
};

/** Every uploaded image in the bucket, newest first. */
export async function listMedia(bucket: R2Bucket): Promise<MediaItem[]> {
  const items: MediaItem[] = [];
  let cursor: string | undefined;
  do {
    // `include` is supported at this compatibility date, but the bundled
    // workers-types don't declare it yet.
    const options = { cursor, include: ["httpMetadata", "customMetadata"] } as R2ListOptions;
    const page = await bucket.list(options);
    for (const object of page.objects) {
      items.push({
        key: object.key,
        url: mediaUrl(object.key),
        size: object.size,
        contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
        uploadedAt: object.uploaded.toISOString(),
        originalName: object.customMetadata?.originalName ?? object.key,
      });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return items.sort((first, second) => second.uploadedAt.localeCompare(first.uploadedAt));
}
