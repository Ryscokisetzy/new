import { readFileSync, readdirSync } from 'fs';

const AIRDROP_API_URL = 'https://qrcoin.fun/api/airdrop/claim';
const MINIAPP_AUTH_URL = 'https://qrcoin.fun/api/miniapp-auth';
const AUCTION_CLAIM_URL = 'https://qrcoin.fun/api/link-visit/claim';
const WINNERS_API_URL = 'https://qrcoin.fun/api/winners';
const API_KEY = '7928227064ff5fbd952120a972e3887d0dc88e9186a21e8c2ced7aa68068fd1c';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getLatestAuction() {
  try {
    console.log('   📡 Getting latest auction info...');
    
    const response = await fetch(WINNERS_API_URL, {
      method: 'GET',
      headers: {
        'accept': '*/*',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
      }
    });

    const data = await response.json();
    
    if (response.ok && data.success && data.data && data.data.length > 0) {
      const latestAuction = data.data[0];
      return {
        success: true,
        auction_id: latestAuction.token_id,
        winning_url: latestAuction.url || `https://qrcoin.fun/auction/${latestAuction.token_id}`
      };
    } else {
      return {
        success: false,
        error: 'No auction data found'
      };
    }
    
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

async function getMiniappToken(account) {
  try {
    console.log('   🔐 Getting miniapp auth token...');
    
    const payload = {
      fid: parseInt(account.fid),
      address: account.ethAddress,
      username: account.username,
      clientFid: 9152 // Default client FID
    };

    const response = await fetch(MINIAPP_AUTH_URL, {
      method: 'POST',
      headers: {
        'accept': '*/*',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'content-type': 'application/json',
        'origin': 'https://qrcoin.fun',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    
    if (response.ok && data.success) {
      return {
        success: true,
        token: data.token,
        expiresIn: data.expiresIn
      };
    } else {
      return {
        success: false,
        error: data.error || 'Failed to get miniapp token'
      };
    }
    
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

async function claimAirdrop(account) {
  try {
    const payload = {
      fid: parseInt(account.fid),
      address: account.ethAddress,
      hasNotifications: true,
      username: account.username
    };

    console.log(`   💰 Making airdrop claim request...`);
    
    const response = await fetch(AIRDROP_API_URL, {
      method: 'POST',
      headers: {
        'accept': '*/*',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'content-type': 'application/json',
        'origin': 'https://qrcoin.fun',
        'referer': 'https://qrcoin.fun/',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
        'x-api-key': API_KEY
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    
    if (response.ok && data.success) {
      return {
        success: true,
        txHash: data.tx_hash,
        message: data.message
      };
    } else {
      return {
        success: false,
        error: data.message || data.error || 'Unknown error'
      };
    }
    
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

async function claimAuction(account, auctionInfo, miniappToken) {
  try {
    const payload = {
      fid: parseInt(account.fid),
      address: account.ethAddress,
      auction_id: auctionInfo.auction_id,
      username: account.username,
      winning_url: auctionInfo.winning_url,
      claim_source: "mini_app",
      client_fid: 9152,
      miniapp_token: miniappToken
    };

    console.log(`   🎯 Making auction claim request for auction #${auctionInfo.auction_id}...`);
    
    const response = await fetch(AUCTION_CLAIM_URL, {
      method: 'POST',
      headers: {
        'accept': '*/*',
        'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'content-type': 'application/json',
        'origin': 'https://qrcoin.fun',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
        'x-api-key': API_KEY
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    
    if (response.ok && data.success) {
      return {
        success: true,
        txHash: data.tx_hash,
        message: data.message
      };
    } else {
      return {
        success: false,
        error: data.message || data.error || 'Unknown error'
      };
    }
    
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

function loadAccounts() {
  const accounts = [];
  
  try {
    const files = readdirSync('accounts').filter(file => file.endsWith('.json'));
    
    for (const file of files) {
      try {
        const accountData = JSON.parse(readFileSync(`accounts/${file}`, 'utf8'));
        
        accounts.push({
          fid: accountData.fid,
          username: accountData.username,
          ethAddress: accountData.custody.address,
          filename: file
        });
      } catch (error) {
        console.log(`⚠️ Failed to load ${file}: ${error.message}`);
      }
    }
  } catch (error) {
    console.log('❌ Failed to read accounts directory:', error.message);
    return [];
  }
  
  return accounts;
}

async function main() {
  console.log('🪙 Starting QR Coin airdrop & auction claiming for all accounts...\n');
  
  // Get latest auction info first
  console.log('🔍 Getting latest auction information...');
  const auctionInfo = await getLatestAuction();
  
  if (!auctionInfo.success) {
    console.log(`❌ Failed to get auction info: ${auctionInfo.error}`);
    return;
  }
  
  console.log(`✅ Latest auction found: #${auctionInfo.auction_id}`);
  console.log(`🔗 Winning URL: ${auctionInfo.winning_url}\n`);
  
  const accounts = loadAccounts();
  
  if (accounts.length === 0) {
    console.log('ℹ️ No accounts found.');
    return;
  }
  
  console.log(`Found ${accounts.length} accounts to process:\n`);
  
  let airdropSuccessCount = 0;
  let airdropFailureCount = 0;
  let auctionSuccessCount = 0;
  let auctionFailureCount = 0;
  const results = [];
  
  for (let i = 0; i < accounts.length; i++) {
    const account = accounts[i];
    
    console.log(`🪙 [${i + 1}/${accounts.length}] Processing @${account.username} (FID: ${account.fid})`);
    console.log(`   Address: ${account.ethAddress}`);
    
    const accountResult = {
      username: account.username,
      fid: account.fid,
      airdrop: { status: 'pending' },
      auction: { status: 'pending' }
    };
    
    try {
      // Step 1: Claim Airdrop
      console.log(`   💰 Claiming airdrop...`);
      const airdropResult = await claimAirdrop(account);
      
      if (airdropResult.success) {
        console.log(`   ✅ Airdrop Success: ${airdropResult.message}`);
        console.log(`   🔗 Airdrop TX: ${airdropResult.txHash}`);
        airdropSuccessCount++;
        
        accountResult.airdrop = {
          status: 'success',
          txHash: airdropResult.txHash,
          message: airdropResult.message
        };
      } else {
        console.log(`   ❌ Airdrop Failed: ${airdropResult.error}`);
        airdropFailureCount++;
        
        accountResult.airdrop = {
          status: 'failed',
          error: airdropResult.error
        };
      }
      
      const miniappTokenResult = await getMiniappToken(account);
      
      if (!miniappTokenResult.success) {
        console.log(`   ❌ Failed to get miniapp token: ${miniappTokenResult.error}`);
        auctionFailureCount++;
        
        accountResult.auction = {
          status: 'failed',
          error: `Miniapp token error: ${miniappTokenResult.error}`
        };
      } else {
        console.log(`   ✅ Miniapp token obtained (expires in ${miniappTokenResult.expiresIn}s)`);
        
        // Step 3: Claim Auction
        console.log(`   🎯 Claiming auction...`);
        const auctionResult = await claimAuction(account, auctionInfo, miniappTokenResult.token);
        
        if (auctionResult.success) {
          console.log(`   ✅ Auction Success: ${auctionResult.message}`);
          console.log(`   🔗 Auction TX: ${auctionResult.txHash}`);
          auctionSuccessCount++;
          
          accountResult.auction = {
            status: 'success',
            txHash: auctionResult.txHash,
            message: auctionResult.message,
            auction_id: auctionInfo.auction_id
          };
        } else {
          console.log(`   ❌ Auction Failed: ${auctionResult.error}`);
          auctionFailureCount++;
          
          accountResult.auction = {
            status: 'failed',
            error: auctionResult.error
          };
        }
      }
      
      results.push(accountResult);
      
      if (i < accounts.length - 1) {
        console.log('   ⏳ Waiting 3 seconds before next account...\n');
        await sleep(3000);
      }
      
    } catch (error) {
      console.log(`   ❌ Unexpected Error: ${error.message}`);
      airdropFailureCount++;
      auctionFailureCount++;
      
      accountResult.airdrop.status = 'error';
      accountResult.airdrop.error = error.message;
      accountResult.auction.status = 'error';
      accountResult.auction.error = error.message;
      
      results.push(accountResult);
    }
  }
  
  // Summary
  console.log('\n📊 Final Summary:');
  console.log('╔════════════════════════════════════╗');
  console.log('║            AIRDROP RESULTS         ║');
  console.log('╠════════════════════════════════════╣');
  console.log(`║ ✅ Successful: ${airdropSuccessCount.toString().padStart(18)} ║`);
  console.log(`║ ❌ Failed: ${airdropFailureCount.toString().padStart(22)} ║`);
  console.log('╠════════════════════════════════════╣');
  console.log('║            AUCTION RESULTS         ║');
  console.log('╠════════════════════════════════════╣');
  console.log(`║ ✅ Successful: ${auctionSuccessCount.toString().padStart(18)} ║`);
  console.log(`║ ❌ Failed: ${auctionFailureCount.toString().padStart(22)} ║`);
  console.log('╠════════════════════════════════════╣');
  console.log(`║ 📊 Total Accounts: ${accounts.length.toString().padStart(15)} ║`);
  console.log('╚════════════════════════════════════╝');
  
  // Detailed Results
  if (airdropSuccessCount > 0 || auctionSuccessCount > 0) {
    console.log('\n🎉 Successful Claims:');
    results.forEach(r => {
      if (r.airdrop.status === 'success' || r.auction.status === 'success') {
        console.log(`\n   👤 @${r.username}:`);
        if (r.airdrop.status === 'success') {
          console.log(`      💰 Airdrop: ${r.airdrop.txHash}`);
        }
        if (r.auction.status === 'success') {
          console.log(`      🎯 Auction #${r.auction.auction_id}: ${r.auction.txHash}`);
        }
      }
    });
  }
  
  if (airdropFailureCount > 0 || auctionFailureCount > 0) {
    console.log('\n❌ Failed Claims:');
    results.forEach(r => {
      if (r.airdrop.status === 'failed' || r.airdrop.status === 'error' || 
          r.auction.status === 'failed' || r.auction.status === 'error') {
        console.log(`\n   👤 @${r.username}:`);
        if (r.airdrop.status === 'failed' || r.airdrop.status === 'error') {
          console.log(`      💰 Airdrop Failed: ${r.airdrop.error}`);
        }
        if (r.auction.status === 'failed' || r.auction.status === 'error') {
          console.log(`      🎯 Auction Failed: ${r.auction.error}`);
        }
      }
    });
  }
}

main().catch(console.error);