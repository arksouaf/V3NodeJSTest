import { config } from 'dotenv';

// Load environment variables
config();

export interface ChainConfig {
  chainId: number;
  rpcUrl: string;
  factoryAddress: string;
  positionManagerAddress: string;
  swapRouterAddress: string;
  wethAddress: string;
  maxFeePerGas: string;
  maxPriorityFeePerGas: string;
  gasLimit: string;
}

export interface AppConfig {
  port: number;
  nodeEnv: string;
  privateKey: string;
  chain: ChainConfig;
  defaultSlippageTolerance: number;
  defaultDeadlineMinutes: number;
}

function getEnvVar(name: string, defaultValue?: string): string {
  const value = process.env[name];
  if (!value && !defaultValue) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return value || defaultValue!;
}

function getEnvVarAsNumber(name: string, defaultValue?: number): number {
  const value = process.env[name];
  if (!value && defaultValue === undefined) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return value ? parseInt(value, 10) : defaultValue!;
}

export const appConfig: AppConfig = {
  port: getEnvVarAsNumber('PORT', 3000),
  nodeEnv: getEnvVar('NODE_ENV', 'development'),
  privateKey: getEnvVar('PRIVATE_KEY'),
  chain: {
    chainId: getEnvVarAsNumber('CHAIN_ID', 1337),
    rpcUrl: getEnvVar('RPC_URL', 'http://localhost:8545'),
    factoryAddress: getEnvVar('FACTORY_ADDRESS', '0x1F98431c8aD98523631AE4a59f267346ea31F984'),
    positionManagerAddress: getEnvVar('POSITION_MANAGER_ADDRESS', '0xC36442b4a4522E871399CD717aBDD847Ab11FE88'),
    swapRouterAddress: getEnvVar('SWAP_ROUTER_ADDRESS', '0xE592427A0AEce92De3Edee1F18E0157C05861564'),
    wethAddress: getEnvVar('WETH_ADDRESS', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'),
    maxFeePerGas: getEnvVar('MAX_FEE_PER_GAS', '100000000000'), // 100 gwei
    maxPriorityFeePerGas: getEnvVar('MAX_PRIORITY_FEE_PER_GAS', '2000000000'), // 2 gwei
    gasLimit: getEnvVar('GAS_LIMIT', '1000000'), // 1M gas
  },
  defaultSlippageTolerance: getEnvVarAsNumber('DEFAULT_SLIPPAGE_TOLERANCE', 50), // 0.5%
  defaultDeadlineMinutes: getEnvVarAsNumber('DEFAULT_DEADLINE_MINUTES', 20),
};

// Validate critical configuration
if (appConfig.privateKey === 'your_private_key_here') {
  throw new Error('Please set a valid PRIVATE_KEY in your environment variables');
}

// Custom EVM Chain configurations
export const supportedChains: Record<number, Partial<ChainConfig>> = {
  // Ethereum Mainnet
  1: {
    factoryAddress: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    positionManagerAddress: '0xC36442b4a4522E871399CD717aBDD847Ab11FE88',
    swapRouterAddress: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    wethAddress: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  },
  // Polygon
  137: {
    factoryAddress: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    positionManagerAddress: '0xC36442b4a4522E871399CD717aBDD847Ab11FE88',
    swapRouterAddress: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    wethAddress: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270', // WMATIC
  },
  // Arbitrum One
  42161: {
    factoryAddress: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    positionManagerAddress: '0xC36442b4a4522E871399CD717aBDD847Ab11FE88',
    swapRouterAddress: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    wethAddress: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
  },
  // Base
  8453: {
    factoryAddress: '0x33128a8fC17869897dcE68Ed026d694621f6FDfD',
    positionManagerAddress: '0x03a520b32C04BF3bEEf7BF5754c507dFBaacD64B',
    swapRouterAddress: '0x2626664c2603336E57B271c5C0b26F421741e481',
    wethAddress: '0x4200000000000000000000000000000000000006',
  },
  // Custom/Local chains - use environment variables
  1337: {
    // These will use the values from environment variables
  },
};

export function getChainConfig(chainId: number): ChainConfig {
  const chainOverrides = supportedChains[chainId] || {};
  return {
    ...appConfig.chain,
    ...chainOverrides,
    chainId,
  };
}
