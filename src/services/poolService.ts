import { ethers } from 'ethers';
import { Pool, computePoolAddress, FeeAmount, TICK_SPACINGS, TickMath } from '@uniswap/v3-sdk';
import { Token } from '@uniswap/sdk-core';
import JSBI from 'jsbi';
import { appConfig } from '../config';
import { PoolInfo, PoolParams, TokenInfo } from '../types';
import { isValidAddress, retry } from '../utils/helpers';

// Uniswap V3 Pool ABI
const POOL_ABI = [
  'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
  'function liquidity() external view returns (uint128)',
  'function fee() external view returns (uint24)',
  'function token0() external view returns (address)',
  'function token1() external view returns (address)',
  'function tickSpacing() external view returns (int24)',
];

// Uniswap V3 Factory ABI
const FACTORY_ABI = [
  'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)',
  'function createPool(address tokenA, address tokenB, uint24 fee) external returns (address pool)',
  'function owner() external view returns (address)',
  'function feeAmountTickSpacing(uint24 fee) external view returns (int24)',
];

export class PoolService {
  private provider: ethers.providers.JsonRpcProvider;
  private factoryContract: ethers.Contract;

  constructor() {
    this.provider = new ethers.providers.JsonRpcProvider(appConfig.chain.rpcUrl);
    this.factoryContract = new ethers.Contract(
      appConfig.chain.factoryAddress,
      FACTORY_ABI,
      this.provider
    );
  }

  /**
   * Create a Token instance from TokenInfo
   */
  private createToken(tokenInfo: TokenInfo): Token {
    return new Token(
      appConfig.chain.chainId,
      tokenInfo.address,
      tokenInfo.decimals,
      tokenInfo.symbol,
      tokenInfo.name
    );
  }

  /**
   * Get pool address from factory, create pool if it doesn't exist
   */
  async getPoolAddress(tokenA: string, tokenB: string, fee: FeeAmount): Promise<string> {
    try {
      if (!isValidAddress(tokenA) || !isValidAddress(tokenB)) {
        throw new Error('Invalid token addresses');
      }

      const poolAddress = await retry(async () => {
        return await this.factoryContract.getPool(tokenA, tokenB, fee);
      });

      // If pool doesn't exist, create it
      if (poolAddress === ethers.constants.AddressZero) {
        console.log(`Pool doesn't exist for ${tokenA}/${tokenB} with fee ${fee}. Creating new pool...`);
        return await this.createNewPool(tokenA, tokenB, fee);
      }

      return poolAddress;
    } catch (error) {
      console.error('Error getting pool address:', error);
      throw new Error(`Failed to get pool address: ${(error as Error).message}`);
    }
  }

  /**
   * Create a new pool on the factory
   */
  async createNewPool(tokenA: string, tokenB: string, fee: FeeAmount): Promise<string> {
    try {
      console.log(`Creating new pool for ${tokenA}/${tokenB} with fee ${fee}`);
      
      if (!appConfig.privateKey) {
        throw new Error('Private key required to create pool');
      }

      // Create wallet and connect to factory contract
      const wallet = new ethers.Wallet(appConfig.privateKey, this.provider);
      const factoryContractWithSigner = this.factoryContract.connect(wallet);
      
      // Create pool transaction
      const tx = await factoryContractWithSigner.createPool(tokenA, tokenB, fee);
      
      console.log(`Pool creation transaction sent: ${tx.hash}`);
      
      // Wait for confirmation
      const receipt = await tx.wait();
      
      if (!receipt.status) {
        throw new Error('Pool creation transaction failed');
      }

      // Get the newly created pool address
      const poolAddress = await this.factoryContract.getPool(tokenA, tokenB, fee);
      
      if (poolAddress === ethers.constants.AddressZero) {
        throw new Error('Pool creation failed - pool address is still zero');
      }

      console.log(`New pool created at address: ${poolAddress}`);
      return poolAddress;
    } catch (error) {
      console.error('Error creating new pool:', error);
      throw new Error(`Failed to create new pool: ${(error as Error).message}`);
    }
  }

