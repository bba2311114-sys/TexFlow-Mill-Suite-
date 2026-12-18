import fs from 'node:fs';
import path from 'node:path';
import {
  DYE_STAGES,
  type BatchOrRollStatus,
  type DyeBatch,
  type DyeStage,
  type Fabric,
  type FabricRoll,
  type MovementType,
  type PoStatus,
  type PurchaseOrder,
  type QcStatus,
  type Supplier,
  type TextileDatabaseSnapshot,
  type UserRole,
  type YarnBatch,
  type YarnItem,
} from '../src/types/textile.ts';
import {
  calculateLandedCost,
  calculateShrinkagePct,
  convertFabricQty,
  lbsToKg,
} from '../src/utils/textileMath.ts';
import { createSeedDatabase } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'texflow-db.json');

let memoryDb: TextileDatabaseSnapshot | null = null;
const processedClientTxIds = new Set<string>();
let txQueue: Promise<unknown> = Promise.resolve();

function loadDb(): TextileDatabaseSnapshot {
  if (memoryDb) return memoryDb;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as TextileDatabaseSnapshot;
      if (parsed && Array.isArray(parsed.yarnItems) && Array.isArray(parsed.fabricRolls)) {
        memoryDb = parsed;
        return memoryDb;
      }
    }
  } catch (err) {
    console.warn('Initializing fresh textile database store:', err);
  }
  memoryDb = createSeedDatabase();
  persistDb(memoryDb);
  return memoryDb;
}

function persistDb(db: TextileDatabaseSnapshot) {
  db.lastUpdated = new Date().toISOString();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Disk persistence skipped (using in-memory store):', err);
  }
}

export class ApiValidationError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function runAtomic<T>(
  fn: (db: TextileDatabaseSnapshot) => T | Promise<T>
): Promise<T> {
  const prev = txQueue;
  let release!: () => void;
  txQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;

  const db = loadDb();
  const snapshotBefore = structuredClone(db);
  try {
    const result = await fn(db);
    persistDb(db);
    return result;
  } catch (err) {
    memoryDb = snapshotBefore;
    throw err;
  } finally {
    release();
  }
}

export function getDbSnapshot(): TextileDatabaseSnapshot {
  return structuredClone(loadDb());
}

export function resetDbToSeed(): TextileDatabaseSnapshot {
  const seeded = createSeedDatabase();
  memoryDb = seeded;
  processedClientTxIds.clear();
  persistDb(seeded);
  return structuredClone(seeded);
}

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function recomputeYarnStatus(batch: YarnBatch, item?: YarnItem): BatchOrRollStatus {
  if (batch.netWeightKg <= 0) return 'Out of Stock';
  if (batch.status === 'Reserved') return 'Reserved';
  if (item && batch.netWeightKg < item.reorderLevelKg) return 'Low Stock';
  return 'In Stock';
}

function recomputeRollStatus(roll: FabricRoll): BatchOrRollStatus {
  if (roll.remainingQty <= 0) return 'Out of Stock';
  if (roll.status === 'Rejected') return 'Rejected';
  if (roll.status === 'Reserved') return 'Reserved';
  if (roll.remainingQty < 15 && roll.unit !== 'kg') return 'Remnant';
  if (roll.remainingQty < 5 && roll.unit === 'kg') return 'Remnant';
  return 'In Stock';
}

