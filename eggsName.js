import { readFileSync, readdirSync } from 'fs';
import { privateKeyToAccount } from 'viem/accounts';
import { SiweMessage } from 'siwe';

const PRIVY_BASE_URL = 'https://auth.privy.io/api/v2';
const EGGS_BACKEND_URL = 'https://backend.eggs.name/';
const DOMAIN = 'eggs.name';
const CHAIN_ID = 10;

const PRIVY_APP_ID = 'cm7xqfbit00nhmi8akeskgwtm';
const PRIVY_CA_ID = '5c06a8ad-2984-42ae-87a6-7c0d41b32336';
const PRIVY_CLIENT = 'react-auth:2.17.2';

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

async function getPrivyNonce() {
  try {
    const res = await fetch(`${PRIVY_BASE_URL}/farcaster/init`, {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'content-type': 'application/json',
        'origin': 'https://eggs.name',
        'priority': 'u=1, i',
        'privy-app-id': PRIVY_APP_ID,
        'privy-ca-id': PRIVY_CA_ID,
        'privy-client': PRIVY_CLIENT,
        'referer': 'https://eggs.name/',
        'sec-ch-ua': '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'cross-site',
        'sec-fetch-storage-access': 'active',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
      },
      body: JSON.stringify({})
    });
    
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return { ok: true, nonce: data.nonce, expires_at: data.expires_at };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function buildSiweMessage(address, fid, nonce) {
  const siwe = new SiweMessage({
    domain: DOMAIN,
    address,
    statement: 'Farcaster Auth',
    uri: `https://${DOMAIN}/`,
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

async function authenticateWithPrivy(message, signature, fid) {
  try {
    const res = await fetch(`${PRIVY_BASE_URL}/farcaster/authenticate`, {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'content-type': 'application/json',
        'origin': 'https://eggs.name',
        'priority': 'u=1, i',
        'privy-app-id': PRIVY_APP_ID,
        'privy-ca-id': PRIVY_CA_ID,
        'privy-client': PRIVY_CLIENT,
        'referer': 'https://eggs.name/',
        'sec-ch-ua': '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'cross-site',
        'sec-fetch-storage-access': 'active',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
      },
      body: JSON.stringify({
        message,
        signature,
        fid: parseInt(fid)
      })
    });
    
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${await res.text()}` };
    const data = await res.json();
    return { 
      ok: true, 
      user: data.user,
      token: data.token,
      privy_access_token: data.privy_access_token,
      refresh_token: data.refresh_token
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function loginWithPrivy(privyToken) {
  try {
    const res = await fetch(EGGS_BACKEND_URL, {
      method: 'POST',
      headers: {
        'accept': 'application/graphql-response+json, application/graphql+json, application/json, text/event-stream, multipart/mixed',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'content-type': 'application/json',
        'origin': 'https://eggs.name',
        'priority': 'u=1, i',
        'referer': 'https://eggs.name/',
        'sec-ch-ua': '"Not)A;Brand";v="8", "Chromium";v="138", "Google Chrome";v="138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-site',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
      },
      body: JSON.stringify({
        operationName: "loginWithPrivy",
        query: "mutation loginWithPrivy($token: String!) {\n  loginWithPrivy(token: $token) {\n    token\n    user {\n      id\n      username\n    }\n  }\n}",
        variables: {
          token: privyToken
        }
      })
    });
    
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${await res.text()}` };
    const data = await res.json();
    
    if (data.errors) {
      return { ok: false, error: data.errors[0].message };
    }
    
    return { 
      ok: true, 
      token: data.data.loginWithPrivy.token,
      user: data.data.loginWithPrivy.user
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function claimEggsForAccount(account) {
  console.log(`   [1/4] Getting Privy nonce...`);
  const nonceResult = await getPrivyNonce();
  if (!nonceResult.ok) return { ok: false, error: `getNonce: ${nonceResult.error}` };
  
  console.log(`   [2/4] Creating SIWE message...`);
  const message = buildSiweMessage(account.address, account.fid, nonceResult.nonce);
  
  console.log(`   [3/4] Authenticating with Privy...`);
  const signature = await signSiweMessage(message, account.privateKey);
  const privyAuth = await authenticateWithPrivy(message, signature, account.fid);
  if (!privyAuth.ok) return { ok: false, error: `privy auth: ${privyAuth.error}` };
  
  console.log(`   [4/4] Logging into Eggs.name...`);
  const eggLogin = await loginWithPrivy(privyAuth.token);
  if (!eggLogin.ok) return { ok: false, error: `eggs login: ${eggLogin.error}` };
  
  return { 
    ok: true, 
    data: {
      privyUser: privyAuth.user,
      eggUser: eggLogin.user,
      eggToken: eggLogin.token
    }
  };
}

async function batchClaim(delayMs = 3000) {
  console.log('🥚 Eggs.name Privy Authentication');
  console.log('==================================\n');
  
  const accounts = loadAccounts();
  if (accounts.length === 0) {
    console.log('ℹ️ No accounts found in accounts directory.');
    return;
  }

  console.log(`📋 Found ${accounts.length} accounts:\n`);
  
  accounts.forEach((acc, i) => {
    console.log(`   ${i + 1}. @${acc.username} (FID: ${acc.fid})`);
  });
  
  console.log('\n🚀 Starting authentication process...\n');
  
  let ok = 0, fail = 0;
  const results = [];
  const startTime = Date.now();
  
  for (let i = 0; i < accounts.length; i++) {
    const acc = accounts[i];
    const progress = `[${i + 1}/${accounts.length}]`;
    
    console.log(`🥚 ${progress} @${acc.username} (FID: ${acc.fid})`);
    console.log(`   📍 ${acc.address}`);
    
    try {
      const res = await claimEggsForAccount(acc);
      
      if (res.ok) {
        ok++;
        console.log(`   ✅ Success!`);
        
        if (res.data.eggUser) {
          console.log(`   👤 Eggs User: ${res.data.eggUser.username} (${res.data.eggUser.id})`);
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
    console.log('\n🎉 Successful authentications:');
    results.filter(r => r.status === 'success').forEach((r, i) => {
      console.log(`   ${i + 1}. @${r.username}`);
      if (r.data && r.data.eggUser) {
        console.log(`      Eggs ID: ${r.data.eggUser.id}`);
      }
    });
  }
  
  if (fail > 0) {
    console.log('\n❌ Failed authentications:');
    results.filter(r => r.status === 'failed' || r.status === 'error').forEach((r, i) => {
      const errorMsg = r.error.length > 50 ? r.error.substring(0, 50) + '...' : r.error;
      console.log(`   ${i + 1}. @${r.username} - ${errorMsg}`);
    });
    
    console.log('\n💡 Tips:');
    console.log('   • Check if FID ownership is correct');
    console.log('   • Verify accounts have proper Farcaster profiles');
    console.log('   • Try increasing delay between attempts');
  }
  
  return {
    total: accounts.length,
    success: ok,
    failed: fail,
    results: results,
    duration: totalTime
  };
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
    console.log('🥚 Eggs.name Privy Authentication');
    console.log('==================================\n');
    console.log('Usage: node eggs.js [options]\n');
    console.log('Options:');
    console.log('  --delay, -d <seconds>   Delay between attempts (default: 3)');
    console.log('  --help, -h             Show help\n');
    console.log('Examples:');
    console.log('  node eggs.js --delay 5');
    console.log('  node eggs.js');
    return;
  }
  
  const result = await batchClaim(delayMs);
  
  if (result && result.success > 0) {
    console.log('\n🎊 Authentication completed successfully!');
  } else if (result && result.failed === result.total) {
    console.log('\n😞 All authentications failed. Please check the error messages above.');
    process.exit(1);
  } else {
    console.log('\n⚠️ Authentication completed with mixed results.');
  }
}

main().catch((e) => {
  console.error('❌ Fatal error:', e.message);
  process.exit(1);
});