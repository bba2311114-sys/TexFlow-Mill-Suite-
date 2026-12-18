import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'node:path';
import type { PoStatus, UserRole } from './src/types/textile.ts';
import {
  advanceDyeBatchStage,
  ApiValidationError,
  assertRole,
  bulkImportMillPackingList,
  createDyeBatchEntry,
  createFabricAndRoll,
  createPurchaseOrderEntry,
  createSupplierEntry,
  createYarnItemAndBatch,
  executeStockMovement,
  getDbSnapshot,
  hasProcessedClientTx,
  markProcessedClientTx,
  resetDbToSeed,
  runAtomic,
  updatePurchaseOrderStatus,
} from './server/store.ts';

const PORT = Number(process.env.PORT || 3000);
const VALID_ROLES: UserRole[] = ['Admin', 'Dye-House Supervisor', 'Warehouse Staff'];

function getActor(req: Request): { role: UserRole; userId: string; userName: string } {
  const rawRole = String(req.header('x-user-role') || 'Admin') as UserRole;
  const role: UserRole = VALID_ROLES.includes(rawRole) ? rawRole : 'Warehouse Staff';
  const userId = String(req.header('x-user-id') || 'usr-admin');
  const userName = String(req.header('x-user-name') || 'Tariq Mahmood');
  return { role, userId, userName };
}

