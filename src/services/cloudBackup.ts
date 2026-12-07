import { doc, runTransaction } from "firebase/firestore";

import { joinBackup, splitBackup, validateChunkCount } from "../core/backupChunks";
import { mergeWorkoutBackups } from "../core/mergeBackup";
import { CloudBackupPayload } from "../types";
import { requireCloudUser } from "./firebase";

export async function pushBackup(userId: string, payload: CloudBackupPayload) {
  const { database } = requireCloudUser(userId);
  const reference = doc(database, "user_backups", userId);
  await runTransaction(database, async (transaction) => {
    const previous = await transaction.get(reference);
    const previousCount = previous.exists() ? validateChunkCount(previous.data().chunkCount) : 0;
    let payloadToWrite = payload;
    if (previousCount > 0) {
      const previousChunks = await Promise.all(Array.from(
        { length: previousCount },
        (_, index) => transaction.get(doc(reference, "chunks", String(index)))
      ));
      const previousPayload = joinBackup(previousChunks.map((chunk) => chunk.exists() ? chunk.data().content : undefined));
      payloadToWrite = mergeWorkoutBackups(payload, previousPayload);
    }
    const chunks = splitBackup(payloadToWrite);
    // Partes e manifesto mudam juntos, preservando o último backup se houver falha.
    chunks.forEach((content, index) => transaction.set(doc(reference, "chunks", String(index)), { content }));
    for (let index = chunks.length; index < previousCount; index++) {
      transaction.delete(doc(reference, "chunks", String(index)));
    }
    transaction.set(reference, { format: 1, chunkCount: chunks.length, updatedAtIso: new Date().toISOString() });
  });
}

export async function pullBackup(userId: string): Promise<CloudBackupPayload | null> {
  const { database } = requireCloudUser(userId);
  const reference = doc(database, "user_backups", userId);
  // A leitura transacional evita misturar partes quando outro aparelho salva.
  return runTransaction(database, async (transaction) => {
    const manifest = await transaction.get(reference);
    if (!manifest.exists()) {
      return null;
    }
    if (manifest.data().format !== 1) {
      throw new Error("Formato de backup nao suportado.");
    }
    const count = validateChunkCount(manifest.data().chunkCount);
    const chunks = await Promise.all(Array.from({ length: count }, (_, index) => transaction.get(doc(reference, "chunks", String(index)))));
    return joinBackup(chunks.map((chunk) => chunk.exists() ? chunk.data().content : undefined));
  });
}
