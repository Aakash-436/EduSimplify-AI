import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const secretsDir = path.resolve(__dirname, '..', 'secrets');
const privateKeyPath = path.join(secretsDir, 'private.pem');
const publicKeyPath = path.join(secretsDir, 'public.pem');

fs.mkdirSync(secretsDir, { recursive: true });

if (fs.existsSync(privateKeyPath) || fs.existsSync(publicKeyPath)) {
  console.log(`Key files already exist in ${secretsDir}. Aborting to avoid overwriting.`);
  process.exit(0);
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

fs.writeFileSync(privateKeyPath, privateKey, { mode: 0o600 });
fs.writeFileSync(publicKeyPath, publicKey, { mode: 0o644 });

console.log(`Generated RSA 2048 key pair:`);
console.log(`  Private (server-only): ${privateKeyPath}`);
console.log(`  Public  (upload to IBM): ${publicKeyPath}`);
