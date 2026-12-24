export const BACKUP_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const BACKUP_TOKEN = /^[0-9a-f]{64}$/;
export const IV_BYTES = 12;
export const MAX_PLAINTEXT = 512_000;
const overhead = IV_BYTES + 16; // IV + AES-GCM authentication tag
const maxBytes = MAX_PLAINTEXT + overhead;

/** Bound the stream even without Content-Length. The wire format is IV || ciphertext || tag. */
export async function readSnapshot(message: Request | Response) {
  if (Number(message.headers.get("content-length")) > maxBytes) throw new RangeError();
  const reader = message.body?.getReader();
  if (!reader) throw new Error("Missing snapshot");
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (size + value.length > maxBytes) {
      void reader.cancel().catch(() => {});
      throw new RangeError();
    }
    bytes.set(value, size);
    size += value.length;
  }
  if (size <= overhead) throw new Error("Incomplete snapshot");
  return bytes.slice(0, size);
}
