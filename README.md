# Uniswap V3 Liquidity Backend

A Node.js/TypeScript backend service for minting Uniswap V3 liquidity positions on custom EVM chains. This service provides REST API endpoints to interact with Uniswap V3 pools, manage token approvals, and mint liquidity positions.

## Features

- � **Pool Management**: Check pool existence, get pool information, and create new pools
- � **Token Approvals**: Handle ERC20 token approvals for the NonfungiblePositionManager
- � **Position Minting**: Mint new liquidity positions with customizable parameters
- 📊 **Transaction Analysis**: Analyze mint transactions and decode revert reasons
## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Access to a custom EVM chain RPC endpoint
- Private key of wallet with tokens to provide liquidity

## Installation

1. **Clone or extract the project**:
   ```bash
   cd V3NodeJSTest
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Build the project**:
   ```bash
   npm run build
   ```

## Configuration

The application uses environment-based configuration. Update the configuration in `src/config/index.ts`:

```typescript
export const appConfig = {
  port: 3000,
  environment: 'development',
  
  // Blockchain Configuration
  chain: {
    chainId: 159, // Your custom EVM chain ID
    rpcUrl: 'https://your-rpc-endpoint.com',
    
    // Uniswap V3 Contract Addresses
    factoryAddress: '0xYourFactoryAddress',
    positionManagerAddress: '0xYourPositionManagerAddress',
    swapRouterAddress: '0xYourSwapRouterAddress',
    
    // Gas Settings
    gasLimit: '1000000',
    maxFeePerGas: '2000000000',
    maxPriorityFeePerGas: '1000000000',
  },
  
  // Wallet Configuration
  wallet: {
    privateKey: 'your-private-key-here'
  }
};
```

## Running the Application

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The server will start on `http://localhost:3000` with the following endpoints available:
- **API Base**: `http://localhost:3000/api/v1`
- **Swagger Docs**: `http://localhost:3000/api-docs`

## API Documentation

### Swagger UI

Access the interactive API documentation at:
```
http://localhost:3000/api-docs
```

The Swagger UI provides:
- Complete API endpoint documentation
- Interactive testing interface
- Request/response examples
- Parameter descriptions

### Available Endpoints

#### Pool Management
- `POST /api/v1/pool/exists` - Check if a pool exists
- `POST /api/v1/pool/info` - Get pool information
- `POST /api/v1/pool/create` - Create a new pool

#### Token Management
- `POST /api/v1/token/approve` - Approve tokens for position manager
- `POST /api/v1/token/allowance` - Check token allowances

#### Position Management
- `POST /api/v1/position/mint` - Mint a new liquidity position

#### Transaction Analysis
- `GET /api/v1/transaction/:txHash/status` - Get transaction status
- `GET /api/v1/transaction/:txHash/analyze` - Analyze transaction with decoded logs

## Testing with Swagger

1. **Start the server**:
   ```bash
   npm start
   ```

2. **Open Swagger UI**:
   Navigate to `http://localhost:3000/api-docs`

3. **Test Pool Existence**:
   - Expand `POST /api/v1/pool/exists`
   - Click "Try it out"
   - Enter request body:
   ```json
   {
     "token0": "0xTokenAddress1",
     "token1": "0xTokenAddress2",
     "fee": 3000
   }
   ```
   - Click "Execute"

4. **Test Position Minting**:
   - Expand `POST /api/v1/position/mint`
   - Click "Try it out"
   - Enter request body:
   ```json
   {
     "position": {
       "token0": "0xTokenAddress1",
       "token1": "0xTokenAddress2",
       "fee": 3000,
       "tickLower": -276420,
       "tickUpper": -276180,
       "amount0": "1000000000000000000",
       "amount1": "1000000000000000000",
       "recipient": "0xYourWalletAddress"
     }
   }
   ```
   - Click "Execute"

## Testing with Postman

### Import Collection

Create a new Postman collection with the following requests:

#### 1. Check Pool Existence
```
POST http://localhost:3000/api/v1/pool/exists
Content-Type: application/json

{
  "token0": "0x204ad0d17E3535F0cf34755281FCB59b60613e64",
  "token1": "0xE35c4ecc6b98C47891128384397045F191Dd3A32",
  "fee": 3000
}
```

#### 2. Get Pool Information
```
POST http://localhost:3000/api/v1/pool/info
Content-Type: application/json

{
  "token0": "0x204ad0d17E3535F0cf34755281FCB59b60613e64",
  "token1": "0xE35c4ecc6b98C47891128384397045F191Dd3A32",
  "fee": 3000
}
```

