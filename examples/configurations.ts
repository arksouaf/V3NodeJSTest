/**
 * Example: Configuration for different chains
 * 
 * This file shows how to configure the backend for different EVM chains
 */

export const ChainConfigurations = {
  // Ethereum Mainnet
  ethereum: {
    chainId: 1,
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
    factoryAddress: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    positionManagerAddress: '0xC36442b4a4522E871399CD717aBDD847Ab11FE88',
    swapRouterAddress: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    wethAddress: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  },
  
  // Polygon
  polygon: {
    chainId: 137,
    rpcUrl: 'https://polygon-rpc.com',
    factoryAddress: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    positionManagerAddress: '0xC36442b4a4522E871399CD717aBDD847Ab11FE88',
    swapRouterAddress: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    wethAddress: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270', // WMATIC
  },
  
  // Arbitrum One
  arbitrum: {
    chainId: 42161,
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    factoryAddress: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    positionManagerAddress: '0xC36442b4a4522E871399CD717aBDD847Ab11FE88',
    swapRouterAddress: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    wethAddress: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
  },
  
  // Base
  base: {
    chainId: 8453,
    rpcUrl: 'https://mainnet.base.org',
    factoryAddress: '0x33128a8fC17869897dcE68Ed026d694621f6FDfD',
    positionManagerAddress: '0x03a520b32C04BF3bEEf7BF5754c507dFBaacD64B',
    swapRouterAddress: '0x2626664c2603336E57B271c5C0b26F421741e481',
    wethAddress: '0x4200000000000000000000000000000000000006',
  },
  
  // Local Development / Custom Chain
  local: {
    chainId: 1337,
    rpcUrl: 'http://localhost:8545',
    factoryAddress: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    positionManagerAddress: '0xC36442b4a4522E871399CD717aBDD847Ab11FE88',
    swapRouterAddress: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
    wethAddress: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  },
  
  // BSC (example - would need actual Uniswap V3 deployment)
  bsc: {
    chainId: 56,
    rpcUrl: 'https://bsc-dataseed.binance.org',
    factoryAddress: '0x...', // Would need to deploy or find existing deployment
    positionManagerAddress: '0x...',
    swapRouterAddress: '0x...',
    wethAddress: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', // WBNB
  },
};

// Example token configurations for different chains
export const TokenConfigurations = {
  ethereum: {
    USDC: {
      address: '0xA0b86a33E6C3925C6A2E9A0C0e6AaE4F03C3726C',
      name: 'USD Coin',
      symbol: 'USDC',
      decimals: 6,
    },
    WETH: {
      address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
      name: 'Wrapped Ether',
      symbol: 'WETH',
      decimals: 18,
    },
    DAI: {
      address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
      name: 'Dai Stablecoin',
      symbol: 'DAI',
      decimals: 18,
    },
  },
  
  polygon: {
    USDC: {
      address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
      name: 'USD Coin',
      symbol: 'USDC',
      decimals: 6,
    },
    WMATIC: {
      address: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270',
      name: 'Wrapped Matic',
      symbol: 'WMATIC',
      decimals: 18,
    },
    WETH: {
      address: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619',
      name: 'Wrapped Ether',
      symbol: 'WETH',
      decimals: 18,
    },
  },
  
  // Add more chains as needed
};

// Example environment configurations
export const EnvironmentConfigs = {
  development: {
    logLevel: 'debug',
    enableDetailedErrors: true,
    corsOrigins: ['http://localhost:3000', 'http://localhost:3001'],
    rateLimiting: {
      enabled: false,
    },
  },
  
  production: {
    logLevel: 'info',
    enableDetailedErrors: false,
    corsOrigins: ['https://yourdomain.com'],
    rateLimiting: {
      enabled: true,
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // limit each IP to 100 requests per windowMs
    },
  },
};

// Fee tier configurations with descriptions
export const FeeConfigurations = {
  500: {
    percentage: '0.05%',
    description: 'Best for very stable pairs (e.g., stablecoin pairs)',
    tickSpacing: 10,
  },
  3000: {
    percentage: '0.30%',
    description: 'Best for most pairs',
    tickSpacing: 60,
  },
  10000: {
    percentage: '1.00%',
    description: 'Best for exotic pairs',
    tickSpacing: 200,
  },
};

// Gas configurations for different networks
export const GasConfigurations = {
  ethereum: {
    maxFeePerGas: '100000000000', // 100 gwei
    maxPriorityFeePerGas: '2000000000', // 2 gwei
    gasLimit: '1000000',
  },
  polygon: {
    maxFeePerGas: '50000000000', // 50 gwei
    maxPriorityFeePerGas: '30000000000', // 30 gwei
    gasLimit: '1000000',
  },
  arbitrum: {
    maxFeePerGas: '1000000000', // 1 gwei
    maxPriorityFeePerGas: '100000000', // 0.1 gwei
    gasLimit: '2000000',
  },
  base: {
    maxFeePerGas: '1000000000', // 1 gwei
    maxPriorityFeePerGas: '100000000', // 0.1 gwei
    gasLimit: '1000000',
  },
};

// Example usage function
export function getConfigForChain(chainId: number) {
  const chainConfigs = Object.values(ChainConfigurations);
  return chainConfigs.find(config => config.chainId === chainId);
}

export function getTokensForChain(chainId: number) {
  switch (chainId) {
    case 1:
      return TokenConfigurations.ethereum;
    case 137:
      return TokenConfigurations.polygon;
    default:
      return {};
  }
}

// Example of how to create a complete configuration object
export function createCompleteConfig(chainId: number, environment: 'development' | 'production') {
  const chainConfig = getConfigForChain(chainId);
  const envConfig = EnvironmentConfigs[environment];
  const gasConfig = Object.values(GasConfigurations)[0]; // Default gas config
  
  if (!chainConfig) {
    throw new Error(`Unsupported chain ID: ${chainId}`);
  }
  
  return {
    ...chainConfig,
    ...envConfig,
    gas: gasConfig,
    tokens: getTokensForChain(chainId),
    fees: FeeConfigurations,
  };
}
