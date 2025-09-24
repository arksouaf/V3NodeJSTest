import swaggerJSDoc from 'swagger-jsdoc';
import { getChainConfig } from './index';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Uniswap V3 Liquidity Backend API',
      version: '1.0.0',
      description: 'Backend service for minting liquidity positions on Uniswap V3 compatible pools on custom EVM chains',
      contact: {
        name: 'API Support',
        email: 'support@example.com',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3000}`,
        description: 'Development server',
      },
      {
        url: 'https://your-production-url.com',
        description: 'Production server',
      },
    ],
    components: {
      schemas: {
        TokenInfo: {
          type: 'object',
          properties: {
            address: {
              type: 'string',
              description: 'Token contract address',
              example: '0xA0b86a33E6441E1C952F8b7A2eCFB3bB5e5b9f08',
            },
            name: {
              type: 'string',
              description: 'Token name',
              example: 'USD Coin',
            },
            symbol: {
              type: 'string',
              description: 'Token symbol',
              example: 'USDC',
            },
            decimals: {
              type: 'number',
              description: 'Token decimals',
              example: 6,
            },
          },
        },
        PoolParams: {
          type: 'object',
          required: ['tokenA', 'tokenB', 'fee'],
          properties: {
            tokenA: {
              $ref: '#/components/schemas/TokenInfo',
            },
            tokenB: {
              $ref: '#/components/schemas/TokenInfo',
            },
            fee: {
              type: 'number',
              description: 'Pool fee tier',
              enum: [500, 3000, 10000],
              example: 3000,
            },
          },
        },
        PoolInfo: {
          type: 'object',
          properties: {
            address: {
              type: 'string',
              description: 'Pool contract address',
              example: '0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640',
            },
            token0: {
              $ref: '#/components/schemas/TokenInfo',
            },
            token1: {
              $ref: '#/components/schemas/TokenInfo',
            },
            fee: {
              type: 'number',
              example: 3000,
            },
            liquidity: {
              type: 'string',
              description: 'Current liquidity',
              example: '1234567890123456789',
            },
            sqrtPriceX96: {
              type: 'string',
              description: 'Current sqrt price',
              example: '1234567890123456789',
            },
            tick: {
              type: 'number',
              description: 'Current tick',
              example: -276324,
            },
          },
        },
        Position: {
          type: 'object',
          required: ['pool', 'tickLower', 'tickUpper', 'amount0Desired', 'amount1Desired', 'recipient'],
          properties: {
            pool: {
              $ref: '#/components/schemas/PoolParams',
            },
            tickLower: {
              type: 'number',
              description: 'Lower tick boundary',
              example: -276400,
            },
            tickUpper: {
              type: 'number',
              description: 'Upper tick boundary',
              example: -276200,
            },
            amount0Desired: {
              type: 'string',
              description: 'Desired amount of token0',
              example: '1000000',
            },
            amount1Desired: {
              type: 'string',
              description: 'Desired amount of token1',
              example: '1000000000000000000',
            },
            amount0Min: {
              type: 'string',
              description: 'Minimum amount of token0',
              example: '950000',
            },
            amount1Min: {
              type: 'string',
              description: 'Minimum amount of token1',
              example: '950000000000000000',
            },
            recipient: {
              type: 'string',
              description: 'Recipient address',
              example: '0x742d35Cc6506C4F1c8BBF6bF7B4F3e5B8e6b1b8f',
            },
            deadline: {
              type: 'number',
              description: 'Transaction deadline (Unix timestamp)',
              example: 1640995200,
            },
          },
        },
        MintRequest: {
          type: 'object',
          required: ['position'],
          properties: {
            position: {
              $ref: '#/components/schemas/Position',
            },
            privateKey: {
              type: 'string',
              description: 'Private key for signing (optional if set in env)',
              example: '0x1234567890abcdef...',
            },
            slippageTolerance: {
              type: 'number',
              description: 'Slippage tolerance in basis points',
              example: 50,
            },
          },
        },
        MintResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: true,
            },
            transactionHash: {
              type: 'string',
              example: '0xabc123...',
            },
            tokenId: {
              type: 'string',
              description: 'NFT token ID of the minted position',
              example: '123456',
            },
            gasUsed: {
              type: 'string',
              example: '250000',
            },
            position: {
              type: 'object',
              properties: {
                liquidity: {
                  type: 'string',
                  example: '1234567890',
                },
                amount0: {
                  type: 'string',
                  example: '1000000',
                },
                amount1: {
                  type: 'string',
                  example: '1000000000000000000',
                },
              },
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              description: 'Error type',
              example: 'Bad Request',
            },
            message: {
              type: 'string',
              description: 'Error message',
              example: 'Position parameters are required',
            },
          },
        },
        HealthCheck: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              example: 'ok',
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
              example: '2023-12-01T10:00:00.000Z',
            },
            uptime: {
              type: 'number',
              description: 'Server uptime in seconds',
              example: 3600,
            },
            memory: {
              type: 'object',
              properties: {
                rss: { type: 'number' },
                heapTotal: { type: 'number' },
                heapUsed: { type: 'number' },
                external: { type: 'number' },
              },
            },
            version: {
              type: 'string',
              example: '1.0.0',
            },
            chainId: {
              type: 'number',
              example: 1,
            },
            contracts: {
              type: 'object',
              properties: {
                factory: { type: 'string' },
                positionManager: { type: 'string' },
                swapRouter: { type: 'string' },
              },
            },
          },
        },
      },
    },
    tags: [
      {
        name: 'Health',
        description: 'Health check endpoints',
      },
      {
        name: 'Pool',
        description: 'Pool information and validation',
      },
      {
        name: 'Token',
        description: 'Token information and balances',
      },
      {
        name: 'Approval',
        description: 'Token approval management',
      },
      {
        name: 'Position',
        description: 'Liquidity position management',
      },
      {
        name: 'Transaction',
        description: 'Transaction monitoring',
      },
    ],
  },
  apis: [
    './src/routes/*.ts', // Path to the API routes
    './src/routes/liquidity.ts', // Specific route file
  ],
};

export const swaggerSpec = swaggerJSDoc(options);
