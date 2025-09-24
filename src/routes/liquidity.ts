import { Router } from 'express';
import { PositionMintingService } from '../services/positionMinting';
import { PoolService } from '../services/poolService';
import { TokenApprovalService } from '../services/tokenApproval';
import { FEE_TIERS } from '../types';

const router = Router();
const positionMintingService = new PositionMintingService();
const poolService = new PoolService();
const tokenApprovalService = new TokenApprovalService();

/**
 * @swagger
 * /api/v1/health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthCheck'
 */
// Health check endpoint
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * @swagger
 * /api/v1/fee-tiers:
 *   get:
 *     summary: Get supported fee tiers
 *     tags: [Pool]
 *     responses:
 *       200:
 *         description: List of supported fee tiers
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 feeTiers:
 *                   type: object
 *                   properties:
 *                     LOW:
 *                       type: number
 *                       example: 500
 *                     MEDIUM:
 *                       type: number
 *                       example: 3000
 *                     HIGH:
 *                       type: number
 *                       example: 10000
 *                 description:
 *                   type: object
 */
// Get supported fee tiers
router.get('/fee-tiers', (req, res) => {
  res.json({
    feeTiers: FEE_TIERS,
    description: {
      [FEE_TIERS.LOW]: '0.05% - Best for very stable pairs',
      [FEE_TIERS.MEDIUM]: '0.30% - Best for most pairs',
      [FEE_TIERS.HIGH]: '1.00% - Best for exotic pairs',
    },
  });
});