export function createYarnItemAndBatch(
  db: TextileDatabaseSnapshot,
  payload: Record<string, unknown>,
  actorName: string
) {
  const yarnCode = String(payload.yarnCode || '').trim().toUpperCase();
  const batchBarcode = String(payload.batchBarcode || '').trim().toUpperCase();
  const lotNo = String(payload.lotNo || '').trim().toUpperCase();
  const count = String(payload.count || '').trim();
  const composition = String(payload.composition || '').trim();
  const millBrand = String(payload.millBrand || '').trim();
  const rackLocation = String(payload.rackLocation || '').trim() || 'Y-UNASSIGNED';
  const yarnType = String(payload.yarnType || 'Combed') as YarnItem['yarnType'];
  const unit = payload.unit === 'lbs' ? 'lbs' : 'kg';
  const ply = Number(payload.ply || 1);
  const numBags = Number(payload.numBags || 0);
  const conesPerBag = Number(payload.conesPerBag || 24);
  const rawWeight = Number(payload.netWeight || 0);
  const rawCost = Number(payload.costPerUnit || 0);
  const rawReorder = Number(payload.reorderLevel || 300);
  const supplierId = String(payload.supplierId || db.suppliers[0]?.id || 'sup-1');

  if (!yarnCode || !batchBarcode || !lotNo || !count || !composition) {
    throw new ApiValidationError(400, 'Yarn Code, Barcode, Lot No, Count, and Composition are required.');
  }
  if (!Number.isFinite(ply) || ply < 1 || ply > 12) {
    throw new ApiValidationError(400, 'Ply must be between 1 and 12.');
  }
  if (!Number.isFinite(numBags) || numBags <= 0 || !Number.isFinite(conesPerBag) || conesPerBag <= 0) {
    throw new ApiValidationError(400, 'Bags and Cones per Bag must be positive numbers.');
  }
  if (!Number.isFinite(rawWeight) || rawWeight <= 0 || rawCost < 0) {
    throw new ApiValidationError(400, 'Net weight must be positive and cost cannot be negative.');
  }

  if (db.yarnBatches.some((b) => b.batchBarcode.toUpperCase() === batchBarcode)) {
    throw new ApiValidationError(409, `Duplicate Yarn Batch Barcode "${batchBarcode}".`);
  }

  const netWeightKg = unit === 'lbs' ? lbsToKg(rawWeight) : Number(rawWeight.toFixed(2));
  const costPerKg = unit === 'lbs' ? Number((rawCost * 2.20462).toFixed(2)) : Number(rawCost.toFixed(2));
  const reorderLevelKg = unit === 'lbs' ? lbsToKg(rawReorder) : Number(rawReorder.toFixed(2));

  let item = db.yarnItems.find((i) => i.yarnCode.toUpperCase() === yarnCode);
  if (!item) {
    item = {
      id: genId('yi'),
      yarnCode,
      yarnType,
      count,
      ply,
      composition,
      millBrand: millBrand || 'Direct Mill',
      unit,
      costPerKg,
      reorderLevelKg,
    };
    db.yarnItems.unshift(item);
  }

  const totalCones = Math.round(numBags * conesPerBag);
  const newBatch: YarnBatch = {
    id: genId('yb'),
    batchBarcode,
    yarnItemId: item.id,
    supplierId,
    lotNo,
    numBags,
    conesPerBag,
    remainingCones: totalCones,
    netWeightKg,
    rackLocation,
    status: 'In Stock',
    receivedDate: new Date().toISOString(),
  };
  newBatch.status = recomputeYarnStatus(newBatch, item);
  db.yarnBatches.unshift(newBatch);

  db.stockMovements.unshift({
    id: genId('sm'),
    itemType: 'yarn',
    itemId: item.id,
    batchOrRollId: newBatch.id,
    barcode: newBatch.batchBarcode,
    userId: 'system',
    userName: actorName,
    type: 'Yarn Receipt',
    qtyChange: netWeightKg,
    wastageQty: 0,
    previousQty: 0,
    newQty: netWeightKg,
    unit: 'kg',
    referenceNo: lotNo,
    notes: `Received ${numBags} bags (${totalCones} cones) at ${rackLocation}.`,
    createdAt: new Date().toISOString(),
  });

  if (newBatch.status === 'Low Stock') {
    db.alerts.unshift({
      id: genId('alt'),
      severity: 'warning',
      title: `Low Yarn Stock: ${item.count} ${item.yarnType}`,
      message: `Batch ${batchBarcode} is at ${netWeightKg} kg (below ${item.reorderLevelKg} kg threshold).`,
      createdAt: new Date().toISOString(),
      read: false,
    });
  }

  return { item, batch: newBatch };
}

