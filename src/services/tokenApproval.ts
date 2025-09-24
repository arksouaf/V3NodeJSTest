import { ethers, BigNumber } from 'ethers';
import { appConfig } from '../config';
import { ApprovalRequest, TokenInfo, TransactionResponse } from '../types';
import { isValidAddress, isValidPrivateKey, retry } from '../utils/helpers';

// ERC20 ABI with approve function
const ERC20_ABI = [
  'function approve(address spender, uint256 amount) public returns (bool)',
  'function allowance(address owner, address spender) public view returns (uint256)',
  'function balanceOf(address account) public view returns (uint256)',
  'function decimals() public view returns (uint8)',
  'function name() public view returns (string)',
  'function symbol() public view returns (string)',
];

export class TokenApprovalService {
  private provider: ethers.providers.JsonRpcProvider;

  constructor() {
    this.provider = new ethers.providers.JsonRpcProvider(appConfig.chain.rpcUrl);
  }

  /**
   * Check if token approval is needed
   */
  async checkApproval(
    tokenAddress: string,
    owner: string,
    spender: string,
    amount: string
  ): Promise<boolean> {
    try {
      if (!isValidAddress(tokenAddress) || !isValidAddress(owner) || !isValidAddress(spender)) {
        throw new Error('Invalid address provided');
      }

      const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, this.provider);
      const allowance = await tokenContract.allowance(owner, spender);
      
      return BigNumber.from(allowance).gte(BigNumber.from(amount));
    } catch (error) {
      console.error('Error checking token approval:', error);
      throw new Error(`Failed to check token approval: ${(error as Error).message}`);
    }
  }

  /**
   * Get token information
   */
  async getTokenInfo(tokenAddress: string): Promise<TokenInfo> {
    try {
      if (!isValidAddress(tokenAddress)) {
        throw new Error('Invalid token address');
      }

      const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, this.provider);
      
      const [name, symbol, decimals] = await Promise.all([
        tokenContract.name(),
        tokenContract.symbol(),
        tokenContract.decimals(),
      ]);

      return {
        address: tokenAddress,
        name,
        symbol,
        decimals,
      };
    } catch (error) {
      console.error('Error getting token info:', error);
      throw new Error(`Failed to get token info: ${(error as Error).message}`);
    }
  }

  /**
   * Get token balance for an address
   */
  async getTokenBalance(tokenAddress: string, ownerAddress: string): Promise<string> {
    try {
      if (!isValidAddress(tokenAddress) || !isValidAddress(ownerAddress)) {
        throw new Error('Invalid address provided');
      }

      const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, this.provider);
      const balance = await tokenContract.balanceOf(ownerAddress);
      
      return balance.toString();
    } catch (error) {
      console.error('Error getting token balance:', error);
      throw new Error(`Failed to get token balance: ${(error as Error).message}`);
    }
  }

  /**
   * Approve token spending
   */
  async approveToken(request: ApprovalRequest): Promise<TransactionResponse> {
    try {
      const privateKey = request.privateKey || appConfig.privateKey;
      if (!isValidPrivateKey(privateKey)) {
        throw new Error('Invalid private key');
      }

      if (!isValidAddress(request.tokenAddress)) {
        throw new Error('Invalid token address');
      }

      const spender = request.spender || appConfig.chain.positionManagerAddress;
      if (!isValidAddress(spender)) {
        throw new Error('Invalid spender address');
      }

      const wallet = new ethers.Wallet(privateKey, this.provider);
      const tokenContract = new ethers.Contract(request.tokenAddress, ERC20_ABI, wallet);

      // Check if approval is already sufficient
      const currentAllowance = await tokenContract.allowance(wallet.address, spender);
      const amount = BigNumber.from(request.amount.toString());

      if (currentAllowance.gte(amount)) {
        return {
          hash: '',
          status: 'confirmed',
          tokenId: '',
        };
      }

      // Send approval transaction
      const txResponse = await retry(async () => {
        return await tokenContract.approve(spender, amount, {
          maxFeePerGas: appConfig.chain.maxFeePerGas,
          maxPriorityFeePerGas: appConfig.chain.maxPriorityFeePerGas,
          gasLimit: appConfig.chain.gasLimit,
        });
      });

      console.log(`Approval transaction sent: ${txResponse.hash}`);

      return {
        hash: txResponse.hash,
        status: 'pending',
        tokenId: '',
      };
    } catch (error) {
      console.error('Error approving token:', error);
      throw new Error(`Failed to approve token: ${(error as Error).message}`);
    }
  }

  /**
   * Wait for transaction confirmation
   */
  async waitForTransaction(txHash: string, confirmations: number = 1): Promise<TransactionResponse> {
    try {
      const receipt = await this.provider.waitForTransaction(txHash, confirmations);
      
      if (!receipt) {
        throw new Error('Transaction receipt not found');
      }

      return {
        hash: txHash,
        status: receipt.status === 1 ? 'confirmed' : 'failed',
        gasUsed: receipt.gasUsed.toString(),
        effectiveGasPrice: receipt.effectiveGasPrice?.toString(),
        tokenId: '',
      };
    } catch (error) {
      console.error('Error waiting for transaction:', error);
      throw new Error(`Failed to wait for transaction: ${(error as Error).message}`);
    }
  }

  /**
   * Approve tokens for Uniswap position manager
   */
  async approveForPositionManager(
    tokenAddress: string,
    amount: string,
    privateKey?: string
  ): Promise<TransactionResponse> {
    return this.approveToken({
      tokenAddress,
      amount,
      spender: appConfig.chain.positionManagerAddress,
      privateKey,
    });
  }

  /**
   * Check if tokens are approved for position manager
   */
  async isApprovedForPositionManager(
    tokenAddress: string,
    ownerAddress: string,
    amount: string
  ): Promise<boolean> {
    return this.checkApproval(
      tokenAddress,
      ownerAddress,
      appConfig.chain.positionManagerAddress,
      amount
    );
  }

  /**
   * Get current allowance for position manager
   */
  async getAllowanceForPositionManager(
    tokenAddress: string,
    ownerAddress: string
  ): Promise<string> {
    try {
      if (!isValidAddress(tokenAddress) || !isValidAddress(ownerAddress)) {
        throw new Error('Invalid address provided');
      }

      const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, this.provider);
      const allowance = await tokenContract.allowance(
        ownerAddress,
        appConfig.chain.positionManagerAddress
      );
      
      return allowance.toString();
    } catch (error) {
      console.error('Error getting allowance:', error);
      throw new Error(`Failed to get allowance: ${(error as Error).message}`);
    }
  }
}
