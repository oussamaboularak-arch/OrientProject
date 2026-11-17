#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function usage() {
  console.log('Usage: node generate-activation.js <deviceId> <privateKeyPath>');
  console.log(' - deviceId: the device ID shown by the app on the activation page');
  console.log(' - privateKeyPath: path to RSA private key in PEM format');
}

async function main() {
  const [deviceId, keyPath] = process.argv.slice(2);
  if (!deviceId || !keyPath) {
    usage();
    process.exit(1);
  }
  const absKey = path.resolve(process.cwd(), keyPath);
  if (!fs.existsSync(absKey)) {
    console.error('Private key not found:', absKey);
    process.exit(1);
  }
  const privateKey = fs.readFileSync(absKey, 'utf8');

  const payload = {
    deviceId,
    issuedAt: Date.now()
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(payloadB64);
  signer.end();
  const signature = signer.sign(privateKey);
  const sigB64 = signature.toString('base64');

  const code = `${payloadB64}.${sigB64}`;
  console.log('\nActivation code:\n');
  console.log(code);
  console.log('\nPaste this code in the app to activate.');
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