export function createFabricAndRoll(
  db: TextileDatabaseSnapshot,
  payload: Record<string, unknown>,
  actorName: string
) {
  const qualityCode = String(payload.qualityCode || '').trim().toUpperCase();
  const fabricName = String(payload.name || '').trim();
  const rollBarcode = String(payload.rollBarcode || '').trim().toUpperCase();
  const dyeLot = String(payload.dyeLot || '').trim().toUpperCase();
  const colorName = String(payload.colorName || '').trim() || 'Natural';
  const shadeHex = String(payload.shadeHex || '#CBD5E1').trim();
  const composition = String(payload.composition || '100% Cotton').trim();
  const category = String(payload.category || 'Finished') as Fabric['category'];
  const gsm = Number(payload.gsm || 0);
  const widthInches = Number(payload.widthInches || 0);
  const qty = Number(payload.quantity || 0);
  const unit = (
    payload.unit === 'yards' || payload.unit === 'kg' ? payload.unit : 'meters'
  ) as FabricRoll['unit'];
  const costPerUnit = Number(payload.costPerUnit || 0);
  const sellingPrice = Number(payload.sellingPrice || 0);
  const rackLocation = String(payload.rackLocation || '').trim() || 'F-UNASSIGNED';
  const supplierId = String(payload.supplierId || db.suppliers[0]?.id || 'sup-2');
  const imageUrl = String(payload.imageUrl || '').slice(0, 350_000);

  if (!qualityCode || !rollBarcode || !dyeLot) {
    throw new ApiValidationError(400, 'Quality Code, Roll/Bale ID, and Dye Lot are required.');
  }
  if (!Number.isFinite(gsm) || gsm < 20 || gsm > 1200) {
    throw new ApiValidationError(400, 'GSM must be between 20 and 1200.');
  }
  if (!Number.isFinite(widthInches) || widthInches < 10 || widthInches > 160) {
    throw new ApiValidationError(400, 'Fabric width must be between 10 and 160 inches.');
  }
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new ApiValidationError(400, 'Roll quantity must be greater than zero.');
  }
  if (db.fabricRolls.some((r) => r.rollBarcode.toUpperCase() === rollBarcode)) {
    throw new ApiValidationError(409, `Duplicate Roll / Bale ID "${rollBarcode}".`);
  }

  let fabric = db.fabrics.find((f) => f.qualityCode.toUpperCase() === qualityCode);
  if (!fabric) {
    if (!fabricName) {
      throw new ApiValidationError(400, 'Fabric Name is required when registering a new Quality Code.');
    }
    fabric = {
      id: genId('fab'),
      qualityCode,
      name: fabricName,
      category,
      composition,
      gsm,
      widthInches,
      primaryUnit: unit,
      costPerUnit: Math.max(0, costPerUnit),
      sellingPrice: Math.max(0, sellingPrice),
      reorderLevel: 300,
      imageUrl,
    };
    db.fabrics.unshift(fabric);
  } else if (imageUrl) {
    fabric.imageUrl = imageUrl;
  }

  const newRoll: FabricRoll = {
    id: genId('fr'),
    rollBarcode,
    fabricId: fabric.id,
    supplierId,
    dyeBatchId: null,
    colorName,
    shadeHex,
    dyeLot,
    initialQty: qty,
    remainingQty: qty,
    unit,
    rackLocation,
    status: 'In Stock',
    receivedDate: new Date().toISOString(),
    landedCostPerUnit: Math.max(0, costPerUnit || fabric.costPerUnit),
  };
  newRoll.status = recomputeRollStatus(newRoll);
  db.fabricRolls.unshift(newRoll);

  db.stockMovements.unshift({
    id: genId('sm'),
    itemType: 'fabric',
    itemId: fabric.id,
    batchOrRollId: newRoll.id,
    barcode: newRoll.rollBarcode,
    userId: 'system',
    userName: actorName,
    type: 'Fabric Stock In',
    qtyChange: qty,
    wastageQty: 0,
    previousQty: 0,
    newQty: qty,
    unit,
    referenceNo: dyeLot,
    notes: `Logged roll ${rollBarcode} (${colorName}) at rack ${rackLocation}.`,
    createdAt: new Date().toISOString(),
  });

  return { fabric, roll: newRoll };
}