  /**
   * Compute pool address using SDK
   */
  computePoolAddressFromTokens(tokenA: TokenInfo, tokenB: TokenInfo, fee: FeeAmount): string {
    try {
      const token0 = this.createToken(tokenA);
      const token1 = this.createToken(tokenB);

      return computePoolAddress({
        factoryAddress: appConfig.chain.factoryAddress,
        tokenA: token0,
        tokenB: token1,
        fee,
      });
    } catch (error) {
      console.error('Error computing pool address:', error);
      throw new Error(`Failed to compute pool address: ${(error as Error).message}`);
    }
  }

  /**
   * Get pool state data
   */
  async getPoolState(poolAddress: string): Promise<{
    sqrtPriceX96: string;
    tick: number;
    liquidity: string;
    fee: number;
    token0: string;
    token1: string;
    tickSpacing: number;
  }> {
    try {
      if (!isValidAddress(poolAddress)) {
        throw new Error('Invalid pool address');
      }

      const poolContract = new ethers.Contract(poolAddress, POOL_ABI, this.provider);

      const [slot0, liquidity, fee, token0, token1, tickSpacing] = await Promise.all([
        poolContract.slot0(),
        poolContract.liquidity(),
        poolContract.fee(),
        poolContract.token0(),
        poolContract.token1(),
        poolContract.tickSpacing(),
      ]);

      return {
        sqrtPriceX96: slot0.sqrtPriceX96.toString(),
        tick: slot0.tick,
        liquidity: liquidity.toString(),
        fee: fee,
        token0: token0,
        token1: token1,
        tickSpacing: tickSpacing,
      };
    } catch (error) {
      console.error('Error getting pool state:', error);
      throw new Error(`Failed to get pool state: ${(error as Error).message}`);
    }
  }

  /**
   * Create Pool instance from pool parameters
   */
  async createPool(poolParams: PoolParams): Promise<Pool> {
    try {
      const token0 = this.createToken(poolParams.tokenA);
      const token1 = this.createToken(poolParams.tokenB);
      const fee = poolParams.fee as FeeAmount;

      // Get pool address (will create if doesn't exist)
      const poolAddress = await this.getPoolAddress(
        poolParams.tokenA.address,
        poolParams.tokenB.address,
        fee
      );

      // Try to get pool state, initialize if needed
      let poolState;
      try {
        poolState = await this.getPoolState(poolAddress);
        
        // Check if pool is initialized (sqrtPriceX96 > 0)
        if (poolState.sqrtPriceX96 === '0') {
          console.log('Pool exists but not initialized, initializing...');
          poolState = await this.initializePoolIfNeeded(poolAddress, token0, token1, fee);
        }
      } catch (error) {
        // If pool state can't be retrieved, it might be uninitialized
        console.log('Pool may be uninitialized, attempting to initialize...');
        poolState = await this.initializePoolIfNeeded(poolAddress, token0, token1, fee);
      }

      // Validate price is within bounds (simplified check)
      const sqrtPriceX96Str = poolState.sqrtPriceX96;
      if (sqrtPriceX96Str === '0') {
        throw new Error('Pool price is zero - pool may not be properly initialized');
      }
      
      console.log(`Pool state - sqrtPriceX96: ${sqrtPriceX96Str}, tick: ${poolState.tick}, liquidity: ${poolState.liquidity}`);

      // Create Pool instance
      const pool = new Pool(
        token0,
        token1,
        fee,
        poolState.sqrtPriceX96,
        poolState.liquidity,
        poolState.tick
      );

      return pool;
    } catch (error) {
      console.error('Error creating pool:', error);
      throw new Error(`Failed to create pool: ${(error as Error).message}`);
    }
  }

