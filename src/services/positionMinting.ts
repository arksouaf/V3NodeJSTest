import { ethers } from 'ethers';
import { Position, NonfungiblePositionManager, FeeAmount } from '@uniswap/v3-sdk';
import { Percent, BigintIsh } from '@uniswap/sdk-core';
import JSBI from 'jsbi';
import { appConfig } from '../config';
import { 
  MintPositionRequest, 
  TransactionResponse, 
  PositionParams,
  PositionInfo,
} from '../types';
import { PoolService } from './poolService';
import { TokenApprovalService } from './tokenApproval';
import { 
  calculateTickRange, 
  getNearestUsableTick, 
  calculateDeadline, 
  isValidAddress, 
  isValidPrivateKey,
  retry,
  parseBigintIsh,
} from '../utils/helpers';

// NonfungiblePositionManager ABI
const POSITION_MANAGER_ABI = [
  'function mint((address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint256 amount0Desired, uint256 amount1Desired, uint256 amount0Min, uint256 amount1Min, address recipient, uint256 deadline)) external payable returns (uint256 tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)',
  'function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)',
  'function ownerOf(uint256 tokenId) external view returns (address)',
  'function tokenOfOwnerByIndex(address owner, uint256 index) external view returns (uint256)',
  'function balanceOf(address owner) external view returns (uint256)',
  // Events for decoding logs
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
  'event IncreaseLiquidity(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)',
  'event Collect(uint256 indexed tokenId, address recipient, uint256 amount0, uint256 amount1)',
];

export class PositionMintingService {
  private provider: ethers.providers.JsonRpcProvider;
  private poolService: PoolService;
  private tokenApprovalService: TokenApprovalService;

  constructor() {
    this.provider = new ethers.providers.JsonRpcProvider(appConfig.chain.rpcUrl);
    this.poolService = new PoolService();
    this.tokenApprovalService = new TokenApprovalService();
  }

  /**
   * Get the provider instance
   */
  getProvider(): ethers.providers.JsonRpcProvider {
    return this.provider;
  }

  /**
   * Validate position parameters
   */
  private validatePositionParams(params: PositionParams): void {
    // Validate pool parameters
    this.poolService.validatePoolParams(params.pool);

    // Validate amounts
    if (!params.amount0Desired || JSBI.equal(parseBigintIsh(params.amount0Desired), JSBI.BigInt(0))) {
      throw new Error('amount0Desired must be greater than 0');
    }
    if (!params.amount1Desired || JSBI.equal(parseBigintIsh(params.amount1Desired), JSBI.BigInt(0))) {
      throw new Error('amount1Desired must be greater than 0');
    }

    // Validate recipient
    if (!isValidAddress(params.recipient)) {
      throw new Error('Invalid recipient address');
    }

    // Validate slippage tolerance
    if (params.slippageTolerance !== undefined && (params.slippageTolerance < 0 || params.slippageTolerance > 10000)) {
      throw new Error('Slippage tolerance must be between 0 and 10000 (100%)');
    }
  }

  /**
   * Calculate position parameters from input amounts
   */
  private async calculatePositionFromAmounts(params: PositionParams): Promise<Position> {
    // Create pool instance
    const pool = await this.poolService.createPool(params.pool);

    // Calculate tick range if not provided
    let tickLower = params.tickLower;
    let tickUpper = params.tickUpper;

    if (tickLower === undefined || tickUpper === undefined) {
      const tickRange = calculateTickRange(pool.tickCurrent, params.pool.fee);
      tickLower = tickRange.tickLower;
      tickUpper = tickRange.tickUpper;
    } else {
      // Ensure ticks are usable
      tickLower = getNearestUsableTick(tickLower, params.pool.fee as FeeAmount);
      tickUpper = getNearestUsableTick(tickUpper, params.pool.fee as FeeAmount);
    }

    // Validate tick range
    if (tickLower >= tickUpper) {
      throw new Error('tickLower must be less than tickUpper');
    }

    // Create position from amounts
    const position = Position.fromAmounts({
      pool,
      tickLower,
      tickUpper,
      amount0: params.amount0Desired,
      amount1: params.amount1Desired,
      useFullPrecision: true,
    });

    return position;
  }

