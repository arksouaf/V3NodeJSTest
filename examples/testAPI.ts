/**
 * Example: Test API endpoints
 * 
 * This script tests all the main API endpoints to ensure they're working correctly
 */

import axios from 'axios';
import { config } from 'dotenv';

config();

const API_BASE = process.env.API_BASE_URL || 'http://localhost:3000/api/v1';

interface TestResult {
  endpoint: string;
  method: string;
  status: 'pass' | 'fail' | 'skip';
  message: string;
  duration?: number;
}

class APITester {
  private results: TestResult[] = [];

  async runTest(
    name: string,
    method: string,
    endpoint: string,
    testFn: () => Promise<void>
  ): Promise<void> {
    const startTime = Date.now();
    
    try {
      console.log(`🧪 Testing ${method} ${endpoint}...`);
      await testFn();
      
      const duration = Date.now() - startTime;
      this.results.push({
        endpoint: name,
        method,
        status: 'pass',
        message: 'Success',
        duration,
      });
      
      console.log(`✅ ${name} - PASSED (${duration}ms)\n`);
    } catch (error) {
      const duration = Date.now() - startTime;
      const message = (error as any).response?.data?.message || (error as Error).message;
      
      this.results.push({
        endpoint: name,
        method,
        status: 'fail',
        message,
        duration,
      });
      
      console.log(`❌ ${name} - FAILED (${duration}ms): ${message}\n`);
    }
  }

  async skipTest(name: string, method: string, reason: string): Promise<void> {
    this.results.push({
      endpoint: name,
      method,
      status: 'skip',
      message: reason,
    });
    
    console.log(`⏭️  ${name} - SKIPPED: ${reason}\n`);
  }

  printSummary(): void {
    console.log('📊 Test Summary');
    console.log('================');
    
    const passed = this.results.filter(r => r.status === 'pass').length;
    const failed = this.results.filter(r => r.status === 'fail').length;
    const skipped = this.results.filter(r => r.status === 'skip').length;
    
    console.log(`Total Tests: ${this.results.length}`);
    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    
    if (failed > 0) {
      console.log('\n❌ Failed Tests:');
      this.results
        .filter(r => r.status === 'fail')
        .forEach(r => console.log(`   ${r.endpoint}: ${r.message}`));
    }
    
    console.log('\n');
  }

  hasFailures(): boolean {
    return this.results.some(r => r.status === 'fail');
  }
}