function handleError(res: Response, err: unknown) {
  if (err instanceof ApiValidationError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error processing textile operation.' });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Bootstrap full snapshot
  app.get('/api/bootstrap', (_req, res) => {
    res.json(getDbSnapshot());
  });

  // Yarn receipt / batch creation
  app.post('/api/yarn-batches', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin', 'Warehouse Staff']);
      const data = await runAtomic((db) =>
        createYarnItemAndBatch(db, req.body ?? {}, actor.userName)
      );
      res.status(201).json({ ...data, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Fabric master & roll entry
  app.post('/api/fabric-rolls', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin', 'Dye-House Supervisor', 'Warehouse Staff']);
      const data = await runAtomic((db) =>
        createFabricAndRoll(db, req.body ?? {}, actor.userName)
      );
      res.status(201).json({ ...data, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Bulk import CSV/Excel mill packing list
  app.post('/api/bulk-import', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin', 'Warehouse Staff']);
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const result = await runAtomic((db) =>
        bulkImportMillPackingList(db, rows, actor.userName)
      );
      res.status(201).json({ ...result, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Create dye batch
  app.post('/api/dye-batches', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin', 'Dye-House Supervisor']);
      const batch = await runAtomic((db) => createDyeBatchEntry(db, req.body ?? {}));
      res.status(201).json({ batch, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Advance / log dyeing & finishing stage
  app.post('/api/dye-batches/:id/stage', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin', 'Dye-House Supervisor']);
      const result = await runAtomic((db) =>
        advanceDyeBatchStage(db, req.params.id, req.body ?? {}, actor.userName)
      );
      res.json({ ...result, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Stock movements (yarn issue/return, roll cut, dispatch, audit adjustment)
  app.post('/api/stock-movements', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin', 'Dye-House Supervisor', 'Warehouse Staff']);
      const result = await runAtomic((db) =>
        executeStockMovement(db, req.body ?? {}, actor.userId, actor.userName)
      );
      res.status(201).json({ ...result, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Suppliers
  app.post('/api/suppliers', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin']);
      const supplier = await runAtomic((db) => createSupplierEntry(db, req.body ?? {}));
      res.status(201).json({ supplier, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Purchase Orders
  app.post('/api/purchase-orders', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin']);
      const po = await runAtomic((db) => createPurchaseOrderEntry(db, req.body ?? {}));
      res.status(201).json({ po, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  app.patch('/api/purchase-orders/:id/status', async (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin', 'Warehouse Staff']);
      const status = String(req.body?.status || 'Ordered') as PoStatus;
      const po = await runAtomic((db) =>
        updatePurchaseOrderStatus(db, req.params.id, status, actor.userName)
      );
      res.json({ po, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Mark alert read
  app.post('/api/alerts/:id/read', async (req, res) => {
    try {
      await runAtomic((db) => {
        const alert = db.alerts.find((a) => a.id === req.params.id);
        if (alert) alert.read = true;
      });
      res.json({ snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Register device push token (iOS APNs / Android FCM / Windows Toast)
  app.post('/api/device-tokens', async (req, res) => {
    try {
      const actor = getActor(req);
      const platform = (['ios', 'android', 'windows'].includes(req.body?.platform)
        ? req.body.platform
        : 'windows') as 'ios' | 'android' | 'windows';
      const token = String(req.body?.token || '').trim();
      if (!token) throw new ApiValidationError(400, 'Device token is required.');
      await runAtomic((db) => {
        const existing = db.deviceTokens.find(
          (t) => t.userId === actor.userId && t.platform === platform
        );
        if (existing) {
          existing.token = token;
          existing.updatedAt = new Date().toISOString();
        } else {
          db.deviceTokens.unshift({
            id: `dt-${Date.now().toString(36)}`,
            userId: actor.userId,
            token,
            platform,
            updatedAt: new Date().toISOString(),
          });
        }
      });
      res.json({ snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Toggle biometric / Windows Hello enrollment
  app.post('/api/users/biometric', async (req, res) => {
    try {
      const actor = getActor(req);
      const enabled = Boolean(req.body?.enabled);
      await runAtomic((db) => {
        const user = db.users.find((u) => u.id === actor.userId);
        if (user) user.biometricEnrolled = enabled;
      });
      res.json({ snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Offline Queue Sync Endpoint (atomic idempotent replay with conflict reporting)
  app.post('/api/sync-batch', async (req, res) => {
    try {
      const actor = getActor(req);
      const actions = Array.isArray(req.body?.actions) ? req.body.actions : [];
      const results: Array<{ clientTxId: string; status: 'synced' | 'conflict' | 'skipped'; message?: string }> = [];

      for (const act of actions) {
        const txId = String(act.clientTxId || '');
        if (!txId || hasProcessedClientTx(txId)) {
          results.push({ clientTxId: txId, status: 'skipped', message: 'Already synced' });
          continue;
        }
        try {
          await runAtomic((db) => {
            if (act.endpoint === '/api/stock-movements') {
              assertRole(actor.role, ['Admin', 'Dye-House Supervisor', 'Warehouse Staff']);
              executeStockMovement(db, act.payload ?? {}, actor.userId, actor.userName);
            } else if (act.endpoint === '/api/yarn-batches') {
              assertRole(actor.role, ['Admin', 'Warehouse Staff']);
              createYarnItemAndBatch(db, act.payload ?? {}, actor.userName);
            } else if (act.endpoint === '/api/fabric-rolls') {
              assertRole(actor.role, ['Admin', 'Dye-House Supervisor', 'Warehouse Staff']);
              createFabricAndRoll(db, act.payload ?? {}, actor.userName);
            } else if (act.endpoint?.startsWith('/api/dye-batches/') && act.payload?.dyeBatchId) {
              assertRole(actor.role, ['Admin', 'Dye-House Supervisor']);
              advanceDyeBatchStage(db, String(act.payload.dyeBatchId), act.payload, actor.userName);
            }
          });
          markProcessedClientTx(txId);
          results.push({ clientTxId: txId, status: 'synced' });
        } catch (err) {
          results.push({
            clientTxId: txId,
            status: 'conflict',
            message: err instanceof Error ? err.message : 'Conflict during sync',
          });
        }
      }

      res.json({ results, snapshot: getDbSnapshot() });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Reset demo data (Admin only)
  app.post('/api/reset-demo', (req, res) => {
    try {
      const actor = getActor(req);
      assertRole(actor.role, ['Admin']);
      const snapshot = resetDbToSeed();
      res.json({ snapshot });
    } catch (err) {
      handleError(res, err);
    }
  });

  // Mount Vite in dev, or serve dist/ in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TexFlow ERP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