  /**
   * Check and approve tokens if necessary
   */
  private async ensureTokenApprovals(
    params: PositionParams,
    walletAddress: string,
    privateKey?: string
  ): Promise<void> {
    const amount0 = parseBigintIsh(params.amount0Desired);
    const amount1 = parseBigintIsh(params.amount1Desired);

    // Check if approvals are needed
    const [token0Approved, token1Approved] = await Promise.all([
      this.tokenApprovalService.isApprovedForPositionManager(
        params.pool.tokenA.address,
        walletAddress,
        amount0.toString()
      ),
      this.tokenApprovalService.isApprovedForPositionManager(
        params.pool.tokenB.address,
        walletAddress,
        amount1.toString()
      ),
    ]);

    // Approve tokens if needed
    const approvalPromises: Promise<TransactionResponse>[] = [];

    if (!token0Approved) {
      console.log(`Approving ${params.pool.tokenA.symbol} for spending...`);
      approvalPromises.push(
        this.tokenApprovalService.approveForPositionManager(
          params.pool.tokenA.address,
          amount0.toString(),
          privateKey
        )
      );
    }

    if (!token1Approved) {
      console.log(`Approving ${params.pool.tokenB.symbol} for spending...`);
      approvalPromises.push(
        this.tokenApprovalService.approveForPositionManager(
          params.pool.tokenB.address,
          amount1.toString(),
          privateKey
        )
      );
    }

    // Wait for approvals
    if (approvalPromises.length > 0) {
      const approvalResults = await Promise.all(approvalPromises);
      
      // Wait for confirmation of pending approvals
      for (const result of approvalResults) {
        if (result.status === 'pending' && result.hash) {
          console.log(`Waiting for approval confirmation: ${result.hash}`);
          await this.tokenApprovalService.waitForTransaction(result.hash);
        }
      }
    }
  }

  /**
   * Validate transaction before sending
   */
  private async validateMintTransaction(
    position: Position,
    mintOptions: any,
    walletAddress: string
  ): Promise<void> {
    console.log('Validating mint transaction...');

    // 1. Check token balances
    const amount0Needed = position.amount0.quotient.toString();
    const amount1Needed = position.amount1.quotient.toString();

    console.log(`Required amounts - Token0: ${amount0Needed}, Token1: ${amount1Needed}`);

    const [balance0, balance1] = await Promise.all([
      this.tokenApprovalService.getTokenBalance(position.pool.token0.address, walletAddress),
      this.tokenApprovalService.getTokenBalance(position.pool.token1.address, walletAddress),
    ]);

    console.log(`Wallet balances - Token0: ${balance0}, Token1: ${balance1}`);

    if (JSBI.lessThan(JSBI.BigInt(balance0), JSBI.BigInt(amount0Needed))) {
      throw new Error(`Insufficient ${position.pool.token0.symbol} balance. Need: ${amount0Needed}, Have: ${balance0}`);
    }

    if (JSBI.lessThan(JSBI.BigInt(balance1), JSBI.BigInt(amount1Needed))) {
      throw new Error(`Insufficient ${position.pool.token1.symbol} balance. Need: ${amount1Needed}, Have: ${balance1}`);
    }

    // 2. Check allowances
    const [allowance0, allowance1] = await Promise.all([
      this.tokenApprovalService.getAllowanceForPositionManager(position.pool.token0.address, walletAddress),
      this.tokenApprovalService.getAllowanceForPositionManager(position.pool.token1.address, walletAddress),
    ]);

    console.log(`Current allowances - Token0: ${allowance0}, Token1: ${allowance1}`);

    if (JSBI.lessThan(JSBI.BigInt(allowance0), JSBI.BigInt(amount0Needed))) {
      throw new Error(`Insufficient ${position.pool.token0.symbol} allowance. Need: ${amount0Needed}, Have: ${allowance0}`);
    }

    if (JSBI.lessThan(JSBI.BigInt(allowance1), JSBI.BigInt(amount1Needed))) {
      throw new Error(`Insufficient ${position.pool.token1.symbol} allowance. Need: ${amount1Needed}, Have: ${allowance1}`);
    }

    // 3. Validate tick range
    const tickSpacing = this.getTickSpacing(position.pool.fee);
    if (position.tickLower % tickSpacing !== 0) {
      throw new Error(`Invalid tickLower ${position.tickLower}. Must be multiple of ${tickSpacing}`);
    }
    if (position.tickUpper % tickSpacing !== 0) {
      throw new Error(`Invalid tickUpper ${position.tickUpper}. Must be multiple of ${tickSpacing}`);
    }

    // 4. Check position manager contract
    try {
      const positionManager = new ethers.Contract(
        appConfig.chain.positionManagerAddress,
        ['function factory() external view returns (address)'],
        this.provider
      );
      const factory = await positionManager.factory();
      console.log(`Position manager factory: ${factory}`);
      
      if (factory.toLowerCase() !== appConfig.chain.factoryAddress.toLowerCase()) {
        console.warn(`Factory mismatch! Expected: ${appConfig.chain.factoryAddress}, Got: ${factory}`);
      }
    } catch (error) {
      throw new Error(`Cannot connect to position manager at ${appConfig.chain.positionManagerAddress}: ${(error as Error).message}`);
    }

    console.log('Pre-transaction validation passed ✓');
  }