  /**
   * Initialize pool if needed with default price (1:1 ratio)
   */
  async initializePoolIfNeeded(poolAddress: string, token0: Token, token1: Token, fee: FeeAmount): Promise<any> {
    try {
      // Try to get slot0 to check if pool is initialized
      const poolContract = new ethers.Contract(
        poolAddress,
        [
          'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
          'function initialize(uint160 sqrtPriceX96) external'
        ],
        this.provider
      );

      try {
        const slot0 = await poolContract.slot0();
        // If we can read slot0 and sqrtPriceX96 is not 0, pool is initialized
        if (slot0.sqrtPriceX96.toString() !== '0') {
          return {
            sqrtPriceX96: slot0.sqrtPriceX96.toString(),
            tick: slot0.tick,
            liquidity: '0', // New pool has no liquidity yet
            fee: fee,
            token0: token0,
            token1: token1,
            tickSpacing: this.getTickSpacing(fee),
          };
        }
      } catch (error) {
        console.log('Pool not initialized yet, will initialize with default price...');
      }

      // Calculate initial price (1:1 ratio adjusted for decimals)
      const initialPrice = this.calculateInitialPrice(token0, token1);
      
      console.log(`Initializing pool with price: ${initialPrice}`);

      // Initialize the pool
      if (appConfig.privateKey) {
        const wallet = new ethers.Wallet(appConfig.privateKey, this.provider);
        const poolContractWithSigner = poolContract.connect(wallet);
        
        const initTx = await poolContractWithSigner.initialize(initialPrice);
        console.log(`Pool initialization transaction sent: ${initTx.hash}`);
        
        await initTx.wait();
        console.log('Pool initialized successfully');
      } else {
        throw new Error('Private key required to initialize pool');
      }

      // Return initialized state
      const slot0 = await poolContract.slot0();
      return {
        sqrtPriceX96: slot0.sqrtPriceX96.toString(),
        tick: slot0.tick,
        liquidity: '0', // New pool has no liquidity yet
        fee: fee,
        token0: token0,
        token1: token1,
        tickSpacing: this.getTickSpacing(fee),
      };
    } catch (error) {
      console.error('Error initializing pool:', error);
      throw new Error(`Failed to initialize pool: ${(error as Error).message}`);
    }
  }

  /**
   * Calculate initial price for pool (safe 1:1 ratio)
   */
  private calculateInitialPrice(token0: Token, token1: Token): string {
    try {
      // Use tick 0 which represents a 1:1 price ratio
      // This is a safe default that's always within valid bounds
      const tick = 0;
      const sqrtPriceX96 = TickMath.getSqrtRatioAtTick(tick);
      
      console.log(`Using tick ${tick} for initial price`);
      console.log(`Calculated initial sqrtPriceX96: ${sqrtPriceX96.toString()}`);
      
      return sqrtPriceX96.toString();
    } catch (error) {
      console.error('Error calculating initial price:', error);
      // Fallback to a safe default price (2^96 = 1:1 ratio)
      const fallbackPrice = JSBI.exponentiate(JSBI.BigInt(2), JSBI.BigInt(96));
      console.log(`Using fallback price: ${fallbackPrice.toString()}`);
      return fallbackPrice.toString();
    }
  }

  /**
   * Get detailed pool information
   */
  async getPoolInfo(poolParams: PoolParams): Promise<PoolInfo> {
    try {
      const token0 = this.createToken(poolParams.tokenA);
      const token1 = this.createToken(poolParams.tokenB);
      const fee = poolParams.fee as FeeAmount;

      // Get pool address
      const poolAddress = await this.getPoolAddress(
        poolParams.tokenA.address,
        poolParams.tokenB.address,
        fee
      );

      // Get pool state
      const poolState = await this.getPoolState(poolAddress);

      return {
        address: poolAddress,
        token0: poolParams.tokenA,
        token1: poolParams.tokenB,
        fee: poolState.fee,
        liquidity: poolState.liquidity,
        sqrtPriceX96: poolState.sqrtPriceX96,
        tick: poolState.tick,
        tickSpacing: poolState.tickSpacing,
      };
    } catch (error) {
      console.error('Error getting pool info:', error);
      throw new Error(`Failed to get pool info: ${(error as Error).message}`);
    }
  }