async function testAPI() {
  const tester = new APITester();
  
  console.log('🚀 Starting API Tests\n');
  console.log(`API Base URL: ${API_BASE}\n`);

  // Test 1: Health Check
  await tester.runTest(
    'Health Check',
    'GET',
    '/health',
    async () => {
      const response = await axios.get(`${API_BASE}/health`);
      if (response.status !== 200) {
        throw new Error(`Expected status 200, got ${response.status}`);
      }
      if (response.data.status !== 'ok') {
        throw new Error(`Expected status 'ok', got '${response.data.status}'`);
      }
    }
  );

  // Test 2: Fee Tiers
  await tester.runTest(
    'Get Fee Tiers',
    'GET',
    '/fee-tiers',
    async () => {
      const response = await axios.get(`${API_BASE}/fee-tiers`);
      if (response.status !== 200) {
        throw new Error(`Expected status 200, got ${response.status}`);
      }
      if (!response.data.feeTiers) {
        throw new Error('Missing feeTiers in response');
      }
    }
  );

  // Test 3: Pool Exists (with invalid data)
  await tester.runTest(
    'Pool Exists - Invalid Request',
    'POST',
    '/pool/exists',
    async () => {
      try {
        await axios.post(`${API_BASE}/pool/exists`, {
          // Missing required fields
        });
        throw new Error('Should have failed with 400');
      } catch (error) {
        if ((error as any).response?.status !== 400) {
          throw new Error(`Expected 400 error, got ${(error as any).response?.status}`);
        }
      }
    }
  );

  // Test 4: Token Info (with invalid address)
  await tester.runTest(
    'Token Info - Invalid Address',
    'GET',
    '/token/invalid',
    async () => {
      try {
        await axios.get(`${API_BASE}/token/invalid`);
        throw new Error('Should have failed');
      } catch (error) {
        if ((error as any).response?.status !== 500) {
          throw new Error(`Expected 500 error, got ${(error as any).response?.status}`);
        }
      }
    }
  );

  // Test 5: Check Approval - Invalid Request
  await tester.runTest(
    'Check Approval - Invalid Request',
    'POST',
    '/approval/check',
    async () => {
      try {
        await axios.post(`${API_BASE}/approval/check`, {
          // Missing required fields
        });
        throw new Error('Should have failed with 400');
      } catch (error) {
        if ((error as any).response?.status !== 400) {
          throw new Error(`Expected 400 error, got ${(error as any).response?.status}`);
        }
      }
    }
  );

  // Test 6: Position Mint - Invalid Request
  await tester.runTest(
    'Position Mint - Invalid Request',
    'POST',
    '/position/mint',
    async () => {
      try {
        await axios.post(`${API_BASE}/position/mint`, {
          // Missing required fields
        });
        throw new Error('Should have failed with 400');
      } catch (error) {
        if ((error as any).response?.status !== 400) {
          throw new Error(`Expected 400 error, got ${(error as any).response?.status}`);
        }
      }
    }
  );

  // Skip tests that require actual blockchain interaction
  await tester.skipTest(
    'Pool Info - Valid Request',
    'POST',
    'Requires valid token addresses and blockchain connection'
  );

  await tester.skipTest(
    'Token Info - Valid Address',
    'GET',
    'Requires valid token address and blockchain connection'
  );

  await tester.skipTest(
    'Token Balance',
    'GET',
    'Requires valid token and owner addresses'
  );

  await tester.skipTest(
    'Position Mint - Valid Request',
    'POST',
    'Requires valid tokens, private key, and sufficient balances'
  );

  await tester.skipTest(
    'Position Info',
    'GET',
    'Requires existing position token ID'
  );

  // Additional connectivity test
  await tester.runTest(
    'API Connectivity',
    'GET',
    '/',
    async () => {
      try {
        const response = await axios.get(`http://localhost:3000`);
        if (response.status !== 200) {
          throw new Error(`Expected status 200, got ${response.status}`);
        }
      } catch (error) {
        if ((error as any).code === 'ECONNREFUSED') {
          throw new Error('Server is not running. Please start the server with `npm run dev`');
        }
        throw error;
      }
    }
  );

  tester.printSummary();
  
  return !tester.hasFailures();
}

// Example of testing with actual blockchain data (when available)
async function testWithRealData() {
  console.log('🌐 Testing with real blockchain data (if configured)...\n');
  
  const tokenAddress = process.env.TEST_TOKEN_ADDRESS;
  const ownerAddress = process.env.TEST_OWNER_ADDRESS;
  
  if (!tokenAddress || !ownerAddress) {
    console.log('⏭️  Skipping real data tests - TEST_TOKEN_ADDRESS and TEST_OWNER_ADDRESS not configured\n');
    return;
  }

  try {
    // Test token info with real address
    console.log('🧪 Testing token info with real address...');
    const tokenResponse = await axios.get(`${API_BASE}/token/${tokenAddress}`);
    console.log(`✅ Token: ${tokenResponse.data.symbol} (${tokenResponse.data.name})`);
    
    // Test balance with real addresses
    console.log('🧪 Testing balance with real addresses...');
    const balanceResponse = await axios.get(`${API_BASE}/token/${tokenAddress}/balance/${ownerAddress}`);
    console.log(`✅ Balance: ${balanceResponse.data.balance}`);
    
  } catch (error) {
    console.log(`❌ Real data test failed: ${(error as any).response?.data?.message || (error as Error).message}`);
  }
  
  console.log('');
}

// Run tests
if (require.main === module) {
  testAPI()
    .then(async (success) => {
      await testWithRealData();
      
      if (success) {
        console.log('🎉 All basic tests passed!');
        process.exit(0);
      } else {
        console.log('💥 Some tests failed. Please check the output above.');
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error('💥 Test suite failed:', error);
      process.exit(1);
    });
}

export { testAPI };
