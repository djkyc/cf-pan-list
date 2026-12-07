import { toast } from "sonner";

/** Copy to the clipboard and confirm with a toast. */
export async function copyText(text: string, message = "已复制") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error("复制失败，请手动复制：" + text);
  }
}

/** The WebDAV endpoint of this cf-pan instance. */
export const webdavUrl = () => `${location.origin}/dav/`;

/** The S3-compatible endpoint (path-style). */
export const s3Url = () => `${location.origin}/s3`;
