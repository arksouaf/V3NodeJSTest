import { nearestUsableTick, TickMath, TICK_SPACINGS } from '@uniswap/v3-sdk';
import { BigintIsh } from '@uniswap/sdk-core';
import JSBI from 'jsbi';

/**
 * Get the nearest usable tick for a given tick and fee tier
 */
export function getNearestUsableTick(tick: number, feeAmount: number): number {
  const tickSpacing = TICK_SPACINGS[feeAmount as keyof typeof TICK_SPACINGS];
  if (!tickSpacing) {
    throw new Error(`Invalid fee amount: ${feeAmount}`);
  }
  return nearestUsableTick(tick, tickSpacing);
}

/**
 * Calculate tick range around current tick for liquidity provision
 */
export function calculateTickRange(
  currentTick: number, 
  feeAmount: number, 
  rangeMultiplier: number = 2
): { tickLower: number; tickUpper: number } {
  const tickSpacing = TICK_SPACINGS[feeAmount as keyof typeof TICK_SPACINGS];
  if (!tickSpacing) {
    throw new Error(`Invalid fee amount: ${feeAmount}`);
  }

  const nearestTick = getNearestUsableTick(currentTick, feeAmount);
  const tickLower = nearestTick - (tickSpacing * rangeMultiplier);
  const tickUpper = nearestTick + (tickSpacing * rangeMultiplier);

  return {
    tickLower: getNearestUsableTick(tickLower, feeAmount),
    tickUpper: getNearestUsableTick(tickUpper, feeAmount),
  };
}

/**
 * Convert price to sqrt price X96 format
 */
export function priceToSqrtPriceX96(price: number): JSBI {
  const sqrtPrice = Math.sqrt(price);
  const Q96 = JSBI.exponentiate(JSBI.BigInt(2), JSBI.BigInt(96));
  return JSBI.BigInt(Math.floor(sqrtPrice * Number(Q96.toString())));
}

/**
 * Convert sqrt price X96 to human readable price
 */
export function sqrtPriceX96ToPrice(sqrtPriceX96: BigintIsh): number {
  const Q96 = JSBI.exponentiate(JSBI.BigInt(2), JSBI.BigInt(96));
  const price = JSBI.divide(JSBI.BigInt(sqrtPriceX96.toString()), Q96);
  return Math.pow(Number(price.toString()), 2);
}

/**
 * Get price from tick
 */
export function tickToPrice(tick: number): number {
  const sqrtPriceX96 = TickMath.getSqrtRatioAtTick(tick);
  return sqrtPriceX96ToPrice(sqrtPriceX96);
}

/**
 * Get tick from price - simplified version
 */
export function priceToTickApproximate(price: number): number {
  // Use the mathematical formula: tick = log(price) / log(1.0001)
  return Math.floor(Math.log(price) / Math.log(1.0001));
}

/**
 * Parse BigintIsh to JSBI
 */
export function parseBigintIsh(value: BigintIsh): JSBI {
  if (typeof value === 'string') {
    return JSBI.BigInt(value);
  } else if (typeof value === 'number') {
    return JSBI.BigInt(value);
  } else {
    return JSBI.BigInt(value.toString());
  }
}

/**
 * Format token amount for display
 */
export function formatTokenAmount(amount: BigintIsh, decimals: number): string {
  const divisor = JSBI.exponentiate(JSBI.BigInt(10), JSBI.BigInt(decimals));
  const quotient = JSBI.divide(parseBigintIsh(amount), divisor);
  const remainder = JSBI.remainder(parseBigintIsh(amount), divisor);
  
  const quotientStr = quotient.toString();
  const remainderStr = remainder.toString().padStart(decimals, '0');
  
  // Remove trailing zeros from decimal part
  const trimmedRemainder = remainderStr.replace(/0+$/, '');
  
  if (trimmedRemainder === '') {
    return quotientStr;
  }
  
  return `${quotientStr}.${trimmedRemainder}`;
}

/**
 * Parse token amount from string to BigintIsh
 */
export function parseTokenAmount(amount: string, decimals: number): JSBI {
  const [whole, decimal = ''] = amount.split('.');
  const paddedDecimal = decimal.padEnd(decimals, '0').slice(0, decimals);
  const combined = whole + paddedDecimal;
  return JSBI.BigInt(combined);
}

/**
 * Calculate percentage difference
 */
export function calculatePercentageDifference(value1: number, value2: number): number {
  return Math.abs((value1 - value2) / ((value1 + value2) / 2)) * 100;
}

/**
 * Validate Ethereum address
 */
export function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Validate private key
 */
export function isValidPrivateKey(privateKey: string): boolean {
  return /^0x[a-fA-F0-9]{64}$/.test(privateKey) || /^[a-fA-F0-9]{64}$/.test(privateKey);
}

/**
 * Sleep function for async operations
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry function with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (i === maxRetries) {
        throw lastError;
      }
      
      const delay = baseDelay * Math.pow(2, i);
      await sleep(delay);
    }
  }

  throw lastError!;
}

/**
 * Safe division that handles zero denominators
 */
export function safeDivide(numerator: JSBI, denominator: JSBI): JSBI {
  if (JSBI.equal(denominator, JSBI.BigInt(0))) {
    return JSBI.BigInt(0);
  }
  return JSBI.divide(numerator, denominator);
}

/**
 * Calculate deadline timestamp
 */
export function calculateDeadline(minutes: number = 20): number {
  return Math.floor(Date.now() / 1000) + (60 * minutes);
}