export function createDyeBatchEntry(
  db: TextileDatabaseSnapshot,
  payload: Record<string, unknown>
) {
  const batchCode = String(payload.batchCode || '').trim().toUpperCase();
  const fabricId = String(payload.fabricId || '');
  const dyeHouseId = String(payload.dyeHouseId || '');
  const targetShade = String(payload.targetShade || '').trim();
  const shadeHex = String(payload.shadeHex || '#2563EB').trim();
  const labDipRef = String(payload.labDipRef || '').trim();
  const machineNo = String(payload.machineNo || '').trim() || 'JET-01';
  const inputQty = Number(payload.inputQty || 0);
  const unit = payload.unit === 'kg' ? 'kg' : 'meters';

  if (!batchCode || !fabricId || !targetShade || !labDipRef) {
    throw new ApiValidationError(400, 'Batch Code, Fabric, Target Shade, and Lab Dip Ref are required.');
  }
  if (!Number.isFinite(inputQty) || inputQty <= 0) {
    throw new ApiValidationError(400, 'Input quantity must be positive.');
  }
  if (db.dyeBatches.some((b) => b.batchCode.toUpperCase() === batchCode)) {
    throw new ApiValidationError(409, `Duplicate Dye Batch "${batchCode}".`);
  }
  const fabric = db.fabrics.find((f) => f.id === fabricId);
  if (!fabric) {
    throw new ApiValidationError(404, 'Referenced fabric not found.');
  }

  const batch: DyeBatch = {
    id: genId('db'),
    batchCode,
    fabricId,
    dyeHouseId: dyeHouseId || db.suppliers.find((s) => s.type === 'Dye House')?.id || 'sup-2',
    targetShade,
    shadeHex,
    labDipRef,
    currentStage: 'Greige',
    machineNo,
    inputQty,
    outputQty: inputQty,
    unit,
    shrinkagePct: 0,
    totalProcessingCost: 0,
    landedCostPerUnit: fabric.costPerUnit,
    qcStatus: 'Pending',
    startedAt: new Date().toISOString(),
    completedAt: null,
  };
  db.dyeBatches.unshift(batch);
  return batch;
}