  /**
   * Get tick spacing for fee amount
   */
  private getTickSpacing(fee: number): number {
    switch (fee) {
      case 500: return 10;
      case 3000: return 60;
      case 10000: return 200;
      default: throw new Error(`Unknown fee tier: ${fee}`);
    }
  }

  /**
   * Mint a new liquidity position
   */
  async mintPosition(request: MintPositionRequest): Promise<TransactionResponse> {
    try {
      const privateKey = request.privateKey || appConfig.privateKey;
      if (!isValidPrivateKey(privateKey)) {
        throw new Error('Invalid private key');
      }

      // Validate position parameters
      this.validatePositionParams(request.position);

      // Create wallet
      const wallet = new ethers.Wallet(privateKey, this.provider);
      console.log(`Minting position for wallet: ${wallet.address}`);

      // Ensure token approvals
      await this.ensureTokenApprovals(request.position, wallet.address, privateKey);

      // Calculate position
      const position = await this.calculatePositionFromAmounts(request.position);

      console.log('Position details:', {
        token0: position.pool.token0.address,
        token1: position.pool.token1.address,
        fee: position.pool.fee,
        tickLower: position.tickLower,
        tickUpper: position.tickUpper,
        liquidity: position.liquidity.toString(),
        amount0: position.amount0.quotient.toString(),
        amount1: position.amount1.quotient.toString(),
      });

      // Create mint options
      const slippageTolerance = request.position.slippageTolerance || appConfig.defaultSlippageTolerance;
      const deadline = request.position.deadline || calculateDeadline(appConfig.defaultDeadlineMinutes);

      const mintOptions = {
        recipient: request.position.recipient,
        deadline,
        slippageTolerance: new Percent(slippageTolerance, 10000), // Convert basis points to Percent
      };

      // Validate transaction before sending
      await this.validateMintTransaction(position, mintOptions, wallet.address);

      // Generate call parameters
      const { calldata, value } = NonfungiblePositionManager.addCallParameters(
        position,
        mintOptions
      );

      // Create transaction
      const transaction = {
        to: appConfig.chain.positionManagerAddress,
        data: calldata,
        value: value,
        maxFeePerGas: appConfig.chain.maxFeePerGas,
        maxPriorityFeePerGas: appConfig.chain.maxPriorityFeePerGas,
        gasLimit: appConfig.chain.gasLimit,
      };

      // Test transaction with static call
      console.log('Testing transaction with static call...');
      try {
        await this.provider.call({
          to: transaction.to,
          data: transaction.data,
          value: transaction.value,
          from: wallet.address,
        });
        console.log('Static call succeeded ✓');
      } catch (error) {
        console.error('Static call failed:', error);
        throw new Error(`Transaction would fail: ${(error as Error).message}`);
      }

      // Estimate gas
      console.log('Estimating gas...');
      try {
        const gasEstimate = await this.provider.estimateGas({
          to: transaction.to,
          data: transaction.data,
          value: transaction.value,
          from: wallet.address,
        });
        console.log(`Gas estimate: ${gasEstimate.toString()}`);
        
        // Use estimated gas with buffer
        const gasWithBuffer = gasEstimate.mul(120).div(100); // 20% buffer
        const defaultGasLimit = ethers.BigNumber.from(appConfig.chain.gasLimit);
        transaction.gasLimit = gasWithBuffer.lt(defaultGasLimit) 
          ? gasWithBuffer.toString()
          : appConfig.chain.gasLimit;
          
        console.log(`Using gas limit: ${transaction.gasLimit.toString()}`);
      } catch (error) {
        console.error('Gas estimation failed:', error);
        console.log(`Using default gas limit: ${appConfig.chain.gasLimit}`);
      }

      // Send transaction
      console.log('Sending mint transaction...');
      console.log('Transaction parameters:', {
        to: transaction.to,
        value: transaction.value,
        gasLimit: transaction.gasLimit,
        recipient: mintOptions.recipient,
        deadline: mintOptions.deadline,
        slippageTolerance: mintOptions.slippageTolerance.toFixed(),
      });
      
      const txResponse = await retry(async () => {
        return await wallet.sendTransaction(transaction);
      });

      console.log(`Mint transaction sent: ${txResponse.hash}`);

      return {
        hash: txResponse.hash,
        status: 'pending',
      };
    } catch (error) {
      console.error('Error minting position:', error);
      throw new Error(`Failed to mint position: ${(error as Error).message}`);
    }
  }

