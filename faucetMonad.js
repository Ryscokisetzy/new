import { readFileSync, readdirSync } from 'fs';
import { privateKeyToAccount } from 'viem/accounts';
import { SiweMessage } from 'siwe';

const FAUCET_BASE_URL = 'https://faucet-miniapp.monad.xyz/api';
const DOMAIN = 'faucet-miniapp.monad.xyz';
const CHAIN_ID = 10;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadAccounts() {
  const accounts = [];
  try {
    const files = readdirSync('accounts').filter((f) => f.endsWith('.json'));
    for (const file of files) {
      try {
        const a = JSON.parse(readFileSync(`accounts/${file}`, 'utf8'));
        accounts.push({
          fid: parseInt(a.fid),
          username: a.username,
          address: a.custody.address,
          privateKey: a.custody.privateKey,
          filename: file,
        });
      } catch (error) {
        console.log(`⚠️ Failed to load ${file}: ${error.message}`);
      }
    }
  } catch (error) {
    console.log('❌ Failed to read accounts directory');
  }
  return accounts;
}

async function getNonce(fid) {
  try {
    const res = await fetch(`${FAUCET_BASE_URL}/auth?fid=${fid}`, {
      headers: {
        accept: '*/*',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        referer: 'https://faucet-miniapp.monad.xyz/',
        'sec-ch-ua': '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'user-agent': 'Mozilla/5.0',
      },
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return { ok: true, nonce: data.nonce };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function buildSiweMessage(address, fid, nonce, domain = DOMAIN, uri = `https://${DOMAIN}/`) {
  const siwe = new SiweMessage({
    domain,
    address,
    statement: 'Farcaster Auth',
    uri,
    version: '1',
    chainId: CHAIN_ID,
    nonce,
    issuedAt: new Date().toISOString(),
    resources: [`farcaster://fid/${fid}`],
  });
  return siwe.prepareMessage();
}

async function signSiweMessage(message, privateKey) {
  const account = privateKeyToAccount(privateKey);
  return account.signMessage({ message });
}

async function authenticate(message, signature, fid, nonce) {
  try {
    const res = await fetch(`${FAUCET_BASE_URL}/auth`, {
      method: 'POST',
      headers: {
        accept: '*/*',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'content-type': 'application/json',
        origin: 'https://faucet-miniapp.monad.xyz',
        referer: 'https://faucet-miniapp.monad.xyz/',
        'sec-ch-ua': '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'user-agent': 'Mozilla/5.0',
      },
      body: JSON.stringify({ message, signature, nonce, fid }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${await res.text()}` };
    const data = await res.json();
    return { ok: true, token: data.token };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function claimFaucet(address, token) {
  try {
    const res = await fetch(`${FAUCET_BASE_URL}/claim`, {
      method: 'POST',
      headers: {
        accept: '*/*',
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        origin: 'https://faucet-miniapp.monad.xyz',
        referer: 'https://faucet-miniapp.monad.xyz/',
        'user-agent': 'Mozilla/5.0',
      },
      body: JSON.stringify({ address }),
    });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${await res.text()}` };
    const data = await res.json();
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function claimFaucetForAccount(a) {
  console.log(`   [1/4] Getting nonce...`);
  const n = await getNonce(a.fid);
  if (!n.ok) return { ok: false, error: `getNonce: ${n.error}` };
  
  console.log(`   [2/4] Creating SIWE message...`);
  const message = buildSiweMessage(a.address, a.fid, n.nonce);
  
  console.log(`   [3/4] Signing and authenticating...`);
  const signature = await signSiweMessage(message, a.privateKey);
  const auth = await authenticate(message, signature, a.fid, n.nonce);
  if (!auth.ok) return { ok: false, error: `authenticate: ${auth.error}` };
  
  console.log(`   [4/4] Claiming faucet...`);
  const claim = await claimFaucet(a.address, auth.token);
  if (!claim.ok) return { ok: false, error: `claim: ${claim.error}` };
  
  return { ok: true, data: claim.data };
}

async function batchClaim(delayMs = 3000) {
  console.log('💧 Monad Faucet Claimer');
  console.log('========================\n');
  
  const accounts = loadAccounts();
  if (accounts.length === 0) {
    console.log('ℹ️ No accounts found in accounts directory.');
    return;
  }

  console.log(`📋 Found ${accounts.length} accounts:\n`);
  
  accounts.forEach((acc, i) => {
    console.log(`   ${i + 1}. @${acc.username} (FID: ${acc.fid})`);
  });
  
  console.log('\n🚀 Starting claim process...\n');
  
  let ok = 0, fail = 0;
  const results = [];
  const startTime = Date.now();
  
  for (let i = 0; i < accounts.length; i++) {
    const acc = accounts[i];
    const progress = `[${i + 1}/${accounts.length}]`;
    
    console.log(`💧 ${progress} @${acc.username} (FID: ${acc.fid})`);
    console.log(`   📍 ${acc.address}`);
    
    try {
      const res = await claimFaucetForAccount(acc);
      
      if (res.ok) {
        ok++;
        console.log(`   ✅ Success!`);
        
        if (res.data && res.data.amount) {
          console.log(`   💰 Claimed: ${res.data.amount} MON`);
        }
        if (res.data && res.data.txHash) {
          console.log(`   🔗 TX: ${res.data.txHash}`);
        }
        
        results.push({
          username: acc.username,
          fid: acc.fid,
          status: 'success',
          data: res.data
        });
      } else {
        fail++;
        const errorMsg = res.error.length > 60 ? res.error.substring(0, 60) + '...' : res.error;
        console.log(`   ❌ Failed: ${errorMsg}`);
        
        results.push({
          username: acc.username,
          fid: acc.fid,
          status: 'failed',
          error: res.error
        });
      }
    } catch (error) {
      fail++;
      console.log(`   ❌ Error: ${error.message}`);
      
      results.push({
        username: acc.username,
        fid: acc.fid,
        status: 'error',
        error: error.message
      });
    }
    
    const progressPercent = Math.round(((i + 1) / accounts.length) * 100);
    console.log(`   📊 Progress: ${progressPercent}%`);
    
    if (i < accounts.length - 1) {
      console.log(`   ⏳ Waiting ${delayMs / 1000}s...\n`);
      await sleep(delayMs);
    }
  }
  
  const endTime = Date.now();
  const totalTime = Math.round((endTime - startTime) / 1000);
  const minutes = Math.floor(totalTime / 60);
  const seconds = totalTime % 60;
  
  console.log('\n🎯 Final Summary');
  console.log('=================');
  console.log(`⏱️  Time: ${minutes > 0 ? `${minutes}m ` : ''}${seconds}s`);
  console.log(`✅ Success: ${ok}/${accounts.length} (${Math.round((ok / accounts.length) * 100)}%)`);
  console.log(`❌ Failed: ${fail}/${accounts.length} (${Math.round((fail / accounts.length) * 100)}%)`);
  
  if (ok > 0) {
    console.log('\n🎉 Successful claims:');
    results.filter(r => r.status === 'success').forEach((r, i) => {
      console.log(`   ${i + 1}. @${r.username}`);
    });
  }
  
  if (fail > 0) {
    console.log('\n❌ Failed claims:');
    results.filter(r => r.status === 'failed' || r.status === 'error').forEach((r, i) => {
      const errorMsg = r.error.length > 50 ? r.error.substring(0, 50) + '...' : r.error;
      console.log(`   ${i + 1}. @${r.username} - ${errorMsg}`);
    });
    
    console.log('\n💡 Tips:');
    console.log('   • Try increasing delay between claims');
    console.log('   • Check if accounts have enough ETH mainnet activity');
    console.log('   • Verify FID ownership is correct');
  }
}

async function main() {
  const args = process.argv.slice(2);
  let delayMs = 3000;
  
  const delayIndex = args.findIndex(arg => arg === '--delay' || arg === '-d');
  if (delayIndex !== -1 && args[delayIndex + 1]) {
    const customDelay = parseInt(args[delayIndex + 1]) * 1000;
    if (!isNaN(customDelay) && customDelay > 0) {
      delayMs = customDelay;
    }
  }
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log('💧 Monad Faucet Claimer');
    console.log('========================\n');
    console.log('Usage: node faucet.js [options]\n');
    console.log('Options:');
    console.log('  --delay, -d <seconds>   Delay between claims (default: 3)');
    console.log('  --help, -h             Show help\n');
    console.log('Examples:');
    console.log('  node faucet.js --delay 5');
    console.log('  node faucet.js');
    return;
  }
  
  await batchClaim(delayMs);
}

main().catch((e) => {
  console.error('❌ Fatal error:', e.message);
  process.exit(1);
});