  /**
   * Check if a pool exists
   */
  async poolExists(tokenA: string, tokenB: string, fee: FeeAmount): Promise<boolean> {
    try {
      const poolAddress = await this.factoryContract.getPool(tokenA, tokenB, fee);
      return poolAddress !== ethers.constants.AddressZero;
    } catch (error) {
      console.error('Error checking pool existence:', error);
      return false;
    }
  }

  /**
   * Get all possible pool addresses for token pair
   */
  async getAllPoolsForPair(tokenA: string, tokenB: string): Promise<{
    low: string;
    medium: string;
    high: string;
  }> {
    try {
      if (!isValidAddress(tokenA) || !isValidAddress(tokenB)) {
        throw new Error('Invalid token addresses');
      }

      const [lowPool, mediumPool, highPool] = await Promise.all([
        this.factoryContract.getPool(tokenA, tokenB, FeeAmount.LOW),
        this.factoryContract.getPool(tokenA, tokenB, FeeAmount.MEDIUM),
        this.factoryContract.getPool(tokenA, tokenB, FeeAmount.HIGH),
      ]);

      return {
        low: lowPool,
        medium: mediumPool,
        high: highPool,
      };
    } catch (error) {
      console.error('Error getting pools for pair:', error);
      throw new Error(`Failed to get pools for pair: ${(error as Error).message}`);
    }
  }

  /**
   * Get current price of the pool
   */
  async getPoolPrice(poolAddress: string): Promise<{
    price: number;
    sqrtPriceX96: string;
    tick: number;
  }> {
    try {
      if (!isValidAddress(poolAddress)) {
        throw new Error('Invalid pool address');
      }

      const poolContract = new ethers.Contract(poolAddress, POOL_ABI, this.provider);
      const slot0 = await poolContract.slot0();

      // Calculate price from sqrtPriceX96
      const sqrtPriceX96 = slot0.sqrtPriceX96;
      const price = Math.pow(Number(sqrtPriceX96.toString()) / Math.pow(2, 96), 2);

      return {
        price,
        sqrtPriceX96: sqrtPriceX96.toString(),
        tick: slot0.tick,
      };
    } catch (error) {
      console.error('Error getting pool price:', error);
      throw new Error(`Failed to get pool price: ${(error as Error).message}`);
    }
  }

  /**
   * Validate pool parameters
   */
  validatePoolParams(poolParams: PoolParams): void {
    if (!isValidAddress(poolParams.tokenA.address)) {
      throw new Error('Invalid tokenA address');
    }
    if (!isValidAddress(poolParams.tokenB.address)) {
      throw new Error('Invalid tokenB address');
    }
    if (poolParams.tokenA.address.toLowerCase() === poolParams.tokenB.address.toLowerCase()) {
      throw new Error('TokenA and tokenB cannot be the same');
    }
    if (![FeeAmount.LOW, FeeAmount.MEDIUM, FeeAmount.HIGH].includes(poolParams.fee as FeeAmount)) {
      throw new Error('Invalid fee amount. Must be 500, 3000, or 10000');
    }
    if (poolParams.tokenA.decimals < 0 || poolParams.tokenA.decimals > 18) {
      throw new Error('Invalid tokenA decimals');
    }
    if (poolParams.tokenB.decimals < 0 || poolParams.tokenB.decimals > 18) {
      throw new Error('Invalid tokenB decimals');
    }
  }

  /**
   * Get tick spacing for fee tier
   */
  private getTickSpacing(fee: FeeAmount): number {
    return TICK_SPACINGS[fee];
  }
}