  /**
   * Wait for mint transaction and extract position info
   */
  async waitForMintTransaction(txHash: string): Promise<TransactionResponse> {
    try {
      console.log(`Waiting for transaction confirmation: ${txHash}`);
      const receipt = await this.provider.waitForTransaction(txHash);
      
      if (!receipt) {
        throw new Error('Transaction receipt not found');
      }

      console.log(`Transaction confirmed with status: ${receipt.status}`);
      console.log(`Gas used: ${receipt.gasUsed.toString()}`);

      if (receipt.status !== 1) {
        // Try to get revert reason
        try {
          const tx = await this.provider.getTransaction(txHash);
          if (tx) {
            console.log('Transaction details:', {
              to: tx.to,
              value: tx.value?.toString(),
              gasLimit: tx.gasLimit?.toString(),
              gasPrice: tx.gasPrice?.toString(),
            });
            
            // Try to simulate the transaction to get revert reason
            try {
              const callData = {
                to: tx.to,
                data: tx.data,
                value: tx.value,
              };
              await this.provider.call(callData, tx.blockNumber || 'latest');
            } catch (callError) {
              console.error('Transaction revert reason:', callError);
            }
          }
        } catch (debugError) {
          console.error('Error debugging failed transaction:', debugError);
        }

        return {
          hash: txHash,
          status: 'failed',
          gasUsed: receipt.gasUsed.toString(),
          effectiveGasPrice: receipt.effectiveGasPrice?.toString(),
          error: 'Transaction reverted on-chain',
        };
      }

      // Extract tokenId from logs
      let tokenId = '';
      for (const log of receipt.logs) {
        try {
          // Look for Transfer event from NonfungiblePositionManager
          if (log.address.toLowerCase() === appConfig.chain.positionManagerAddress.toLowerCase()) {
            const iface = new ethers.utils.Interface([
              'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
              'event IncreaseLiquidity(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)',
            ]);
            
            const parsed = iface.parseLog(log);
            if (parsed.name === 'Transfer' && parsed.args.from === ethers.constants.AddressZero) {
              tokenId = parsed.args.tokenId.toString();
              break;
            }
          }
        } catch (e) {
          // Ignore parsing errors
        }
      }

      return {
        hash: txHash,
        status: 'confirmed',
        gasUsed: receipt.gasUsed.toString(),
        effectiveGasPrice: receipt.effectiveGasPrice?.toString(),
        tokenId,
      };
    } catch (error) {
      console.error('Error waiting for mint transaction:', error);
      throw new Error(`Failed to wait for mint transaction: ${(error as Error).message}`);
    }
  }

