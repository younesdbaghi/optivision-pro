import mongoose, { Schema } from 'mongoose';

const InstanceSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    companyName: { type: String, required: true },
    contactName: { type: String, required: true },
    phone: { type: String, required: true },
    whatsapp: { type: String, default: '' },
    email: { type: String, required: true },
    city: { type: String, default: '' },
    address: { type: String, default: '' },
    mode: { type: String, enum: ['TEST', 'OFFICIAL'], default: 'TEST' },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED', 'EXPIRED'], default: 'ACTIVE' },
    expiresAt: { type: String, default: null },
    unlockedAt: { type: String, default: null },
    ownerUserId: { type: String, default: '' },
    ownerLogin: { type: String, required: true },
    encryptedOwnerPassword: { type: String, required: true },
    notes: { type: String, default: '' },
    hasDemoData: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const UserSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeIds: [{ type: String }],
    defaultStoreId: { type: String, default: '' },
    username: { type: String, required: true, index: true },
    email: { type: String, required: true, index: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true },
    phone: { type: String, default: '' },
    role: {
      type: String,
      enum: [
        'SUPER_ADMIN',
        'OWNER',
        'ADMIN',
        'STORE_MANAGER',
        'OPTICIAN',
        'SALESPERSON',
        'TECHNICIAN',
        'ACCOUNTANT',
      ],
      required: true,
    },
    permissions: { type: Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: String, default: null },
    salesCount: { type: Number, default: 0 },
    salesTotal: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const StoreSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    code: { type: String, required: true },
    city: { type: String, default: '' },
    address: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    managerName: { type: String, default: '' },
    isMain: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const BrandSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    country: { type: String, default: '' },
    segment: { type: String, default: 'Standard' },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const SupplierSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    company: { type: String, required: true },
    contactName: { type: String, default: '' },
    phone: { type: String, required: true },
    whatsapp: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    taxId: { type: String, default: '' },
    paymentTerms: { type: String, default: '30 jours' },
    balanceDue: { type: Number, default: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const ProductSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    sku: { type: String, required: true, index: true },
    barcode: { type: String, default: '', index: true },
    category: {
      type: String,
      enum: [
        'MONTURES_OPTIQUES',
        'LUNETTES_SOLEIL',
        'VERRES_OPTIQUES',
        'LENTILLES',
        'ACCESSOIRES',
        'SERVICES',
      ],
      required: true,
    },
    subCategory: { type: String, default: '' },
    brand: { type: String, default: '' },
    model: { type: String, default: '' },
    description: { type: String, default: '' },
    purchasePrice: { type: Number, required: true, default: 0 },
    sellingPrice: { type: Number, required: true, default: 0 },
    margin: { type: Number, default: 0 },
    quantity: { type: Number, required: true, default: 0 },
    minThreshold: { type: Number, default: 3 },
    supplierId: { type: String, default: '' },
    supplierName: { type: String, default: '' },
    color: { type: String, default: '' },
    material: { type: String, default: '' },
    shape: { type: String, default: '' },
    gender: { type: String, default: 'Unisexe' },
    size: { type: String, default: '' },
    images: [{ type: String }],
    status: { type: String, enum: ['ACTIF', 'INACTIF', 'ARCHIVE'], default: 'ACTIF' },
    frameSpecs: {
      lensWidth: Number,
      lensHeight: Number,
      bridgeWidth: Number,
      templeLength: Number,
      frameType: String,
      frameMaterial: String,
    },
    lensSpecs: {
      lensType: String,
      index: String,
      coating: String,
      sphere: String,
      cylinder: String,
      addition: String,
      diameter: String,
    },
    editHistory: [{ type: Schema.Types.Mixed }],
  },
  { timestamps: true }
);

const StockMovementSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    targetStoreId: { type: String, default: '' },
    productId: { type: String, required: true, index: true },
    productName: { type: String, required: true },
    sku: { type: String, default: '' },
    type: {
      type: String,
      enum: ['ENTREE', 'SORTIE', 'AJUSTEMENT', 'TRANSFERT', 'INVENTAIRE', 'ENDOMMAGE', 'VENTE', 'ACHAT'],
      required: true,
    },
    quantityDelta: { type: Number, required: true },
    previousQty: { type: Number, required: true },
    newQty: { type: Number, required: true },
    lotNumber: { type: String, default: '' },
    reason: { type: String, default: '' },
    referenceId: { type: String, default: '' },
    idempotencyKey: { type: String, default: '' },
    performedBy: { type: String, default: '' },
  },
  { timestamps: true }
);

const ClientSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    phone: { type: String, required: true },
    whatsapp: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    birthDate: { type: String, default: '' },
    gender: { type: String, default: '' },
    notes: { type: String, default: '' },
    totalSpent: { type: Number, default: 0 },
    lastVisitAt: { type: String, default: null },
    consentMarketing: { type: Boolean, default: false },
    consentHealthData: { type: Boolean, default: true },
    interactions: [{ type: Schema.Types.Mixed }],
  },
  { timestamps: true }
);

const PrescriptionSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    clientId: { type: String, required: true, index: true },
    clientName: { type: String, required: true },
    prescriptionDate: { type: String, required: true },
    validityDate: { type: String, default: '' },
    od: {
      sphere: { type: String, default: '0.00' },
      cylinder: { type: String, default: '0.00' },
      axis: { type: String, default: '0°' },
      addition: { type: String, default: '' },
      pupillaryDistance: { type: String, default: '' },
      mountingHeight: { type: String, default: '' },
    },
    og: {
      sphere: { type: String, default: '0.00' },
      cylinder: { type: String, default: '0.00' },
      axis: { type: String, default: '0°' },
      addition: { type: String, default: '' },
      pupillaryDistance: { type: String, default: '' },
      mountingHeight: { type: String, default: '' },
    },
    correctionType: { type: String, default: 'Unifocaux' },
    recommendedLensType: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true }
);

const SaleSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    saleNumber: { type: String, required: true },
    clientId: { type: String, default: '' },
    clientName: { type: String, default: 'Client Comptoir' },
    clientPhone: { type: String, default: '' },
    items: [{ type: Schema.Types.Mixed }],
    subtotal: { type: Number, required: true },
    discountType: { type: String, enum: ['PERCENT', 'FIXED'], default: 'FIXED' },
    discountValue: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    taxRate: { type: Number, default: 20 },
    taxAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paidAmount: { type: Number, required: true },
    remainingAmount: { type: Number, default: 0 },
    payments: [{ type: Schema.Types.Mixed }],
    paymentMethod: { type: String, default: 'ESPECES' },
    status: { type: String, enum: ['PAYEE', 'PARTIELLE', 'ANNULEE', 'RETOURNEE'], default: 'PAYEE' },
    employeeId: { type: String, default: '' },
    employeeName: { type: String, default: '' },
    notes: { type: String, default: '' },
    saleDate: { type: String, required: true },
  },
  { timestamps: true }
);

const OrderSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    orderNumber: { type: String, required: true },
    clientId: { type: String, required: true },
    clientName: { type: String, required: true },
    clientPhone: { type: String, default: '' },
    prescriptionId: { type: String, default: '' },
    frameName: { type: String, default: '' },
    lensesDescription: { type: String, default: '' },
    items: [{ type: Schema.Types.Mixed }],
    totalPrice: { type: Number, required: true },
    deposit: { type: Number, default: 0 },
    remainingAmount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: [
        'NOUVELLE',
        'ATTENTE_VALIDATION',
        'ACOMPTE_RECU',
        'COMMANDE_FOURNISSEUR',
        'EN_FABRICATION',
        'EN_MONTAGE',
        'PRETE',
        'CLIENT_INFORME',
        'LIVREE',
        'ANNULEE',
      ],
      default: 'NOUVELLE',
    },
    orderDate: { type: String, required: true },
    estimatedDate: { type: String, default: '' },
    deliveryDate: { type: String, default: '' },
    employeeId: { type: String, default: '' },
    employeeName: { type: String, default: '' },
    notes: { type: String, default: '' },
    timeline: [{ type: Schema.Types.Mixed }],
  },
  { timestamps: true }
);

const RepairSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    repairNumber: { type: String, required: true },
    clientId: { type: String, default: '' },
    clientName: { type: String, required: true },
    clientPhone: { type: String, default: '' },
    productName: { type: String, required: true },
    workType: { type: String, required: true },
    issueDescription: { type: String, required: true },
    beforePhotos: [{ type: String }],
    afterPhotos: [{ type: String }],
    cost: { type: Number, default: 0 },
    technicianName: { type: String, default: '' },
    receivedDate: { type: String, required: true },
    estimatedDate: { type: String, default: '' },
    completedDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['RECU', 'A_DIAGNOSTIQUER', 'EN_COURS', 'ATTENTE_PIECE', 'TERMINE', 'LIVRE'],
      default: 'RECU',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const AppointmentSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    clientId: { type: String, default: '' },
    clientName: { type: String, required: true },
    phone: { type: String, required: true },
    date: { type: String, required: true },
    time: { type: String, required: true },
    durationMinutes: { type: Number, default: 30 },
    type: { type: String, required: true },
    employeeName: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PLANIFIE', 'CONFIRME', 'TERMINE', 'ANNULE', 'ABSENT'],
      default: 'PLANIFIE',
    },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const PurchaseSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    poNumber: { type: String, required: true },
    supplierId: { type: String, required: true },
    supplierName: { type: String, required: true },
    items: [{ type: Schema.Types.Mixed }],
    totalAmount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['BROUILLON', 'COMMANDE', 'RECEPTIONNE', 'PAYEE', 'ANNULEE'],
      default: 'COMMANDE',
    },
    orderDate: { type: String, required: true },
    receivedDate: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const ExpenseSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    category: { type: String, required: true },
    label: { type: String, required: true },
    amount: { type: Number, required: true },
    date: { type: String, required: true },
    paymentMethod: { type: String, default: 'VIREMENT' },
    notes: { type: String, default: '' },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true }
);

const CashSessionSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    openedAt: { type: String, required: true },
    closedAt: { type: String, default: null },
    openedBy: { type: String, required: true },
    closedBy: { type: String, default: '' },
    openingBalance: { type: Number, default: 0 },
    expectedBalance: { type: Number, default: 0 },
    closingBalance: { type: Number, default: null },
    status: { type: String, enum: ['OUVERTE', 'FERMEE'], default: 'OUVERTE' },
    transactions: [{ type: Schema.Types.Mixed }],
  },
  { timestamps: true }
);

const InvoiceSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, required: true },
    number: { type: String, required: true },
    docType: { type: String, enum: ['FACTURE', 'DEVIS', 'AVOIR'], default: 'FACTURE' },
    saleId: { type: String, default: '' },
    clientId: { type: String, default: '' },
    clientName: { type: String, required: true },
    clientPhone: { type: String, default: '' },
    items: [{ type: Schema.Types.Mixed }],
    subtotal: { type: Number, required: true },
    taxAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    status: { type: String, enum: ['PAYEE', 'PARTIELLE', 'IMPAYEE', 'BROUILLON', 'ACCEPTE'], default: 'IMPAYEE' },
    issueDate: { type: String, required: true },
    dueDate: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const PromotionSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    code: { type: String, default: '' },
    discountType: { type: String, enum: ['PERCENT', 'FIXED'], default: 'PERCENT' },
    discountValue: { type: Number, required: true },
    category: { type: String, default: 'TOUTES' },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const NotificationSchema = new Schema(
  {
    instanceId: { type: String, required: true, index: true },
    storeId: { type: String, default: '' },
    category: {
      type: String,
      enum: ['STOCK', 'COMMANDE', 'RDV', 'FACTURE', 'ATELIER', 'SECURITE'],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    severity: { type: String, enum: ['INFO', 'WARNING', 'CRITICAL'], default: 'INFO' },
    isRead: { type: Boolean, default: false },
    link: { type: String, default: '' },
  },
  { timestamps: true }
);

const AuditLogSchema = new Schema(
  {
    instanceId: { type: String, default: 'GLOBAL', index: true },
    instanceName: { type: String, default: '' },
    actorId: { type: String, default: '' },
    actorName: { type: String, required: true },
    actorRole: { type: String, default: '' },
    action: { type: String, required: true, index: true },
    resource: { type: String, required: true },
    resourceId: { type: String, default: '' },
    status: { type: String, enum: ['SUCCESS', 'DENIED', 'WARNING'], default: 'SUCCESS' },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    details: { type: String, default: '' },
  },
  { timestamps: true }
);

const AppSettingsSchema = new Schema(
  {
    instanceId: { type: String, required: true, unique: true },
    companyName: { type: String, default: 'OptiVision Pro' },
    address: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    currency: { type: String, enum: ['MAD', 'EUR', 'USD', 'CHF', 'GBP'], default: 'MAD' },
    taxRate: { type: Number, default: 20 },
    invoicePrefix: { type: String, default: 'FAC' },
    quotePrefix: { type: String, default: 'DEV' },
    lowStockDefaultThreshold: { type: Number, default: 3 },
    language: { type: String, enum: ['fr', 'ar', 'en'], default: 'fr' },
    whatsappTemplates: {
      orderReady: {
        type: String,
        default:
          'Bonjour {client}, vos lunettes (commande {orderNumber}) sont prêtes chez {store}. Vous pouvez passer les récupérer aux horaires d’ouverture.',
      },
      appointmentReminder: {
        type: String,
        default:
          'Bonjour {client}, rappel de votre rendez-vous ({type}) le {date} à {time} chez {store}. À très bientôt !',
      },
      orderDelay: {
        type: String,
        default:
          'Bonjour {client}, votre commande {orderNumber} nécessite un délai supplémentaire de fabrication. Nous vous tiendrons informé(e) dès réception.',
      },
      orderSummary: {
        type: String,
        default:
          'Bonjour {client}, récapitulatif de votre commande {orderNumber} chez {store} : Total {total}, Acompte {deposit}, Reste à payer {remaining}.',
      },
    },
    paymentMethods: [{ type: String }],
  },
  { timestamps: true }
);

export const MongooseModels = {
  Instance: mongoose.models.Instance || mongoose.model('Instance', InstanceSchema),
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  Store: mongoose.models.Store || mongoose.model('Store', StoreSchema),
  Brand: mongoose.models.Brand || mongoose.model('Brand', BrandSchema),
  Supplier: mongoose.models.Supplier || mongoose.model('Supplier', SupplierSchema),
  Product: mongoose.models.Product || mongoose.model('Product', ProductSchema),
  StockMovement:
    mongoose.models.StockMovement || mongoose.model('StockMovement', StockMovementSchema),
  Client: mongoose.models.Client || mongoose.model('Client', ClientSchema),
  Prescription:
    mongoose.models.Prescription || mongoose.model('Prescription', PrescriptionSchema),
  Sale: mongoose.models.Sale || mongoose.model('Sale', SaleSchema),
  Order: mongoose.models.Order || mongoose.model('Order', OrderSchema),
  Repair: mongoose.models.Repair || mongoose.model('Repair', RepairSchema),
  Appointment:
    mongoose.models.Appointment || mongoose.model('Appointment', AppointmentSchema),
  Purchase: mongoose.models.Purchase || mongoose.model('Purchase', PurchaseSchema),
  Expense: mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema),
  CashSession: mongoose.models.CashSession || mongoose.model('CashSession', CashSessionSchema),
  Invoice: mongoose.models.Invoice || mongoose.model('Invoice', InvoiceSchema),
  Promotion: mongoose.models.Promotion || mongoose.model('Promotion', PromotionSchema),
  Notification:
    mongoose.models.Notification || mongoose.model('Notification', NotificationSchema),
  AuditLog: mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema),
  AppSettings: mongoose.models.AppSettings || mongoose.model('AppSettings', AppSettingsSchema),
};
