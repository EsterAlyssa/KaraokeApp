// Impronta di una chiave di famiglia, da mettere in "codeHash" di un gruppo in karaoke/groups.json.
// Uso: npm run group-hash -- "la chiave"
// Stessa normalizzazione del server (api/sync.ts): NFC, spazi ai lati tolti, minuscole.
import { createHash } from 'node:crypto';

const code = process.argv.slice(2).join(' ');
if (!code.trim()) {
  console.error('Uso: npm run group-hash -- "la chiave"');
  process.exit(1);
}
console.log(createHash('sha256').update(code.normalize('NFC').trim().toLowerCase()).digest('hex'));