  /**
   * Analyze transaction logs and provide detailed information
   */
  async analyzeTransaction(txHash: string): Promise<any> {
    try {
      console.log(`Analyzing transaction: ${txHash}`);
      
      // Get transaction and receipt
      const [tx, receipt] = await Promise.all([
        this.provider.getTransaction(txHash),
        this.provider.getTransactionReceipt(txHash)
      ]);

      if (!tx) {
        throw new Error('Transaction not found');
      }

      if (!receipt) {
        throw new Error('Transaction receipt not found');
      }

      const analysis = {
        hash: txHash,
        status: receipt.status === 1 ? 'success' : 'failed',
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        gasLimit: tx.gasLimit.toString(),
        gasPrice: tx.gasPrice?.toString(),
        effectiveGasPrice: receipt.effectiveGasPrice?.toString(),
        from: tx.from,
        to: tx.to,
        value: tx.value.toString(),
        logs: [] as any[],
        decodedLogs: [] as any[],
        revertReason: null as string | null,
      };

      // If transaction failed, try to get revert reason
      if (receipt.status === 0) {
        try {
          // Simulate the transaction to get revert reason
          const callData = {
            to: tx.to,
            data: tx.data,
            value: tx.value,
            from: tx.from,
          };
          
          await this.provider.call(callData, receipt.blockNumber);
        } catch (error: any) {
          if (error.reason) {
            analysis.revertReason = error.reason;
          } else if (error.message) {
            analysis.revertReason = error.message;
          } else {
            analysis.revertReason = 'Unknown revert reason';
          }
          console.log('Revert reason:', analysis.revertReason);
        }
      }

      // Decode logs
      const positionManagerInterface = new ethers.utils.Interface(POSITION_MANAGER_ABI);
      const erc20Interface = new ethers.utils.Interface([
        'event Transfer(address indexed from, address indexed to, uint256 value)',
        'event Approval(address indexed owner, address indexed spender, uint256 value)',
      ]);

      for (let i = 0; i < receipt.logs.length; i++) {
        const log = receipt.logs[i];
        analysis.logs.push({
          index: i,
          address: log.address,
          topics: log.topics,
          data: log.data,
        });

        // Try to decode with different interfaces
        let decoded = null;
        let contractType = 'Unknown';
        
        try {
          // Try position manager events
          if (log.address.toLowerCase() === appConfig.chain.positionManagerAddress.toLowerCase()) {
            decoded = positionManagerInterface.parseLog(log);
            contractType = 'PositionManager';
          }
        } catch (e) {
          // Ignore
        }

        if (!decoded) {
          try {
            // Try ERC20 events
            decoded = erc20Interface.parseLog(log);
            contractType = 'ERC20';
          } catch (e) {
            // Ignore
          }
        }

        if (decoded) {
          analysis.decodedLogs.push({
            index: i,
            address: log.address,
            name: decoded.name,
            contractType: contractType,
            args: Object.keys(decoded.args).reduce((acc: any, key) => {
              if (isNaN(Number(key))) {
                acc[key] = decoded.args[key].toString();
              }
              return acc;
            }, {}),
          });
        }
      }

      return analysis;
    } catch (error) {
      console.error('Error analyzing transaction:', error);
      throw new Error(`Failed to analyze transaction: ${(error as Error).message}`);
    }
  }

  /**
   * Get position information by token ID
   */
  async getPositionInfo(tokenId: string): Promise<PositionInfo> {
    try {
      const positionManager = new ethers.Contract(
        appConfig.chain.positionManagerAddress,
        POSITION_MANAGER_ABI,
        this.provider
      );

      const [positionData, owner] = await Promise.all([
        positionManager.positions(tokenId),
        positionManager.ownerOf(tokenId),
      ]);

      // Get token information
      const [token0Info, token1Info] = await Promise.all([
        this.tokenApprovalService.getTokenInfo(positionData.token0),
        this.tokenApprovalService.getTokenInfo(positionData.token1),
      ]);

      // Get pool info
      const poolInfo = await this.poolService.getPoolInfo({
        tokenA: token0Info,
        tokenB: token1Info,
        fee: positionData.fee,
      });

      return {
        tokenId,
        owner,
        pool: poolInfo,
        tickLower: positionData.tickLower,
        tickUpper: positionData.tickUpper,
        liquidity: positionData.liquidity.toString(),
        feeGrowthInside0LastX128: positionData.feeGrowthInside0LastX128.toString(),
        feeGrowthInside1LastX128: positionData.feeGrowthInside1LastX128.toString(),
        tokensOwed0: positionData.tokensOwed0.toString(),
        tokensOwed1: positionData.tokensOwed1.toString(),
      };
    } catch (error) {
      console.error('Error getting position info:', error);
      throw new Error(`Failed to get position info: ${(error as Error).message}`);
    }
  }

  /**
   * Get all positions owned by an address
   */
  async getPositionsByOwner(ownerAddress: string): Promise<PositionInfo[]> {
    try {
      if (!isValidAddress(ownerAddress)) {
        throw new Error('Invalid owner address');
      }

      const positionManager = new ethers.Contract(
        appConfig.chain.positionManagerAddress,
        POSITION_MANAGER_ABI,
        this.provider
      );

      const balance = await positionManager.balanceOf(ownerAddress);
      const tokenIds: string[] = [];

      // Get all token IDs owned by the address
      for (let i = 0; i < balance.toNumber(); i++) {
        const tokenId = await positionManager.tokenOfOwnerByIndex(ownerAddress, i);
        tokenIds.push(tokenId.toString());
      }

      // Get position info for each token ID
      const positions = await Promise.all(
        tokenIds.map(tokenId => this.getPositionInfo(tokenId))
      );

      return positions;
    } catch (error) {
      console.error('Error getting positions by owner:', error);
      throw new Error(`Failed to get positions by owner: ${(error as Error).message}`);
    }
  }
}
