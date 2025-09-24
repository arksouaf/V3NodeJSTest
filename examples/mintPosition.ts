/**
 * Example: Mint a new liquidity position
 * 
 * This example demonstrates how to:
 * 1. Check if a pool exists
 * 2. Validate token information
 * 3. Check and approve tokens if needed
 * 4. Mint a liquidity position
 * 5. Monitor transaction status
 */

import axios from 'axios';
import { config } from 'dotenv';

// Load environment variables
config();

const API_BASE = process.env.API_BASE_URL || 'http://localhost:3000/api/v1';

interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
}

interface PositionParams {
  tokenA: TokenInfo;
  tokenB: TokenInfo;
  fee: number;
  amount0Desired: string;
  amount1Desired: string;
  recipient: string;
  slippageTolerance?: number;
  tickLower?: number;
  tickUpper?: number;
}

async function mintLiquidityPosition() {
  try {
    console.log('🚀 Starting liquidity position minting example...\n');

    // Example token addresses (replace with actual addresses on your chain)
    const tokenAAddress = process.env.TOKEN_A_ADDRESS || '0x...';
    const tokenBAddress = process.env.TOKEN_B_ADDRESS || '0x...';
    const recipientAddress = process.env.RECIPIENT_ADDRESS || '0x...';

    // Step 1: Get token information
    console.log('📋 Step 1: Getting token information...');
    
    const [tokenAInfo, tokenBInfo] = await Promise.all([
      axios.get(`${API_BASE}/token/${tokenAAddress}`),
      axios.get(`${API_BASE}/token/${tokenBAddress}`)
    ]);

    const tokenA: TokenInfo = tokenAInfo.data;
    const tokenB: TokenInfo = tokenBInfo.data;

    console.log(`Token A: ${tokenA.symbol} (${tokenA.name})`);
    console.log(`Token B: ${tokenB.symbol} (${tokenB.name})\n`);

    // Step 2: Check if pool exists
    console.log('🏊 Step 2: Checking if pool exists...');
    
    const poolExistsResponse = await axios.post(`${API_BASE}/pool/exists`, {
      tokenA: tokenAAddress,
      tokenB: tokenBAddress,
      fee: 3000 // 0.3% fee tier
    });

    if (!poolExistsResponse.data.exists) {
      throw new Error('Pool does not exist for this token pair');
    }

    console.log('✅ Pool exists!\n');

    // Step 3: Get pool information
    console.log('📊 Step 3: Getting pool information...');
    
    const poolInfoResponse = await axios.post(`${API_BASE}/pool/info`, {
      tokenA,
      tokenB,
      fee: 3000
    });

    const poolInfo = poolInfoResponse.data;
    console.log(`Pool Address: ${poolInfo.address}`);
    console.log(`Current Tick: ${poolInfo.tick}`);
    console.log(`Liquidity: ${poolInfo.liquidity}\n`);

    // Step 4: Check token balances
    console.log('💰 Step 4: Checking token balances...');
    
    const [balanceA, balanceB] = await Promise.all([
      axios.get(`${API_BASE}/token/${tokenAAddress}/balance/${recipientAddress}`),
      axios.get(`${API_BASE}/token/${tokenBAddress}/balance/${recipientAddress}`)
    ]);

    console.log(`${tokenA.symbol} balance: ${balanceA.data.balance}`);
    console.log(`${tokenB.symbol} balance: ${balanceB.data.balance}\n`);

    // Step 5: Check token approvals
    console.log('🔐 Step 5: Checking token approvals...');
    
    const amount0Desired = '1000000000000000000'; // 1 token (18 decimals)
    const amount1Desired = '1000000000000000000'; // 1 token (18 decimals)

    const [approvalA, approvalB] = await Promise.all([
      axios.post(`${API_BASE}/approval/check`, {
        tokenAddress: tokenAAddress,
        ownerAddress: recipientAddress,
        amount: amount0Desired
      }),
      axios.post(`${API_BASE}/approval/check`, {
        tokenAddress: tokenBAddress,
        ownerAddress: recipientAddress,
        amount: amount1Desired
      })
    ]);

    console.log(`${tokenA.symbol} approved: ${approvalA.data.isApproved}`);
    console.log(`${tokenB.symbol} approved: ${approvalB.data.isApproved}\n`);

    // Step 6: Approve tokens if needed (this would require private key)
    if (!approvalA.data.isApproved || !approvalB.data.isApproved) {
      console.log('⚠️  Tokens need approval. This example skips automatic approval.');
      console.log('   You can approve tokens manually or provide privateKey in the approve endpoint.\n');
      
      // Uncomment and provide private key to approve automatically:
      /*
      if (!approvalA.data.isApproved) {
        console.log(`Approving ${tokenA.symbol}...`);
        await axios.post(`${API_BASE}/approval/approve`, {
          tokenAddress: tokenAAddress,
          amount: amount0Desired,
          privateKey: process.env.PRIVATE_KEY
        });
      }

      if (!approvalB.data.isApproved) {
        console.log(`Approving ${tokenB.symbol}...`);
        await axios.post(`${API_BASE}/approval/approve`, {
          tokenAddress: tokenBAddress,
          amount: amount1Desired,
          privateKey: process.env.PRIVATE_KEY
        });
      }
      */
    }

    // Step 7: Mint the position
    console.log('🎯 Step 7: Minting liquidity position...');
    
    const positionParams: PositionParams = {
      tokenA,
      tokenB,
      fee: 3000,
      amount0Desired,
      amount1Desired,
      recipient: recipientAddress,
      slippageTolerance: 50, // 0.5%
      // tickLower and tickUpper will be calculated automatically if not provided
    };

    const mintRequest = {
      position: {
        pool: {
          tokenA: positionParams.tokenA,
          tokenB: positionParams.tokenB,
          fee: positionParams.fee
        },
        amount0Desired: positionParams.amount0Desired,
        amount1Desired: positionParams.amount1Desired,
        recipient: positionParams.recipient,
        slippageTolerance: positionParams.slippageTolerance
      },
      // privateKey: process.env.PRIVATE_KEY // Uncomment to use private key from env
    };

    const mintResponse = await axios.post(`${API_BASE}/position/mint`, mintRequest);
    
    console.log(`✅ Position minting transaction sent!`);
    console.log(`Transaction hash: ${mintResponse.data.hash}\n`);

    // Step 8: Monitor transaction status
    console.log('⏳ Step 8: Monitoring transaction status...');
    
    let attempt = 0;
    const maxAttempts = 20; // Maximum number of attempts
    
    while (attempt < maxAttempts) {
      try {
        const statusResponse = await axios.get(
          `${API_BASE}/position/transaction/${mintResponse.data.hash}`
        );
        
        const status = statusResponse.data;
        console.log(`Attempt ${attempt + 1}: Status = ${status.status}`);
        
        if (status.status === 'confirmed') {
          console.log(`🎉 Position minted successfully!`);
          console.log(`NFT Token ID: ${status.tokenId}`);
          console.log(`Gas Used: ${status.gasUsed}`);
          console.log(`Effective Gas Price: ${status.effectiveGasPrice}\n`);
          
          // Step 9: Get position details
          if (status.tokenId) {
            console.log('📄 Step 9: Getting position details...');
            const positionResponse = await axios.get(`${API_BASE}/position/${status.tokenId}`);
            const position = positionResponse.data;
            
            console.log('Position Details:');
            console.log(`- Token ID: ${position.tokenId}`);
            console.log(`- Owner: ${position.owner}`);
            console.log(`- Tick Lower: ${position.tickLower}`);
            console.log(`- Tick Upper: ${position.tickUpper}`);
            console.log(`- Liquidity: ${position.liquidity}`);
          }
          
          break;
        } else if (status.status === 'failed') {
          console.log(`❌ Transaction failed!`);
          break;
        }
        
        // Wait 5 seconds before next attempt
        await new Promise(resolve => setTimeout(resolve, 5000));
        attempt++;
        
      } catch (error) {
        console.log(`Error checking status: ${(error as Error).message}`);
        attempt++;
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }

    if (attempt >= maxAttempts) {
      console.log('⚠️  Transaction status check timed out. Please check manually.');
    }

  } catch (error) {
    console.error('❌ Error minting position:', (error as any).response?.data || (error as Error).message);
  }
}

// Run the example
if (require.main === module) {
  mintLiquidityPosition()
    .then(() => {
      console.log('\n✨ Example completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Example failed:', error);
      process.exit(1);
    });
}

export { mintLiquidityPosition };
