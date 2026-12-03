import { CloudBackupPayload } from "../types";
import { validateBackupPayload } from "./validateBackup";

export const BACKUP_CHUNK_SIZE = 512 * 1024;
export const MAX_BACKUP_CHUNKS = 8;

export function splitBackup(payload: CloudBackupPayload): string[] {
  // ASCII torna o tamanho previsível em bytes e evita cortar emojis entre documentos.
  const serialized = JSON.stringify(payload).replace(/[\u007f-\uffff]/g, (character) =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`
  );
  if (serialized.length > BACKUP_CHUNK_SIZE * MAX_BACKUP_CHUNKS) {
    throw new Error("Backup excede o limite de 4 MiB. Os dados locais foram preservados.");
  }
  const chunks: string[] = [];
  for (let offset = 0; offset < serialized.length; offset += BACKUP_CHUNK_SIZE) {
    chunks.push(serialized.slice(offset, offset + BACKUP_CHUNK_SIZE));
  }
  return chunks;
}

export function validateChunkCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > MAX_BACKUP_CHUNKS) {
    throw new Error("Backup invalido: quantidade de partes incorreta.");
  }
  return value;
}

export function joinBackup(chunks: unknown[]): CloudBackupPayload {
  validateChunkCount(chunks.length);
  if (chunks.some((chunk) => typeof chunk !== "string" || !chunk.length || chunk.length > BACKUP_CHUNK_SIZE)) {
    throw new Error("Backup incompleto ou invalido. Os dados locais foram preservados.");
  }
  const payload = JSON.parse(chunks.join(""));
  validateBackupPayload(payload);
  return payload;
}
