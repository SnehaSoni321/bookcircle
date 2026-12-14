const { scryptSync, randomBytes } = require('node:crypto');
const readline = require('node:readline/promises');

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const pin = await rl.question('Admin PIN: ');
  rl.close();

  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(pin, salt, 64).toString('hex');
  console.log(`scrypt$${salt}$${hash}`);
}

main();