#### 3. Approve Tokens
```
POST http://localhost:3000/api/v1/token/approve
Content-Type: application/json

{
  "tokenAddress": "0x204ad0d17E3535F0cf34755281FCB59b60613e64",
  "amount": "1000000000000000000"
}
```

#### 4. Mint Position
```
POST http://localhost:3000/api/v1/position/mint
Content-Type: application/json

{
  "position": {
    "token0": "0x204ad0d17E3535F0cf34755281FCB59b60613e64",
    "token1": "0xE35c4ecc6b98C47891128384397045F191Dd3A32",
    "fee": 3000,
    "tickLower": -276420,
    "tickUpper": -276180,
    "amount0": "1000000000000000000",
    "amount1": "1000000000000000000",
    "recipient": "0xfC130FE9E4Eae4E9367fb3192cb8985eb4830cFC"
  }
}
```

#### 5. Check Transaction Status
```
GET http://localhost:3000/api/v1/transaction/0xYourTransactionHash/status
```

#### 6. Analyze Transaction
```
GET http://localhost:3000/api/v1/transaction/0xYourTransactionHash/analyze
```

## Example Workflows

### Complete Liquidity Provision Workflow

1. **Check if pool exists**:
   ```bash
   curl -X POST http://localhost:3000/api/v1/pool/exists \
   -H "Content-Type: application/json" \
   -d '{"token0":"0xToken1","token1":"0xToken2","fee":3000}'
   ```

2. **Create pool if it doesn't exist**:
   ```bash
   curl -X POST http://localhost:3000/api/v1/pool/create \
   -H "Content-Type: application/json" \
   -d '{"token0":"0xToken1","token1":"0xToken2","fee":3000,"initialPrice":"1.0"}'
   ```

3. **Approve tokens**:
   ```bash
   curl -X POST http://localhost:3000/api/v1/token/approve \
   -H "Content-Type: application/json" \
   -d '{"tokenAddress":"0xToken1","amount":"1000000000000000000"}'
   ```

4. **Mint position**:
   ```bash
   curl -X POST http://localhost:3000/api/v1/position/mint \
   -H "Content-Type: application/json" \
   -d '{"position":{"token0":"0xToken1","token1":"0xToken2","fee":3000,"tickLower":-276420,"tickUpper":-276180,"amount0":"1000000000000000000","amount1":"1000000000000000000","recipient":"0xYourAddress"}}'
   ```

5. **Check transaction status**:
   ```bash
   curl http://localhost:3000/api/v1/transaction/0xTransactionHash/status
   ```

## Error Handling

The API provides detailed error messages for common issues:

- **Insufficient Balance**: "Insufficient USDC balance. Need: 1000000000, Have: 500000000"
- **Insufficient Allowance**: "Insufficient WETH allowance. Need: 1000000000000000000, Have: 0"
- **Invalid Tick Range**: "Invalid tickLower -276420. Must be multiple of 60"
- **Pool Not Found**: "Pool does not exist for the given token pair and fee"
- **Transaction Failure**: Detailed revert reasons with decoded logs

## Troubleshooting

### Common Issues

1. **"Pool does not exist"**:
   - Create the pool first using `/api/v1/pool/create`
   - Ensure token addresses are correct and in proper order

2. **"Insufficient allowance"**:
   - Approve tokens using `/api/v1/token/approve`
   - Check current allowances with `/api/v1/token/allowance`

3. **"Transaction reverted"**:
   - Check token balances in your wallet
   - Ensure tick range is valid for the fee tier
   - Use `/api/v1/transaction/:hash/analyze` for detailed error analysis

4. **"Invalid tick range"**:
   - Fee 500: Tick spacing = 10
   - Fee 3000: Tick spacing = 60  
   - Fee 10000: Tick spacing = 200

### Debug Mode

Enable detailed logging by setting the environment to development in the config. This will show:
- Transaction parameters
- Gas estimates
- Balance checks
- Allowance validations
- Pre-transaction simulation results

## Development

### Project Structure
```
src/
├── config/           # Configuration management
├── routes/           # API route handlers
├── services/         # Business logic services
├── types/            # TypeScript type definitions
├── utils/            # Utility functions
└── index.ts          # Application entry point
```

### Available Scripts
- `npm run build` - Build TypeScript to JavaScript
- `npm run dev` - Run in development mode with auto-reload
- `npm start` - Run the built application
- `npm test` - Run tests (if configured)

## License

This project is licensed under the MIT License.

## Support

For issues and questions:
1. Check the error messages in the API responses
2. Use the transaction analysis endpoint for failed transactions
3. Review the Swagger documentation for parameter requirements
4. Check the console logs for detailed debugging information
