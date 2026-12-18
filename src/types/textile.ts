export type UserRole = 'Admin' | 'Dye-House Supervisor' | 'Warehouse Staff';

export type YarnType =
  | 'Carded'
  | 'Combed'
  | 'Open-End'
  | 'Compact'
  | 'Lycra'
  | 'Polyester';

export type FabricCategory =
  | 'Greige'
  | 'Dyed'
  | 'Printed'
  | 'Yarn-Dyed'
  | 'Finished';

export type DyeStage =
  | 'Greige'
  | 'Scouring/Bleaching'
  | 'Dyeing'
  | 'Washing/Drying'
  | 'Stentering/Finishing'
  | 'Quality Check'
  | 'Ready for Dispatch';

export const DYE_STAGES: DyeStage[] = [
  'Greige',
  'Scouring/Bleaching',
  'Dyeing',
  'Washing/Drying',
  'Stentering/Finishing',
  'Quality Check',
  'Ready for Dispatch',
];

export type QcStatus = 'Pending' | 'Pass' | 'Re-dye' | 'Reject';
export type BatchOrRollStatus =
  | 'In Stock'
  | 'Low Stock'
  | 'In Process'
  | 'Reserved'
  | 'Remnant'
  | 'Rejected'
  | 'Out of Stock';

export type SupplierType = 'Spinning Mill' | 'Dye House' | 'Weaver' | 'Merchant';

export type MovementType =
  | 'Yarn Receipt'
  | 'Yarn Issue'
  | 'Yarn Return'
  | 'Fabric Stock In'
  | 'Partial Roll Cut'
  | 'Dispatch'
  | 'Audit Adjustment';

export type PoStatus = 'Draft' | 'Ordered' | 'Partially Received' | 'Received';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  biometricEnrolled: boolean;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  type: SupplierType;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  leadTimeDays: number;
}

export interface YarnItem {
  id: string;
  yarnCode: string;
  yarnType: YarnType;
  count: string;
  ply: number;
  composition: string;
  millBrand: string;
  unit: 'kg' | 'lbs';
  costPerKg: number;
  reorderLevelKg: number;
}

export interface YarnBatch {
  id: string;
  batchBarcode: string;
  yarnItemId: string;
  supplierId: string;
  lotNo: string;
  numBags: number;
  conesPerBag: number;
  remainingCones: number;
  netWeightKg: number;
  rackLocation: string;
  status: BatchOrRollStatus;
  receivedDate: string;
}

export interface Fabric {
  id: string;
  qualityCode: string;
  name: string;
  category: FabricCategory;
  composition: string;
  gsm: number;
  widthInches: number;
  primaryUnit: 'meters' | 'yards' | 'kg';
  costPerUnit: number;
  sellingPrice: number;
  reorderLevel: number;
  imageUrl: string;
}

export interface FabricRoll {
  id: string;
  rollBarcode: string;
  fabricId: string;
  supplierId: string;
  dyeBatchId: string | null;
  colorName: string;
  shadeHex: string;
  dyeLot: string;
  initialQty: number;
  remainingQty: number;
  unit: 'meters' | 'yards' | 'kg';
  rackLocation: string;
  status: BatchOrRollStatus;
  receivedDate: string;
  landedCostPerUnit?: number;
}

export interface DyeBatch {
  id: string;
  batchCode: string;
  fabricId: string;
  dyeHouseId: string;
  targetShade: string;
  shadeHex: string;
  labDipRef: string;
  currentStage: DyeStage;
  machineNo: string;
  inputQty: number;
  outputQty: number;
  unit: 'meters' | 'kg';
  shrinkagePct: number;
  totalProcessingCost: number;
  landedCostPerUnit: number;
  qcStatus: QcStatus;
  startedAt: string;
  completedAt: string | null;
  defectNotes?: string;
  defectPhotoUrl?: string;
}

export interface DyeStageLog {
  id: string;
  dyeBatchId: string;
  stageName: DyeStage;
  inputQty: number;
  outputQty: number;
  lossQty: number;
  shrinkagePct: number;
  processingCost: number;
  qcResult: QcStatus;
  operatorName: string;
  machineNo: string;
  notes: string;
  updatedBy: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  itemType: 'yarn' | 'fabric';
  itemId: string;
  batchOrRollId: string;
  barcode: string;
  userId: string;
  userName: string;
  type: MovementType;
  qtyChange: number;
  wastageQty: number;
  previousQty: number;
  newQty: number;
  unit: string;
  referenceNo: string;
  notes: string;
  createdAt: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchaseOrderId: string;
  itemType: 'yarn' | 'fabric';
  itemId: string;
  itemName: string;
  orderedQty: number;
  receivedQty: number;
  unit: string;
  unitPrice: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  status: PoStatus;
  orderDate: string;
  expectedDate: string;
  notes: string;
  items: PurchaseOrderItem[];
}

export interface DeviceToken {
  id: string;
  userId: string;
  token: string;
  platform: 'ios' | 'android' | 'windows';
  updatedAt: string;
}

export interface PushAlert {
  id: string;
  severity: 'warning' | 'critical' | 'info';
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface TextileDatabaseSnapshot {
  users: UserAccount[];
  suppliers: Supplier[];
  yarnItems: YarnItem[];
  yarnBatches: YarnBatch[];
  fabrics: Fabric[];
  fabricRolls: FabricRoll[];
  dyeBatches: DyeBatch[];
  dyeStageLogs: DyeStageLog[];
  stockMovements: StockMovement[];
  purchaseOrders: PurchaseOrder[];
  deviceTokens: DeviceToken[];
  alerts: PushAlert[];
  lastUpdated: string;
}

export interface OfflineQueuedAction {
  clientTxId: string;
  endpoint: string;
  method: 'POST' | 'PATCH';
  payload: Record<string, unknown>;
  label: string;
  createdAt: string;
  role: UserRole;
}

export type DesktopNavSection =
  | 'dashboard'
  | 'yarn'
  | 'fabrics'
  | 'pipeline'
  | 'dyelots'
  | 'movements'
  | 'suppliers'
  | 'purchase-orders'
  | 'dispatch'
  | 'reports'
  | 'settings';
