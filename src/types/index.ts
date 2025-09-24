import { BigintIsh } from '@uniswap/sdk-core';

export interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
}

export interface PoolParams {
  tokenA: TokenInfo;
  tokenB: TokenInfo;
  fee: number; // Fee tier (500, 3000, 10000)
}

export interface PositionParams {
  pool: PoolParams;
  amount0Desired: BigintIsh;
  amount1Desired: BigintIsh;
  amount0Min?: BigintIsh;
  amount1Min?: BigintIsh;
  recipient: string;
  deadline?: number;
  slippageTolerance?: number; // In basis points (e.g., 50 = 0.5%)
  tickLower?: number;
  tickUpper?: number;
}

export interface MintPositionRequest {
  position: PositionParams;
  privateKey?: string; // Optional, uses config if not provided
}

export interface TransactionResponse {
  hash: string;
  status: 'pending' | 'confirmed' | 'failed';
  gasUsed?: string;
  effectiveGasPrice?: string;
  tokenId?: string; // NFT token ID for the position
  error?: string; // Error message for failed transactions
}

export interface PoolInfo {
  address: string;
  token0: TokenInfo;
  token1: TokenInfo;
  fee: number;
  liquidity: string;
  sqrtPriceX96: string;
  tick: number;
  tickSpacing: number;
}

export interface PositionInfo {
  tokenId: string;
  owner: string;
  pool: PoolInfo;
  tickLower: number;
  tickUpper: number;
  liquidity: string;
  feeGrowthInside0LastX128: string;
  feeGrowthInside1LastX128: string;
  tokensOwed0: string;
  tokensOwed1: string;
}

export interface ApprovalRequest {
  tokenAddress: string;
  amount: BigintIsh;
  spender?: string; // Defaults to position manager
  privateKey?: string;
}

export interface ErrorResponse {
  error: string;
  message: string;
  code?: string;
}

// Fee tier constants
export const FEE_TIERS = {
  LOW: 500,      // 0.05%
  MEDIUM: 3000,  // 0.3%
  HIGH: 10000,   // 1%
} as const;

export type FeeTier = typeof FEE_TIERS[keyof typeof FEE_TIERS];