export function advanceDyeBatchStage(
  db: TextileDatabaseSnapshot,
  batchId: string,
  payload: Record<string, unknown>,
  actorName: string
) {
  const batch = db.dyeBatches.find((b) => b.id === batchId);
  if (!batch) {
    throw new ApiValidationError(404, 'Dye batch not found.');
  }
  const fabric = db.fabrics.find((f) => f.id === batch.fabricId);
  if (!fabric) {
    throw new ApiValidationError(404, 'Fabric master not found.');
  }

  const nextStage = String(payload.stageName || '') as DyeStage;
  if (!DYE_STAGES.includes(nextStage)) {
    throw new ApiValidationError(400, 'Invalid dyeing/finishing process stage.');
  }

  const inputQty = Number(payload.inputQty ?? batch.outputQty);
  const outputQty = Number(payload.outputQty ?? inputQty);
  const processingCost = Math.max(0, Number(payload.processingCost || 0));
  const qcResult = String(payload.qcResult || 'Pending') as QcStatus;
  const operatorName = String(payload.operatorName || actorName).trim();
  const machineNo = String(payload.machineNo || batch.machineNo).trim();
  const notes = String(payload.notes || '').trim();
  const defectPhotoUrl = String(payload.defectPhotoUrl || '').slice(0, 350_000);

  if (!Number.isFinite(inputQty) || inputQty <= 0 || !Number.isFinite(outputQty) || outputQty <= 0) {
    throw new ApiValidationError(400, 'Input and Output quantities must be positive.');
  }
  if (outputQty > inputQty * 1.05) {
    throw new ApiValidationError(400, 'Output quantity cannot significantly exceed input quantity.');
  }

  const lossQty = Number(Math.max(0, inputQty - outputQty).toFixed(2));
  const stageShrinkage = calculateShrinkagePct(inputQty, outputQty);

  batch.outputQty = outputQty;
  batch.machineNo = machineNo;
  batch.totalProcessingCost = Number((batch.totalProcessingCost + processingCost).toFixed(2));
  batch.shrinkagePct = calculateShrinkagePct(batch.inputQty, outputQty);
  batch.landedCostPerUnit = calculateLandedCost(
    fabric.costPerUnit,
    batch.inputQty,
    outputQty,
    batch.totalProcessingCost
  );

  if (qcResult === 'Re-dye') {
    batch.currentStage = 'Dyeing';
    batch.qcStatus = 'Re-dye';
    batch.defectNotes = notes || 'Returned to Dyeing for shade correction.';
    if (defectPhotoUrl) batch.defectPhotoUrl = defectPhotoUrl;
    db.alerts.unshift({
      id: genId('alt'),
      severity: 'critical',
      title: `Re-Dye Triggered: ${batch.batchCode}`,
      message: `${batch.targetShade} returned to Dyeing (${notes || 'QC variance'}).`,
      createdAt: new Date().toISOString(),
      read: false,
    });
  } else if (qcResult === 'Reject') {
    batch.currentStage = nextStage;
    batch.qcStatus = 'Reject';
    batch.defectNotes = notes || 'QC Rejection logged.';
    if (defectPhotoUrl) batch.defectPhotoUrl = defectPhotoUrl;
    db.alerts.unshift({
      id: genId('alt'),
      severity: 'critical',
      title: `QC Rejected: ${batch.batchCode}`,
      message: `${fabric.name} (${batch.targetShade}) failed QC inspection.`,
      createdAt: new Date().toISOString(),
      read: false,
    });
  } else {
    batch.currentStage = nextStage;
    batch.qcStatus = qcResult;
    if (nextStage === 'Ready for Dispatch' && qcResult === 'Pass') {
      batch.completedAt = new Date().toISOString();
      // Mint finished roll if not already generated for this batch
      const alreadyMinted = db.fabricRolls.some((r) => r.dyeBatchId === batch.id);
      if (!alreadyMinted) {
        const rollCode = `ROL-${batch.batchCode.replace(/\D/g, '') || Math.floor(6000 + Math.random() * 900)}`;
        const uniqueBarcode = db.fabricRolls.some((r) => r.rollBarcode === rollCode)
          ? `${rollCode}-A`
          : rollCode;
        const mintedRoll: FabricRoll = {
          id: genId('fr'),
          rollBarcode: uniqueBarcode,
          fabricId: fabric.id,
          supplierId: batch.dyeHouseId,
          dyeBatchId: batch.id,
          colorName: batch.targetShade,
          shadeHex: batch.shadeHex,
          dyeLot: `DL-${batch.batchCode}`,
          initialQty: outputQty,
          remainingQty: outputQty,
          unit: batch.unit,
          rackLocation: 'F-FINISH-01',
          status: 'In Stock',
          receivedDate: new Date().toISOString(),
          landedCostPerUnit: batch.landedCostPerUnit,
        };
        db.fabricRolls.unshift(mintedRoll);
        db.stockMovements.unshift({
          id: genId('sm'),
          itemType: 'fabric',
          itemId: fabric.id,
          batchOrRollId: mintedRoll.id,
          barcode: mintedRoll.rollBarcode,
          userId: 'system',
          userName: actorName,
          type: 'Fabric Stock In',
          qtyChange: outputQty,
          wastageQty: Number((batch.inputQty - outputQty).toFixed(2)),
          previousQty: 0,
          newQty: outputQty,
          unit: batch.unit,
          referenceNo: batch.batchCode,
          notes: `Finished batch ${batch.batchCode} passed QC; minted ${uniqueBarcode} (${batch.shrinkagePct}% shrinkage).`,
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  const logEntry = {
    id: genId('dsl'),
    dyeBatchId: batch.id,
    stageName: nextStage,
    inputQty,
    outputQty,
    lossQty,
    shrinkagePct: stageShrinkage,
    processingCost,
    qcResult,
    operatorName,
    machineNo,
    notes,
    updatedBy: actorName,
    createdAt: new Date().toISOString(),
  };
  db.dyeStageLogs.unshift(logEntry);
  return { batch, logEntry };
}

export function executeStockMovement(
  db: TextileDatabaseSnapshot,
  payload: Record<string, unknown>,
  actorId: string,
  actorName: string
) {
  const itemType = payload.itemType === 'yarn' ? 'yarn' : 'fabric';
  const batchOrRollId = String(payload.batchOrRollId || '');
  const type = String(payload.type || '') as MovementType;
  const qty = Number(payload.qty || 0);
  const wastageQty = Math.max(0, Number(payload.wastageQty || 0));
  const referenceNo = String(payload.referenceNo || '').trim() || `REF-${Date.now().toString().slice(-5)}`;
  const notes = String(payload.notes || '').trim();
  const unitOverride = payload.unit as 'meters' | 'yards' | 'kg' | 'lbs' | undefined;

  if (!batchOrRollId || !Number.isFinite(qty) || qty <= 0) {
    throw new ApiValidationError(400, 'Target Batch/Roll and positive quantity are required.');
  }

  if (itemType === 'yarn') {
    const batch = db.yarnBatches.find((b) => b.id === batchOrRollId);
    if (!batch) throw new ApiValidationError(404, 'Yarn batch not found.');
    const item = db.yarnItems.find((i) => i.id === batch.yarnItemId);

    const qtyKg = unitOverride === 'lbs' ? lbsToKg(qty) : qty;
    const wasteKg = unitOverride === 'lbs' ? lbsToKg(wastageQty) : wastageQty;
    const prevQty = batch.netWeightKg;

    let delta = 0;
    if (type === 'Yarn Issue') {
      delta = -(qtyKg + wasteKg);
    } else if (type === 'Yarn Return' || type === 'Yarn Receipt') {
      delta = qtyKg;
    } else if (type === 'Audit Adjustment') {
      const sign = payload.direction === 'decrease' ? -1 : 1;
      delta = sign * qtyKg;
    } else {
      throw new ApiValidationError(400, `Unsupported movement type "${type}" for yarn.`);
    }

    const nextQty = Number((prevQty + delta).toFixed(2));
    if (nextQty < 0) {
      throw new ApiValidationError(
        400,
        `Insufficient yarn balance in ${batch.batchBarcode}: available ${prevQty} kg, requested ${Math.abs(delta).toFixed(2)} kg.`
      );
    }

    batch.netWeightKg = nextQty;
    const avgConeWeight = prevQty > 0 && batch.remainingCones > 0 ? prevQty / batch.remainingCones : 1.89;
    batch.remainingCones = Math.max(0, Math.round(nextQty / avgConeWeight));
    batch.status = recomputeYarnStatus(batch, item);

    const movement = {
      id: genId('sm'),
      itemType: 'yarn' as const,
      itemId: batch.yarnItemId,
      batchOrRollId: batch.id,
      barcode: batch.batchBarcode,
      userId: actorId,
      userName: actorName,
      type,
      qtyChange: Number(delta.toFixed(2)),
      wastageQty: wasteKg,
      previousQty: prevQty,
      newQty: nextQty,
      unit: 'kg',
      referenceNo,
      notes,
      createdAt: new Date().toISOString(),
    };
    db.stockMovements.unshift(movement);

    if (batch.status === 'Low Stock' && item) {
      db.alerts.unshift({
        id: genId('alt'),
        severity: 'warning',
        title: `Low Yarn Stock: ${item.count} ${item.yarnType}`,
        message: `${batch.batchBarcode} dropped to ${nextQty} kg (reorder level ${item.reorderLevelKg} kg).`,
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    return { movement, updatedRecord: batch };
  } else {
    const roll = db.fabricRolls.find((r) => r.id === batchOrRollId);
    if (!roll) throw new ApiValidationError(404, 'Fabric roll not found.');
    const fabric = db.fabrics.find((f) => f.id === roll.fabricId);
    if (!fabric) throw new ApiValidationError(404, 'Fabric master not found.');

    const fromUnit =
      unitOverride === 'yards' || unitOverride === 'kg' || unitOverride === 'meters'
        ? unitOverride
        : roll.unit;
    const qtyInRollUnit = convertFabricQty(
      qty,
      fromUnit,
      roll.unit,
      fabric.gsm,
      fabric.widthInches
    );
    const wasteInRollUnit = convertFabricQty(
      wastageQty,
      fromUnit,
      roll.unit,
      fabric.gsm,
      fabric.widthInches
    );

    const prevQty = roll.remainingQty;
    let delta = 0;

    if (type === 'Partial Roll Cut' || type === 'Dispatch') {
      delta = -(qtyInRollUnit + wasteInRollUnit);
    } else if (type === 'Fabric Stock In') {
      delta = qtyInRollUnit;
    } else if (type === 'Audit Adjustment') {
      const sign = payload.direction === 'decrease' ? -1 : 1;
      delta = sign * qtyInRollUnit;
    } else {
      throw new ApiValidationError(400, `Unsupported movement type "${type}" for fabric roll.`);
    }

    const nextQty = Number((prevQty + delta).toFixed(2));
    if (nextQty < 0) {
      throw new ApiValidationError(
        400,
        `Insufficient roll balance on ${roll.rollBarcode}: available ${prevQty} ${roll.unit}, requested ${Math.abs(delta).toFixed(2)} ${roll.unit}.`
      );
    }

    roll.remainingQty = nextQty;
    roll.status = recomputeRollStatus(roll);

    const movement = {
      id: genId('sm'),
      itemType: 'fabric' as const,
      itemId: roll.fabricId,
      batchOrRollId: roll.id,
      barcode: roll.rollBarcode,
      userId: actorId,
      userName: actorName,
      type,
      qtyChange: Number(delta.toFixed(2)),
      wastageQty: wasteInRollUnit,
      previousQty: prevQty,
      newQty: nextQty,
      unit: roll.unit,
      referenceNo,
      notes:
        roll.status === 'Remnant'
          ? `${notes ? notes + ' · ' : ''}Short-length remnant flagged (${nextQty} ${roll.unit} remaining).`
          : notes,
      createdAt: new Date().toISOString(),
    };
    db.stockMovements.unshift(movement);
    return { movement, updatedRecord: roll };
  }
}

export function bulkImportMillPackingList(
  db: TextileDatabaseSnapshot,
  rows: Array<Record<string, unknown>>,
  actorName: string
) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new ApiValidationError(400, 'Import file contains no rows.');
  }
  const importedRolls: FabricRoll[] = [];
  const importedBatches: YarnBatch[] = [];

  for (const row of rows) {
    const mode = String(row.kind || row.type || '').toLowerCase();
    if (mode === 'yarn' || row.yarnCode || row.batchBarcode) {
      const { batch } = createYarnItemAndBatch(db, row, actorName);
      importedBatches.push(batch);
    } else {
      const { roll } = createFabricAndRoll(db, row, actorName);
      importedRolls.push(roll);
    }
  }
  return { importedRollsCount: importedRolls.length, importedYarnCount: importedBatches.length };
}

export function createSupplierEntry(
  db: TextileDatabaseSnapshot,
  payload: Record<string, unknown>
): Supplier {
  const name = String(payload.name || '').trim();
  const type = String(payload.type || 'Spinning Mill') as Supplier['type'];
  const contactPerson = String(payload.contactPerson || '').trim();
  const email = String(payload.email || '').trim();
  const phone = String(payload.phone || '').trim();
  const address = String(payload.address || '').trim();
  const leadTimeDays = Math.max(1, Number(payload.leadTimeDays || 7));

  if (!name || !contactPerson) {
    throw new ApiValidationError(400, 'Supplier Name and Contact Person are required.');
  }
  const supplier: Supplier = {
    id: genId('sup'),
    name,
    type,
    contactPerson,
    email,
    phone,
    address,
    leadTimeDays,
  };
  db.suppliers.unshift(supplier);
  return supplier;
}

export function createPurchaseOrderEntry(
  db: TextileDatabaseSnapshot,
  payload: Record<string, unknown>
): PurchaseOrder {
  const supplierId = String(payload.supplierId || '');
  const expectedDate = String(payload.expectedDate || '').trim();
  const notes = String(payload.notes || '').trim();
  const rawItems = Array.isArray(payload.items) ? payload.items : [];

  if (!supplierId || rawItems.length === 0) {
    throw new ApiValidationError(400, 'Supplier and at least one line item are required.');
  }

  const poId = genId('po');
  const poNumber = `PO-2026-${Math.floor(450 + Math.random() * 540)}`;
  const items = rawItems.map((it: Record<string, unknown>) => ({
    id: genId('poi'),
    purchaseOrderId: poId,
    itemType: (it.itemType === 'fabric' ? 'fabric' : 'yarn') as 'yarn' | 'fabric',
    itemId: String(it.itemId || ''),
    itemName: String(it.itemName || 'Textile Item'),
    orderedQty: Math.max(1, Number(it.orderedQty || 100)),
    receivedQty: 0,
    unit: String(it.unit || 'kg'),
    unitPrice: Math.max(0, Number(it.unitPrice || 0)),
  }));

  const po: PurchaseOrder = {
    id: poId,
    poNumber,
    supplierId,
    status: (payload.status as PoStatus) || 'Ordered',
    orderDate: new Date().toISOString(),
    expectedDate: expectedDate || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
    notes,
    items,
  };
  db.purchaseOrders.unshift(po);
  return po;
}

export function updatePurchaseOrderStatus(
  db: TextileDatabaseSnapshot,
  poId: string,
  status: PoStatus,
  actorName: string
): PurchaseOrder {
  const po = db.purchaseOrders.find((p) => p.id === poId);
  if (!po) throw new ApiValidationError(404, 'Purchase order not found.');

  po.status = status;
  if (status === 'Received') {
    for (const item of po.items) {
      const remaining = Math.max(0, item.orderedQty - item.receivedQty);
      if (remaining > 0) {
        item.receivedQty = item.orderedQty;
        if (item.itemType === 'yarn') {
          const yItem = db.yarnItems.find((y) => y.id === item.itemId);
          if (yItem) {
            createYarnItemAndBatch(
              db,
              {
                yarnCode: yItem.yarnCode,
                yarnType: yItem.yarnType,
                count: yItem.count,
                ply: yItem.ply,
                composition: yItem.composition,
                millBrand: yItem.millBrand,
                unit: 'kg',
                costPerUnit: yItem.costPerKg,
                reorderLevel: yItem.reorderLevelKg,
                batchBarcode: `YRN-${po.poNumber.slice(-3)}-${Math.floor(10 + Math.random() * 89)}`,
                lotNo: `LOT-${po.poNumber}`,
                numBags: Math.max(1, Math.round(remaining / 45.36)),
                conesPerBag: 24,
                netWeight: remaining,
                rackLocation: 'Y-RCV-01',
                supplierId: po.supplierId,
              },
              actorName
            );
          }
        }
      }
    }
  }
  return po;
}

export function hasProcessedClientTx(txId: string): boolean {
  return processedClientTxIds.has(txId);
}

export function markProcessedClientTx(txId: string) {
  processedClientTxIds.add(txId);
}

export function assertRole(role: UserRole, allowed: UserRole[]) {
  if (!allowed.includes(role)) {
    throw new ApiValidationError(
      403,
      `Role "${role}" does not have permission for this operation.`
    );
  }
}
