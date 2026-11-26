import mongoose, { Model } from 'mongoose';
import { env } from './env';
import { embeddedStore } from './embeddedStore';
import { MongooseModels } from '../models/mongooseSchemas';

let usingMongoDb = false;

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'embedded' }> {
  if (env.MONGODB_URI) {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
      });
      usingMongoDb = true;
      console.log('[DB] Connected to MongoDB via Mongoose');
      return { mode: 'mongodb' };
    } catch (err) {
      console.warn('[DB] MongoDB connection failed, falling back to persistent embedded store:', err);
    }
  }
  usingMongoDb = false;
  console.log('[DB] Running with persistent embedded document store (data/optivision-db.json)');
  return { mode: 'embedded' };
}

export function isMongoConnected(): boolean {
  return usingMongoDb;
}

function wrapModel<T extends Record<string, any> = any>(
  collectionName: string,
  mongooseModel: Model<any>
) {
  const emb = embeddedStore.collection<T>(collectionName);

  return {
    async find(
      query: Record<string, any> = {},
      options?: { sort?: Record<string, 1 | -1>; skip?: number; limit?: number }
    ): Promise<T[]> {
      if (usingMongoDb) {
        let q = mongooseModel.find(query).lean();
        if (options?.sort) q = q.sort(options.sort);
        if (options?.skip) q = q.skip(options.skip);
        if (options?.limit) q = q.limit(options.limit);
        const docs = await q.exec();
        return docs.map((d: any) => ({ ...d, _id: String(d._id) })) as T[];
      }
      return emb.find(query, options);
    },

    async findOne(query: Record<string, any> = {}): Promise<T | null> {
      if (usingMongoDb) {
        const doc: any = await mongooseModel.findOne(query).lean().exec();
        return doc ? ({ ...doc, _id: String(doc._id) } as T) : null;
      }
      return emb.findOne(query);
    },

    async findById(id: string): Promise<T | null> {
      if (usingMongoDb) {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        const doc: any = await mongooseModel.findById(id).lean().exec();
        return doc ? ({ ...doc, _id: String(doc._id) } as T) : null;
      }
      return emb.findById(id);
    },

    async countDocuments(query: Record<string, any> = {}): Promise<number> {
      if (usingMongoDb) {
        return mongooseModel.countDocuments(query).exec();
      }
      return emb.countDocuments(query);
    },

    async create(payload: any): Promise<T> {
      if (usingMongoDb) {
        const doc = await mongooseModel.create(payload);
        const obj: any = doc.toObject();
        return { ...obj, _id: String(obj._id) } as T;
      }
      return emb.create(payload);
    },

    async insertMany(payloads: any[]): Promise<T[]> {
      if (usingMongoDb) {
        const docs = await mongooseModel.insertMany(payloads);
        return docs.map((d: any) => {
          const obj = d.toObject();
          return { ...obj, _id: String(obj._id) };
        }) as T[];
      }
      return emb.insertMany(payloads);
    },

    async findByIdAndUpdate(
      id: string,
      update: Record<string, any>,
      opts: { new?: boolean } = { new: true }
    ): Promise<T | null> {
      if (usingMongoDb) {
        if (!mongoose.Types.ObjectId.isValid(id)) return null;
        const doc: any = await mongooseModel
          .findByIdAndUpdate(id, update, { new: opts.new ?? true })
          .lean()
          .exec();
        return doc ? ({ ...doc, _id: String(doc._id) } as T) : null;
      }
      return emb.findByIdAndUpdate(id, update, opts);
    },

    async updateMany(query: Record<string, any>, update: Record<string, any>): Promise<number> {
      if (usingMongoDb) {
        const res = await mongooseModel.updateMany(query, update).exec();
        return res.modifiedCount || 0;
      }
      return emb.updateMany(query, update);
    },

    async deleteOne(query: Record<string, any>): Promise<boolean> {
      if (usingMongoDb) {
        const res = await mongooseModel.deleteOne(query).exec();
        return (res.deletedCount || 0) > 0;
      }
      return emb.deleteOne(query);
    },

    async deleteMany(query: Record<string, any>): Promise<number> {
      if (usingMongoDb) {
        const res = await mongooseModel.deleteMany(query).exec();
        return res.deletedCount || 0;
      }
      return emb.deleteMany(query);
    },
  };
}

export const DB = {
  Instances: wrapModel('instances', MongooseModels.Instance),
  Users: wrapModel('users', MongooseModels.User),
  Stores: wrapModel('stores', MongooseModels.Store),
  Brands: wrapModel('brands', MongooseModels.Brand),
  Suppliers: wrapModel('suppliers', MongooseModels.Supplier),
  Products: wrapModel('products', MongooseModels.Product),
  StockMovements: wrapModel('stockMovements', MongooseModels.StockMovement),
  Clients: wrapModel('clients', MongooseModels.Client),
  Prescriptions: wrapModel('prescriptions', MongooseModels.Prescription),
  Sales: wrapModel('sales', MongooseModels.Sale),
  Orders: wrapModel('orders', MongooseModels.Order),
  Repairs: wrapModel('repairs', MongooseModels.Repair),
  Appointments: wrapModel('appointments', MongooseModels.Appointment),
  Purchases: wrapModel('purchases', MongooseModels.Purchase),
  Expenses: wrapModel('expenses', MongooseModels.Expense),
  CashSessions: wrapModel('cashSessions', MongooseModels.CashSession),
  Invoices: wrapModel('invoices', MongooseModels.Invoice),
  Promotions: wrapModel('promotions', MongooseModels.Promotion),
  Notifications: wrapModel('notifications', MongooseModels.Notification),
  AuditLogs: wrapModel('auditLogs', MongooseModels.AuditLog),
  AppSettings: wrapModel('appSettings', MongooseModels.AppSettings),
};

export async function withTransaction<T>(fn: () => Promise<T>): Promise<T> {
  if (usingMongoDb) {
    try {
      const session = await mongoose.startSession();
      let result!: T;
      await session.withTransaction(async () => {
        result = await fn();
      });
      await session.endSession();
      return result;
    } catch {
      return fn();
    }
  }
  const snap = embeddedStore.snapshot();
  try {
    return await fn();
  } catch (err) {
    embeddedStore.restore(snap);
    throw err;
  }
}
