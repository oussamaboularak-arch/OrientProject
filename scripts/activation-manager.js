#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline').createInterface({
  input: process.stdin,
  output: process.stdout
});

// Configuration
const KEYS_DIR = path.join(__dirname, '..', 'keys');
const PRIVATE_KEY_PATH = path.join(KEYS_DIR, 'private.pem');
const PUBLIC_KEY_PATH = path.join(KEYS_DIR, 'public.pem');

// Ensure keys directory exists
if (!fs.existsSync(KEYS_DIR)) {
  fs.mkdirSync(KEYS_DIR, { recursive: true });
}

// Generate RSA key pair
function generateKeyPair() {
  console.log('Generating new RSA key pair...');
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem'
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem'
    }
  });

  fs.writeFileSync(PRIVATE_KEY_PATH, privateKey);
  fs.writeFileSync(PUBLIC_KEY_PATH, publicKey);
  console.log('Key pair generated successfully!');
  return { privateKey, publicKey };
}

// Get or create keys
function getKeys() {
  try {
    if (!fs.existsSync(PRIVATE_KEY_PATH) || !fs.existsSync(PUBLIC_KEY_PATH)) {
      return generateKeyPair();
    }
    return {
      privateKey: fs.readFileSync(PRIVATE_KEY_PATH, 'utf8'),
      publicKey: fs.readFileSync(PUBLIC_KEY_PATH, 'utf8')
    };
  } catch (error) {
    console.error('Error accessing keys:', error.message);
    process.exit(1);
  }
}

// Generate activation code
function generateActivationCode(deviceId, privateKey) {
  const payload = {
    deviceId,
    issuedAt: Date.now(),
    expiresAt: Date.now() + (30 * 24 * 60 * 60 * 1000) // 30 days from now
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(payloadB64);
  const signature = signer.sign(privateKey, 'base64');

  return `${payloadB64}.${signature}`;
}

// Main menu
function showMenu() {
  console.log('\n=== Activation Code Generator ===');
  console.log('1. Generate new activation code');
  console.log('2. Show public key');
  console.log('3. Exit');
  
  readline.question('\nSelect an option (1-3): ', (choice) => {
    switch (choice.trim()) {
      case '1':
        readline.question('\nEnter Device ID: ', (deviceId) => {
          try {
            const { privateKey } = getKeys();
            const code = generateActivationCode(deviceId.trim(), privateKey);
            console.log('\n=== Activation Code ===');
            console.log(code);
            console.log('\nThis code will expire in 30 days.');
          } catch (error) {
            console.error('Error generating code:', error.message);
          }
          setTimeout(showMenu, 2000);
        });
        break;
        
      case '2':
        try {
          const { publicKey } = getKeys();
          console.log('\n=== Public Key ===');
          console.log(publicKey);
          console.log('\nUse this public key in your application to verify activation codes.');
        } catch (error) {
          console.error('Error reading public key:', error.message);
        }
        setTimeout(showMenu, 2000);
        break;
        
      case '3':
        console.log('Goodbye!');
        readline.close();
        break;
        
      default:
        console.log('Invalid option. Please try again.');
        setTimeout(showMenu, 1000);
    }
  });
}

// Start the application
console.log('=== Activation Manager ===');
console.log('Initializing...');

// Ensure keys exist
const keys = getKeys();
console.log('Keys loaded successfully!');

// Show main menu
setTimeout(showMenu, 500);

// Handle process termination
process.on('SIGINT', () => {
  console.log('\nExiting...');
  readline.close();
  process.exit(0);
});
