import { emptyAccountRecord, type AccountRecord, type ProgressChange } from './cloud-progress';

let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('chessmahal-accounts', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('profiles');
      request.result.createObjectStore('metadata');
    };
    request.onerror = () => {
      database = undefined;
      reject(request.error);
    };
    request.onsuccess = () => resolve(request.result);
  });
  return database;
}

/** Read/write transactions serialize updates from different tabs on this device. */
export async function updateAccountRecord(
  uid: string,
  update: (record: AccountRecord) => AccountRecord,
  legacy?: ProgressChange,
): Promise<AccountRecord> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['profiles', 'metadata'], 'readwrite');
    const profiles = transaction.objectStore('profiles');
    const metadata = transaction.objectStore('metadata');
    const request = profiles.get(uid);
    let result: AccountRecord;
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Local progress could not be saved'));
    request.onsuccess = () => {
      const current = request.result as AccountRecord | undefined;
      const owner = metadata.get('legacy-owner');
      owner.onsuccess = () => {
        try {
          const record = current ?? emptyAccountRecord();
          if (!current && !owner.result && legacy) {
            metadata.put(uid, 'legacy-owner');
            record.pending.push(legacy);
          }
          result = update(record);
          profiles.put(result, uid);
        } catch {
          transaction.abort();
        }
      };
    };
  });
}
