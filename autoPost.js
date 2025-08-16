import { 
    NobleEd25519Signer,
    FarcasterNetwork,
    makeCastAdd,
    getSSLHubRpcClient,
    getInsecureHubRpcClient,
    hexStringToBytes,
    makeReactionAdd,
    ReactionType
  } from '@farcaster/hub-nodejs';
  import { readFileSync, readdirSync, writeFileSync, existsSync } from 'fs';
  import { faker } from '@faker-js/faker';
  import 'dotenv/config';
  
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
  
  const HUBS = [
    'crackle.farcaster.xyz:3383',
    'nemes.farcaster.xyz:2283',
    'hoyt.farcaster.xyz:2283'
  ];
  
  const AI_PROMPTS = {
    morning: [
      "Generate a motivational good morning post for social media. Keep it short, positive, and inspiring. Include relevant emoji.",
      "Create a brief morning greeting post about starting the day with purpose and energy. Add appropriate emojis.",
      "Write a short post about morning productivity and gratitude. Make it engaging and motivational.",
      "Generate a morning post about new opportunities and fresh starts. Keep it under 50 words with emojis.",
      "Create a GM (good morning) post for crypto/web3 community. Make it energetic and community-focused."
    ],
    
    afternoon: [
      "Generate a motivational midday check-in post. Focus on progress and staying focused. Include emojis.",
      "Create a short post about afternoon productivity and maintaining momentum. Add relevant emojis.",
      "Write a brief post about pushing through challenges and staying determined. Make it inspiring.",
      "Generate a post about learning and growth during the day. Keep it positive and engaging.",
      "Create a post about building and creating during productive hours. Add appropriate emojis."
    ],
    
    evening: [
      "Generate a reflective evening post about daily accomplishments and gratitude. Include peaceful emojis.",
      "Create a short post about wrapping up the day and looking forward to tomorrow. Add relevant emojis.",
      "Write a brief evening reflection on lessons learned and progress made. Make it thoughtful.",
      "Generate a post about ending the day with positive thoughts and excitement for tomorrow.",
      "Create an evening post about rest, reflection, and preparation for tomorrow's opportunities."
    ],
    
    tech: [
      "Generate a short post about blockchain technology and its future impact. Keep it accessible and exciting.",
      "Create a brief post about web3 innovation and decentralization. Add relevant tech emojis.",
      "Write a post about AI and crypto intersection. Make it thought-provoking but simple.",
      "Generate a post about building in tech and the future of innovation. Keep it inspiring.",
      "Create a post about open source technology and community collaboration."
    ],
    
    casual: [
      "Generate a casual, relatable post about daily life and random thoughts. Make it conversational and fun.",
      "Create a short post about coffee, productivity, or work-life balance. Add appropriate emojis.",
      "Write a brief post about weekend plans or life updates. Keep it friendly and engaging.",
      "Generate a conversational post about hobbies, interests, or personal insights.",
      "Create a casual post about finding inspiration in everyday moments."
    ]
  };
  
  const CONTENT_POOLS = {
    morning: [
      "GM everyone! Ready to conquer this beautiful day ☀️",
      "Morning coffee hits different when you're building something amazing ☕",
      "Rise and grind! Today's energy is unmatched 💪",
      "Starting the day with gratitude and good vibes ✨",
      "New day, new opportunities to create something incredible 🚀",
      "GM fam! Let's make today legendary 🌟",
      "Morning thoughts: Every day is a chance to level up 📈",
      "Coffee ready, mind sharp, let's build! ☕💻"
    ],
    
    afternoon: [
      "Midday check-in: How's everyone crushing their goals today? 🎯",
      "Lunch break thoughts: Progress over perfection, always 📊",
      "Afternoon grind mode: ON 🔥",
      "Half the day done, infinite possibilities ahead ✨",
      "Quick reminder: You're doing better than you think 💪",
      "Afternoon energy: Still going strong 💯",
      "Building something cool today, can't wait to share! 🛠️",
      "The afternoon sun hits different when you're in flow state ☀️"
    ],
    
    evening: [
      "Wrapping up another productive day. Grateful for the journey 🙏",
      "Evening reflections: Small steps, big dreams 🌙",
      "Today was a good day to build and connect 🤝",
      "Sunset thoughts: Tomorrow will be even better ✨",
      "Evening vibes: Reflecting on today's wins 🏆",
      "The day is done, but the vision never sleeps 💫",
      "Good evening everyone! Hope your day was amazing 🌅",
      "Ending the day with gratitude and excitement for tomorrow 🌟"
    ],
    
    tech: [
      "The future of web3 is being built right now, and we're part of it 🚀",
      "Blockchain technology still feels like magic to me ✨",
      "Decentralization isn't just tech - it's freedom 🌍",
      "Every line of code is a step toward a better future 💻",
      "Web3 is changing everything, one block at a time ⛓️",
      "Building on-chain is like painting the future 🎨",
      "The intersection of AI and crypto is absolutely fascinating 🤖",
      "Open source is the way forward 🛠️"
    ],
    
    motivational: [
      "Your only competition is who you were yesterday 📈",
      "Dreams don't work unless you do ✨",
      "Every expert was once a beginner 🌱",
      "Success is not final, failure is not fatal 💪",
      "The best time to start was yesterday. The second best time is now ⏰",
      "You're capable of more than you realize 🚀",
      "Embrace the journey, not just the destination 🛤️",
      "Small progress is still progress 📊"
    ],
    
    casual: [
      "Anyone else or just me? Coffee is basically a productivity potion ☕",
      "Random thought: Why do the best ideas come during walks? 🚶‍♂️",
      "That moment when everything just clicks 💡",
      "Music recommendations for deep work? Drop them below 🎵",
      "Weekend plans are already forming in my mind 🌅",
      "Sometimes you need to step back to see the bigger picture 🖼️",
      "Finding inspiration in the smallest things today ✨",
      "Life update: Still figuring it out, and that's okay 😄"
    ]
  };
  
  const REACTIONS = ["💯", "🔥", "✨", "🚀", "💪", "🙌", "👏", "❤️", "🧠", "⭐"];
  
  class DailyPosterWithLikes {
    constructor() {
      this.accounts = [];
      this.dailyPosts = new Map(); // Track today's posts
      this.loadAccounts();
      this.isRunning = false;
      this.loadDailyData();
    }
  
    loadAccounts() {
      const accounts = [];
      try {
        const files = readdirSync('accounts').filter((f) => f.endsWith('.json'));
        for (const file of files) {
          try {
            const a = JSON.parse(readFileSync(`accounts/${file}`, 'utf8'));
            
            const account = {
              fid: parseInt(a.fid),
              username: a.username,
              address: a.custody.address,
              privateKey: a.custody.privateKey,
              primarySignerPrivateKey: a.primarySigner.privateKey,
              primarySignerPublicKey: a.primarySigner.publicKey,
              additionalSignerPrivateKey: a.additionalSigner?.ed25519PrivateKey || null,
              additionalSignerPublicKey: a.additionalSigner?.ed25519PublicKey || null,
              filename: file,
              hasPostedToday: false,
              todayPostHash: null,
              likesGiven: []
            };
            
            accounts.push(account);
            
          } catch (error) {
            console.log(`⚠️ Failed to load ${file}: ${error.message}`);
          }
        }
        
        this.accounts = accounts;
        console.log(`📚 Loaded ${this.accounts.length} accounts from JSON files`);
        
      } catch (error) {
        console.log('❌ Failed to read accounts directory:', error.message);
      }
    }
  
    loadDailyData() {
      const today = new Date().toDateString();
      const filename = `daily_data_${today.replace(/\s/g, '_')}.json`;
      
      if (existsSync(filename)) {
        try {
          const data = JSON.parse(readFileSync(filename, 'utf8'));
          
          // Convert hash arrays back to Uint8Array
          this.dailyPosts = new Map();
          if (data.posts) {
            data.posts.forEach(([fid, post]) => {
              let hashBytes;
              
              // Handle both old Buffer format and new array format
              if (post.hash && post.hash.type === 'Buffer' && post.hash.data) {
                // Old Buffer format
                hashBytes = new Uint8Array(post.hash.data);
              } else if (Array.isArray(post.hash)) {
                // New array format
                hashBytes = new Uint8Array(post.hash);
              } else {
                console.log(`⚠️ Invalid hash format for FID ${fid}, skipping...`);
                return;
              }
              
              this.dailyPosts.set(fid, {
                hash: hashBytes,
                content: post.content,
                timestamp: post.timestamp,
                username: post.username
              });
            });
          }
          
          // Update account status
          this.accounts.forEach(account => {
            const dailyData = data.accounts?.[account.fid];
            if (dailyData) {
              account.hasPostedToday = dailyData.hasPosted;
              
              // Handle postHash
              if (dailyData.postHash) {
                if (dailyData.postHash.type === 'Buffer' && dailyData.postHash.data) {
                  account.todayPostHash = new Uint8Array(dailyData.postHash.data);
                } else if (Array.isArray(dailyData.postHash)) {
                  account.todayPostHash = new Uint8Array(dailyData.postHash);
                }
              }
              
              account.likesGiven = dailyData.likesGiven || [];
            }
          });
          
          console.log(`📅 Loaded daily data: ${this.dailyPosts.size} posts tracked`);
          
          // Debug: Show loaded hashes
          this.dailyPosts.forEach((post, fid) => {
            const hashStr = post.hash.length > 0 ? `${post.hash.length} bytes` : 'EMPTY';
            console.log(`📍 FID ${fid}: ${hashStr} - @${post.username}`);
          });
          
        } catch (error) {
          console.log('⚠️ Could not load daily data, starting fresh:', error.message);
        }
      }
    }
  
    saveDailyData() {
      const today = new Date().toDateString();
      const filename = `daily_data_${today.replace(/\s/g, '_')}.json`;
      
      const accountData = {};
      this.accounts.forEach(account => {
        accountData[account.fid] = {
          hasPosted: account.hasPostedToday,
          postHash: account.todayPostHash ? Array.from(account.todayPostHash) : null,
          likesGiven: account.likesGiven
        };
      });
      
      // Convert hash bytes to arrays for JSON storage
      const postsForStorage = [];
      this.dailyPosts.forEach((post, fid) => {
        postsForStorage.push([fid, {
          hash: Array.from(post.hash),
          content: post.content,
          timestamp: post.timestamp,
          username: post.username
        }]);
      });
      
      const data = {
        date: today,
        posts: postsForStorage,
        accounts: accountData
      };
      
      writeFileSync(filename, JSON.stringify(data, null, 2));
    }
  
    getHub() {
      for (const hubUrl of HUBS) {
        try {
          try {
            return getSSLHubRpcClient(hubUrl);
          } catch {
            return getInsecureHubRpcClient(hubUrl);
          }
        } catch {
          continue;
        }
      }
      throw new Error('No Hub available');
    }
  
    async submitToHub(message, maxRetries = 3) {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        let hubClient;
        
        try {
          hubClient = this.getHub();
          const result = await hubClient.submitMessage(message);
          
          if (result.isOk()) {
            return { success: true, message: result.value };
          } else {
            if (attempt === maxRetries) {
              return { success: false, error: result.error };
            }
          }
        } catch (error) {
          if (attempt === maxRetries) {
            return { success: false, error: error.message };
          }
        } finally {
          if (hubClient) {
            hubClient.close();
          }
        }
        
        await this.sleep(2000 * attempt);
      }
    }
  
    async generateAIContent(promptCategory) {
      if (!GEMINI_API_KEY) {
        console.log('⚠️ GEMINI_API_KEY not found, falling back to static content');
        return this.generateStaticContent(promptCategory);
      }
  
      try {
        const prompts = AI_PROMPTS[promptCategory] || AI_PROMPTS.casual;
        const selectedPrompt = this.randomFromArray(prompts);
        
        const response = await fetch(GEMINI_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-goog-api-key': GEMINI_API_KEY
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: selectedPrompt
                  }
                ]
              }
            ]
          })
        });
  
        if (!response.ok) {
          throw new Error(`Gemini API error: ${response.status}`);
        }
  
        const data = await response.json();
        
        if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) {
          let aiContent = data.candidates[0].content.parts[0].text.trim();
          
          // Clean up AI response
          aiContent = aiContent.replace(/^["']|["']$/g, ''); // Remove quotes
          aiContent = aiContent.replace(/\n+/g, ' '); // Replace newlines with space
          aiContent = aiContent.substring(0, 280); // Twitter/Farcaster length limit
          
          console.log(`🤖 Generated AI content: "${aiContent}"`);
          return aiContent;
        } else {
          throw new Error('Invalid response format from Gemini API');
        }
  
      } catch (error) {
        console.log(`❌ AI generation failed: ${error.message}`);
        console.log('🔄 Falling back to static content...');
        return this.generateStaticContent(promptCategory);
      }
    }
  
    generateStaticContent(promptCategory) {
      const hour = new Date().getHours();
      let contentPool;
      
      if (promptCategory) {
        contentPool = CONTENT_POOLS[promptCategory] || CONTENT_POOLS.casual;
      } else {
        // Time-based fallback
        if (hour >= 5 && hour <= 11) {
          contentPool = Math.random() < 0.7 ? CONTENT_POOLS.morning : CONTENT_POOLS.motivational;
        } else if (hour >= 12 && hour <= 16) {
          contentPool = Math.random() < 0.6 ? CONTENT_POOLS.afternoon : CONTENT_POOLS.tech;
        } else if (hour >= 17 && hour <= 21) {
          contentPool = Math.random() < 0.6 ? CONTENT_POOLS.evening : CONTENT_POOLS.casual;
        } else {
          contentPool = Math.random() < 0.5 ? CONTENT_POOLS.casual : CONTENT_POOLS.motivational;
        }
      }
      
      let content = this.randomFromArray(contentPool);
      
      // Sometimes add emoji
      if (Math.random() < 0.4) {
        const emoji = this.randomFromArray(REACTIONS);
        if (!content.includes(emoji)) {
          content += ` ${emoji}`;
        }
      }
      
      return content;
    }
  
    randomFromArray(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }
  
    sleep(ms) {
      return new Promise(resolve => setTimeout(resolve, ms));
    }
  
    async postCast(account, content) {
      try {
        let signerKey = account.primarySignerPrivateKey;
        
        if (!signerKey && account.additionalSignerPrivateKey) {
          signerKey = account.additionalSignerPrivateKey;
        }
        
        if (!signerKey) {
          return { success: false, error: 'No valid signer key found' };
        }
        
        const hexBytesResult = hexStringToBytes(signerKey);
        if (hexBytesResult.isErr()) {
          return { success: false, error: `Invalid hex key: ${hexBytesResult.error}` };
        }
        
        const privateKeyBytes = hexBytesResult.value;
        const signer = new NobleEd25519Signer(privateKeyBytes);
        
        const castOptions = {
          fid: Number(account.fid),
          network: FarcasterNetwork.MAINNET,
        };
  
        const result = await makeCastAdd(
          { text: content },
          castOptions,
          signer
        );
  
        if (!result.isOk()) {
          return { success: false, error: result.error };
        }
  
        const submitResult = await this.submitToHub(result.value);
        
        if (submitResult.success) {
          // Extract proper hash from the cast message
          const castMessage = result.value;
          const castHash = castMessage.hash;
          
          console.log(`📍 Cast hash: ${castHash ? Array.from(castHash).join(',') : 'MISSING'}`);
          
          if (castHash && castHash.length === 20) {
            this.dailyPosts.set(account.fid, {
              hash: castHash,
              content: content,
              timestamp: Date.now(),
              username: account.username
            });
            
            account.hasPostedToday = true;
            account.todayPostHash = castHash;
            this.saveDailyData();
          } else {
            console.log(`⚠️ Invalid hash received for @${account.username}`);
          }
        }
        
        return submitResult;
  
      } catch (error) {
        return { success: false, error: error.message };
      }
    }
  
    async likeCast(account, targetCastHash, targetFid) {
      try {
        let signerKey = account.primarySignerPrivateKey;
        
        if (!signerKey && account.additionalSignerPrivateKey) {
          signerKey = account.additionalSignerPrivateKey;
        }
        
        if (!signerKey) {
          return { success: false, error: 'No valid signer key found' };
        }
        
        const hexBytesResult = hexStringToBytes(signerKey);
        if (hexBytesResult.isErr()) {
          return { success: false, error: `Invalid hex key: ${hexBytesResult.error}` };
        }
        
        const privateKeyBytes = hexBytesResult.value;
        const signer = new NobleEd25519Signer(privateKeyBytes);
        
        const reactionOptions = {
          fid: Number(account.fid),
          network: FarcasterNetwork.MAINNET,
        };
  
        const targetCastId = {
          fid: targetFid,
          hash: targetCastHash
        };
  
        const result = await makeReactionAdd(
          {
            type: ReactionType.LIKE,
            targetCastId: targetCastId
          },
          reactionOptions,
          signer
        );
  
        if (!result.isOk()) {
          return { success: false, error: result.error };
        }
  
        const submitResult = await this.submitToHub(result.value);
        
        if (submitResult.success) {
          const targetKey = `${targetFid}:${Array.from(targetCastHash).join(',')}`;
          account.likesGiven.push(targetKey);
          this.saveDailyData();
        }
        
        return submitResult;
  
      } catch (error) {
        return { success: false, error: error.message };
      }
    }
  
    async dailyPost(account) {
      if (account.hasPostedToday) {
        console.log(`✅ @${account.username} already posted today`);
        return true;
      }
  
      try {
        const content = await this.generateAIContent();
        console.log(`📝 @${account.username} (FID ${account.fid}) posting: "${content}"`);
        
        const result = await this.postCast(account, content);
        
        if (result.success) {
          console.log(`✅ @${account.username} posted successfully`);
          return true;
        } else {
          console.log(`❌ @${account.username} failed to post: ${result.error}`);
          return false;
        }
        
      } catch (error) {
        console.log(`❌ Error posting for @${account.username}:`, error.message);
        return false;
      }
    }
  
    async crossLikePhase() {
      console.log('❤️ Starting cross-like phase...');
      
      const postsToLike = Array.from(this.dailyPosts.entries());
      
      for (const account of this.accounts) {
        if (!account.hasPostedToday) continue;
        
        const availablePosts = postsToLike.filter(([fid, post]) => {
          const targetKey = `${fid}:${Array.from(post.hash).join(',')}`;
          return fid !== account.fid && !account.likesGiven.includes(targetKey);
        });
        
        if (availablePosts.length === 0) {
          console.log(`😴 @${account.username} has no posts to like`);
          continue;
        }
        
        // Like 1-3 random posts
        const likesToGive = Math.min(
          Math.floor(Math.random() * 3) + 1, 
          availablePosts.length
        );
        
        const shuffledPosts = availablePosts.sort(() => Math.random() - 0.5);
        
        for (let i = 0; i < likesToGive; i++) {
          const [targetFid, post] = shuffledPosts[i];
          
          // Check if hash exists and is valid
          if (!post.hash || post.hash.length !== 20) {
            console.log(`⚠️ Skipping like - invalid hash for @${post.username}'s post`);
            continue;
          }
          
          console.log(`❤️ @${account.username} liking @${post.username}'s post`);
          
          const likeResult = await this.likeCast(account, post.hash, targetFid);
          
          if (likeResult.success) {
            console.log(`✅ Like successful`);
          } else {
            console.log(`❌ Like failed: ${likeResult.error}`);
          }
          
          // Random delay between likes (30-120 seconds)
          const delay = Math.random() * 90000 + 30000;
          await this.sleep(2000);
        }
        
        // Random delay between accounts (2-5 minutes)
        const accountDelay = Math.random() * 180000 + 120000;
        await this.sleep(2000);
      }
    }
  
    async startDailyPoster() {
      if (this.isRunning) {
        console.log('⚠️ Daily poster is already running');
        return;
      }
  
      if (this.accounts.length === 0) {
        console.log('❌ No accounts loaded');
        return;
      }
  
      this.isRunning = true;
      console.log(`🤖 Starting daily poster for ${this.accounts.length} accounts`);
      
      const today = new Date().toDateString();
      console.log(`📅 Today: ${today}`);
  
      // Phase 1: Daily Posts
      console.log('\n📝 Phase 1: Daily Posts');
      console.log('========================');
      
      const shuffledAccounts = [...this.accounts].sort(() => Math.random() - 0.5);
      
      for (const account of shuffledAccounts) {
        if (!this.isRunning) break;
        
        await this.dailyPost(account);
        
        // Random delay between posts (2-5 minutes)
        // const delay = Math.random() * 180000 + 120000;
        // const delayMinutes = Math.round(delay / 60000);
        // console.log(`⏱️ Waiting ${delayMinutes} minutes before next post...\n`);
        await this.sleep(2000);
      }
  
      // Phase 2: Cross Likes (after all posts are done)
      console.log('\n❤️ Phase 2: Cross Likes');
      console.log('=======================');
      
      // Wait a bit before starting likes
    //   console.log('⏳ Waiting 10 minutes before starting cross-likes...');
      await this.sleep(2000); // 10 minutes
      
      await this.crossLikePhase();
      
      console.log('\n🎉 Daily posting cycle complete!');
      console.log(`📊 Stats:`);
      console.log(`   Posts: ${this.dailyPosts.size}/${this.accounts.length}`);
      
      const totalLikes = this.accounts.reduce((sum, acc) => sum + acc.likesGiven.length, 0);
      console.log(`   Likes: ${totalLikes}`);
      
      this.isRunning = false;
    }
  
    stop() {
      this.isRunning = false;
      console.log('⏹️ Daily poster stopped');
    }
  
    getDailyStats() {
      const today = new Date().toDateString();
      const posted = this.accounts.filter(acc => acc.hasPostedToday).length;
      const totalLikes = this.accounts.reduce((sum, acc) => sum + acc.likesGiven.length, 0);
      
      console.log(`📊 Daily Stats for ${today}`);
      console.log(`========================`);
      console.log(`📝 Posts: ${posted}/${this.accounts.length}`);
      console.log(`❤️ Likes: ${totalLikes}`);
      console.log(`📱 Posts tracked: ${this.dailyPosts.size}`);
      
      if (posted < this.accounts.length) {
        console.log('\n⏳ Pending posts:');
        this.accounts
          .filter(acc => !acc.hasPostedToday)
          .forEach(acc => console.log(`   • @${acc.username}`));
      }
    }
  
    listAccounts() {
      console.log('📋 Available accounts:');
      if (this.accounts.length === 0) {
        console.log('   No accounts found in accounts/ directory');
        return;
      }
      
      this.accounts.forEach((account, index) => {
        const posted = account.hasPostedToday ? '✅' : '⏳';
        const likes = account.likesGiven.length;
        console.log(`   ${index}: ${posted} @${account.username} (FID ${account.fid}) - Likes: ${likes}`);
      });
    }
  }
  
  // Main execution
  const poster = new DailyPosterWithLikes();
  
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down gracefully...');
    poster.stop();
    process.exit(0);
  });
  
  const args = process.argv.slice(2);
  
  async function main() {
    console.log('🚀 Daily Farcaster Poster with Cross-Likes');
    console.log('===========================================\n');
    
    if (args.includes('--help') || args.includes('-h')) {
      console.log('Usage: node dailyPoster.js [options]\n');
      console.log('Options:');
      console.log('  --stats, -s            Show daily stats');
      console.log('  --list, -l             List all accounts and status');
      console.log('  --likes-only           Only run cross-likes phase');
      console.log('  --help, -h             Show help\n');
      console.log('Examples:');
      console.log('  node dailyPoster.js              # Run full daily cycle');
      console.log('  node dailyPoster.js --stats      # Show stats');
      console.log('  node dailyPoster.js --likes-only # Only cross-likes');
      return;
    }
    
    if (args.includes('--stats') || args.includes('-s')) {
      poster.getDailyStats();
      return;
    }
    
    if (args.includes('--list') || args.includes('-l')) {
      poster.listAccounts();
      return;
    }
    
    if (args.includes('--likes-only')) {
      console.log('❤️ Running cross-likes only...');
      await poster.crossLikePhase();
      return;
    }
    
    if (poster.accounts.length > 0) {
      poster.listAccounts();
      console.log('\n⚡ Starting in 5 seconds... Press Ctrl+C to cancel');
      
      setTimeout(async () => {
        try {
          await poster.startDailyPoster();
        } catch (error) {
          console.error('❌ Failed to start daily poster:', error);
        }
      }, 5000);
      
    } else {
      console.log('❌ No accounts found in accounts/ directory');
    }
  }
  
  main().catch(console.error);
  
  export { DailyPosterWithLikes };