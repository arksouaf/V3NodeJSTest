import { Router } from 'express';
import liquidityRoutes from './liquidity';

const router = Router();

// Mount liquidity routes
router.use('/', liquidityRoutes);

export default router;