/**
 * @swagger
 * /api/v1/pool/info:
 *   post:
 *     summary: Get pool information
 *     tags: [Pool]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PoolParams'
 *     responses:
 *       200:
 *         description: Pool information
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PoolInfo'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Get pool information
router.post('/pool/info', async (req, res) => {
  try {
    const { tokenA, tokenB, fee } = req.body;

    if (!tokenA || !tokenB || !fee) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'tokenA, tokenB, and fee are required',
      });
    }

    const poolParams = { tokenA, tokenB, fee };
    poolService.validatePoolParams(poolParams);
    const poolInfo = await poolService.getPoolInfo(poolParams);
    return res.json(poolInfo);
  } catch (error) {
    console.error('Error getting pool info:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

/**
 * @swagger
 * /api/v1/pool/create:
 *   post:
 *     summary: Create a new pool
 *     tags: [Pool]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PoolParams'
 *     responses:
 *       200:
 *         description: Pool created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 poolAddress:
 *                   type: string
 *                   example: "0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640"
 *                 transactionHash:
 *                   type: string
 *                   example: "0xabc123..."
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Create a new pool
router.post('/pool/create', async (req, res) => {
  try {
    const { tokenA, tokenB, fee } = req.body;

    if (!tokenA || !tokenB || !fee) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'tokenA, tokenB, and fee are required',
      });
    }

    const poolAddress = await poolService.createNewPool(tokenA.address, tokenB.address, fee);
    return res.json({ 
      success: true, 
      poolAddress,
      message: 'Pool created successfully' 
    });
  } catch (error) {
    console.error('Error creating pool:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

/**
 * @swagger
 * /api/v1/pool/exists:
 *   post:
 *     summary: Check if pool exists
 *     tags: [Pool]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PoolParams'
 *     responses:
 *       200:
 *         description: Pool existence status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exists:
 *                   type: boolean
 *                   example: true
 *                 poolAddress:
 *                   type: string
 *                   example: "0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640"
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Check if pool exists
router.post('/pool/exists', async (req, res) => {
  try {
    const { tokenA, tokenB, fee } = req.body;

    if (!tokenA || !tokenB || !fee) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'tokenA, tokenB, and fee are required',
      });
    }

    const exists = await poolService.poolExists(tokenA.address, tokenB.address, fee);
    const poolAddress = exists ? 
      await poolService.getPoolAddress(tokenA.address, tokenB.address, fee) : 
      null;
    
    return res.json({ exists, poolAddress });
  } catch (error) {
    console.error('Error checking pool existence:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

// Get token information
router.get('/token/:address', async (req, res) => {
  try {
    const { address } = req.params;

    if (!address) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Token address is required',
      });
    }

    const tokenInfo = await tokenApprovalService.getTokenInfo(address);
    return res.json(tokenInfo);
  } catch (error) {
    console.error('Error getting token info:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

// Get token balance
router.get('/token/:address/balance/:owner', async (req, res) => {
  try {
    const { address, owner } = req.params;

    if (!address || !owner) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Token address and owner address are required',
      });
    }

    const balance = await tokenApprovalService.getTokenBalance(address, owner);
    return res.json({ balance });
  } catch (error) {
    console.error('Error getting token balance:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

// Check token approval
router.post('/approval/check', async (req, res) => {
  try {
    const { tokenAddress, ownerAddress, amount } = req.body;

    if (!tokenAddress || !ownerAddress || !amount) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'tokenAddress, ownerAddress, and amount are required',
      });
    }

    const isApproved = await tokenApprovalService.isApprovedForPositionManager(
      tokenAddress,
      ownerAddress,
      amount
    );

    const allowance = await tokenApprovalService.getAllowanceForPositionManager(
      tokenAddress,
      ownerAddress
    );

    return res.json({ isApproved, currentAllowance: allowance });
  } catch (error) {
    console.error('Error checking approval:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

// Approve token spending
router.post('/approval/approve', async (req, res) => {
  try {
    const { tokenAddress, amount, privateKey } = req.body;

    if (!tokenAddress || !amount) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'tokenAddress and amount are required',
      });
    }

    const result = await tokenApprovalService.approveForPositionManager(
      tokenAddress,
      amount.toString(),
      privateKey
    );

    return res.json(result);
  } catch (error) {
    console.error('Error approving token:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

/**
 * @swagger
 * /api/v1/position/mint:
 *   post:
 *     summary: Mint a new liquidity position
 *     tags: [Position]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MintRequest'
 *     responses:
 *       200:
 *         description: Position minted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MintResponse'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Mint a new liquidity position
router.post('/position/mint', async (req, res) => {
  try {
    const mintRequest = req.body;

    if (!mintRequest.position) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Position parameters are required',
      });
    }

    const result = await positionMintingService.mintPosition(mintRequest);
    return res.json(result);
  } catch (error) {
    console.error('Error minting position:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

/**
 * @swagger
 * /api/v1/position/transaction/{txHash}:
 *   get:
 *     summary: Get transaction status and position info
 *     tags: [Transaction]
 *     parameters:
 *       - in: path
 *         name: txHash
 *         required: true
 *         schema:
 *           type: string
 *         description: Transaction hash
 *     responses:
 *       200:
 *         description: Transaction status and details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hash:
 *                   type: string
 *                   example: "0xabc123..."
 *                 status:
 *                   type: string
 *                   enum: [pending, confirmed, failed]
 *                   example: "confirmed"
 *                 gasUsed:
 *                   type: string
 *                   example: "250000"
 *                 tokenId:
 *                   type: string
 *                   example: "123456"
 *                 error:
 *                   type: string
 *                   description: Error message if transaction failed
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Get transaction status and position info
router.get('/position/transaction/:txHash', async (req, res) => {
  try {
    const { txHash } = req.params;

    if (!txHash) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Transaction hash is required',
      });
    }

    const result = await positionMintingService.waitForMintTransaction(txHash);
    return res.json(result);
  } catch (error) {
    console.error('Error getting transaction status:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

// Get position information by token ID
router.get('/position/:tokenId', async (req, res) => {
  try {
    const { tokenId } = req.params;

    if (!tokenId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Token ID is required',
      });
    }

    const positionInfo = await positionMintingService.getPositionInfo(tokenId);
    return res.json(positionInfo);
  } catch (error) {
    console.error('Error getting position info:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

// Get all positions owned by an address
router.get('/positions/:ownerAddress', async (req, res) => {
  try {
    const { ownerAddress } = req.params;

    if (!ownerAddress) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Owner address is required',
      });
    }

    const positions = await positionMintingService.getPositionsByOwner(ownerAddress);
    return res.json(positions);
  } catch (error) {
    console.error('Error getting positions by owner:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

/**
 * @swagger
 * /api/v1/transaction/{txHash}/analyze:
 *   get:
 *     summary: Analyze transaction logs and get detailed information
 *     tags: [Transaction]
 *     parameters:
 *       - in: path
 *         name: txHash
 *         required: true
 *         schema:
 *           type: string
 *         description: Transaction hash to analyze
 *     responses:
 *       200:
 *         description: Detailed transaction analysis
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hash:
 *                   type: string
 *                   example: "0xabc123..."
 *                 status:
 *                   type: string
 *                   enum: [success, failed]
 *                 gasUsed:
 *                   type: string
 *                   example: "250000"
 *                 gasLimit:
 *                   type: string
 *                   example: "300000"
 *                 revertReason:
 *                   type: string
 *                   description: Reason for transaction failure
 *                 logs:
 *                   type: array
 *                   description: Raw transaction logs
 *                 decodedLogs:
 *                   type: array
 *                   description: Decoded and human-readable logs
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Analyze transaction logs
router.get('/transaction/:txHash/analyze', async (req, res) => {
  try {
    const { txHash } = req.params;

    if (!txHash) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Transaction hash is required',
      });
    }

    const analysis = await positionMintingService.analyzeTransaction(txHash);
    return res.json(analysis);
  } catch (error) {
    console.error('Error analyzing transaction:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

/**
 * @swagger
 * /api/v1/transaction/{txHash}/wait:
 *   get:
 *     summary: Wait for transaction confirmation
 *     tags: [Transaction]
 *     parameters:
 *       - in: path
 *         name: txHash
 *         required: true
 *         schema:
 *           type: string
 *         description: Transaction hash
 *       - in: query
 *         name: confirmations
 *         schema:
 *           type: string
 *           default: "1"
 *         description: Number of confirmations to wait for
 *     responses:
 *       200:
 *         description: Transaction confirmation details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hash:
 *                   type: string
 *                   example: "0xabc123..."
 *                 status:
 *                   type: string
 *                   enum: [pending, confirmed, failed]
 *                 confirmations:
 *                   type: number
 *                   example: 1
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
/**
 * @swagger
 * /api/v1/transaction/{txHash}/status:
 *   get:
 *     summary: Get current transaction status
 *     tags: [Transaction]
 *     parameters:
 *       - in: path
 *         name: txHash
 *         required: true
 *         schema:
 *           type: string
 *         description: Transaction hash
 *     responses:
 *       200:
 *         description: Current transaction status
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 hash:
 *                   type: string
 *                   example: "0xabc123..."
 *                 status:
 *                   type: string
 *                   enum: [pending, confirmed, failed]
 *                 blockNumber:
 *                   type: number
 *                   example: 12345
 *                 confirmations:
 *                   type: number
 *                   example: 3
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
// Get current transaction status
router.get('/transaction/:txHash/status', async (req, res) => {
  try {
    const { txHash } = req.params;

    if (!txHash) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Transaction hash is required',
      });
    }

    const receipt = await positionMintingService.getProvider().getTransactionReceipt(txHash);
    
    if (!receipt) {
      return res.json({
        hash: txHash,
        status: 'pending',
        blockNumber: null,
        confirmations: 0,
      });
    }

    const currentBlock = await positionMintingService.getProvider().getBlockNumber();
    const confirmations = currentBlock - receipt.blockNumber + 1;

    return res.json({
      hash: txHash,
      status: receipt.status === 1 ? 'confirmed' : 'failed',
      blockNumber: receipt.blockNumber,
      confirmations: confirmations,
      gasUsed: receipt.gasUsed.toString(),
    });
  } catch (error) {
    console.error('Error getting transaction status:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

// Wait for transaction confirmation
router.get('/transaction/:txHash/wait', async (req, res) => {
  try {
    const { txHash } = req.params;
    const { confirmations = '1' } = req.query;

    if (!txHash) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Transaction hash is required',
      });
    }

    const result = await tokenApprovalService.waitForTransaction(
      txHash,
      parseInt(confirmations as string, 10)
    );

    return res.json(result);
  } catch (error) {
    console.error('Error waiting for transaction:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: (error as Error).message,
    });
  }
});

export default router;
