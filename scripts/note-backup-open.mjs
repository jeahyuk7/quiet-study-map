// 백업 풀기: NOTE_BACKUP_KEY=… node scripts/note-backup-open.mjs note-2027-01-10.bak > note.json
import { readFileSync } from 'fs';
import { createDecipheriv } from 'crypto';
import { gunzipSync } from 'zlib';
const b = readFileSync(process.argv[2]);
const d = createDecipheriv('aes-256-gcm', Buffer.from(process.env.NOTE_BACKUP_KEY, 'hex'), b.subarray(0, 12));
d.setAuthTag(b.subarray(12, 28));
process.stdout.write(gunzipSync(Buffer.concat([d.update(b.subarray(28)), d.final()])));
