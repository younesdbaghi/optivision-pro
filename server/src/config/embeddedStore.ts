import fs from 'fs';
import path from 'path';
import { generateObjectId } from '../utils/crypto';

export type DocRecord = Record<string, any> & {
  _id: string;
  createdAt?: string;
  updatedAt?: string;
};

type DbState = Record<string, DocRecord[]>;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'optivision-db.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function getValueByPath(obj: any, keyPath: string): any {
  const parts = keyPath.split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur == null) return undefined;
    cur = cur[part];
  }
  return cur;
}

function matchesCondition(value: any, condition: any): boolean {
  if (
    condition !== null &&
    typeof condition === 'object' &&
    !(condition instanceof RegExp) &&
    !(condition instanceof Date) &&
    !Array.isArray(condition)
  ) {
    const ops = Object.keys(condition);
    const hasOps = ops.some((k) => k.startsWith('$'));
    if (hasOps) {
      for (const op of ops) {
        const target = condition[op];
        switch (op) {
          case '$eq':
            if (value !== target) return false;
            break;
          case '$ne':
            if (value === target) return false;
            break;
          case '$gt':
            if (!(value > target)) return false;
            break;
          case '$gte':
            if (!(value >= target)) return false;
            break;
          case '$lt':
            if (!(value < target)) return false;
            break;
          case '$lte':
            if (!(value <= target)) return false;
            break;
          case '$in':
            if (!Array.isArray(target) || !target.includes(value)) return false;
            break;
          case '$nin':
            if (Array.isArray(target) && target.includes(value)) return false;
            break;
          case '$regex': {
            const flags = condition.$options || 'i';
            const regex = target instanceof RegExp ? target : new RegExp(target, flags);
            if (typeof value !== 'string' || !regex.test(value)) return false;
            break;
          }
          case '$options':
            break;
          case '$exists':
            if (target && value === undefined) return false;
            if (!target && value !== undefined) return false;
            break;
          default:
            break;
        }
      }
      return true;
    }
  }
  if (condition instanceof RegExp) {
    return typeof value === 'string' && condition.test(value);
  }
  return value === condition;
}

function matchesQuery(doc: any, query: Record<string, any> = {}): boolean {
  for (const [key, cond] of Object.entries(query)) {
    if (cond === undefined) continue;
    if (key === '$or' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesQuery(doc, sub))) return false;
    } else if (key === '$and' && Array.isArray(cond)) {
      if (!cond.every((sub) => matchesQuery(doc, sub))) return false;
    } else {
      const val = getValueByPath(doc, key);
      if (Array.isArray(val) && !Array.isArray(cond) && typeof cond !== 'object') {
        if (!val.includes(cond)) return false;
      } else if (!matchesCondition(val, cond)) {
        return false;
      }
    }
  }
  return true;
}

export class EmbeddedStore {
  private state: DbState = {};

  constructor() {
    this.load();
  }

  private load() {
    ensureDataDir();
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        this.state = JSON.parse(raw);
      } catch {
        this.state = {};
      }
    }
  }

  private persist() {
    ensureDataDir();
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  }

  public snapshot(): DbState {
    return deepClone(this.state);
  }

  public restore(snap: DbState) {
    this.state = snap;
    this.persist();
  }

  private getCol(name: string): DocRecord[] {
    if (!this.state[name]) {
      this.state[name] = [];
    }
    return this.state[name];
  }

  public collection<T extends Record<string, any> = DocRecord>(name: string) {
    const store = this;
    return {
      async find(
        query: Record<string, any> = {},
        options?: { sort?: Record<string, 1 | -1>; skip?: number; limit?: number }
      ): Promise<T[]> {
        let items = store.getCol(name).filter((d) => matchesQuery(d, query));
        if (options?.sort) {
          const entries = Object.entries(options.sort);
          items = [...items].sort((a, b) => {
            for (const [k, dir] of entries) {
              const av = getValueByPath(a, k);
              const bv = getValueByPath(b, k);
              if (av === bv) continue;
              if (av == null) return 1;
              if (bv == null) return -1;
              return av > bv ? dir : -dir;
            }
            return 0;
          });
        }
        const skip = options?.skip || 0;
        const limit = options?.limit;
        if (limit !== undefined) {
          items = items.slice(skip, skip + limit);
        } else if (skip > 0) {
          items = items.slice(skip);
        }
        return deepClone(items) as T[];
      },

      async findOne(query: Record<string, any> = {}): Promise<T | null> {
        const found = store.getCol(name).find((d) => matchesQuery(d, query));
        return found ? (deepClone(found) as T) : null;
      },

      async findById(id: string): Promise<T | null> {
        const found = store.getCol(name).find((d) => d._id === id);
        return found ? (deepClone(found) as T) : null;
      },

      async countDocuments(query: Record<string, any> = {}): Promise<number> {
        return store.getCol(name).filter((d) => matchesQuery(d, query)).length;
      },

      async create(payload: Omit<T, '_id'> & { _id?: string }): Promise<T> {
        const now = new Date().toISOString();
        const doc: DocRecord = {
          ...deepClone(payload),
          _id: payload._id || generateObjectId(),
          createdAt: payload.createdAt || now,
          updatedAt: payload.updatedAt || now,
        };
        store.getCol(name).push(doc);
        store.persist();
        return deepClone(doc) as T;
      },

      async insertMany(payloads: Array<Omit<T, '_id'> & { _id?: string }>): Promise<T[]> {
        const now = new Date().toISOString();
        const created: DocRecord[] = payloads.map((p) => ({
          ...deepClone(p),
          _id: p._id || generateObjectId(),
          createdAt: p.createdAt || now,
          updatedAt: p.updatedAt || now,
        }));
        store.getCol(name).push(...created);
        store.persist();
        return deepClone(created) as T[];
      },

      async findByIdAndUpdate(
        id: string,
        update: Record<string, any>,
        _opts?: { new?: boolean }
      ): Promise<T | null> {
        const col = store.getCol(name);
        const idx = col.findIndex((d) => d._id === id);
        if (idx === -1) return null;
        const current = col[idx];
        const next = applyUpdate(current, update);
        next.updatedAt = new Date().toISOString();
        col[idx] = next;
        store.persist();
        return deepClone(next) as T;
      },

      async updateMany(query: Record<string, any>, update: Record<string, any>): Promise<number> {
        const col = store.getCol(name);
        let count = 0;
        const now = new Date().toISOString();
        for (let i = 0; i < col.length; i++) {
          if (matchesQuery(col[i], query)) {
            col[i] = applyUpdate(col[i], update);
            col[i].updatedAt = now;
            count++;
          }
        }
        if (count > 0) store.persist();
        return count;
      },

      async deleteOne(query: Record<string, any>): Promise<boolean> {
        const col = store.getCol(name);
        const idx = col.findIndex((d) => matchesQuery(d, query));
        if (idx === -1) return false;
        col.splice(idx, 1);
        store.persist();
        return true;
      },

      async deleteMany(query: Record<string, any>): Promise<number> {
        const col = store.getCol(name);
        const before = col.length;
        store.state[name] = col.filter((d) => !matchesQuery(d, query));
        const deleted = before - store.state[name].length;
        if (deleted > 0) store.persist();
        return deleted;
      },
    };
  }
}

function applyUpdate(doc: DocRecord, update: Record<string, any>): DocRecord {
  const next = deepClone(doc);
  if (update.$set || update.$inc || update.$push) {
    if (update.$set) {
      for (const [k, v] of Object.entries(update.$set)) {
        setNested(next, k, v);
      }
    }
    if (update.$inc) {
      for (const [k, v] of Object.entries(update.$inc)) {
        const prev = Number(getValueByPath(next, k) || 0);
        setNested(next, k, prev + Number(v));
      }
    }
    if (update.$push) {
      for (const [k, v] of Object.entries(update.$push)) {
        const arr = getValueByPath(next, k);
        if (Array.isArray(arr)) {
          arr.push(v);
        } else {
          setNested(next, k, [v]);
        }
      }
    }
  } else {
    for (const [k, v] of Object.entries(update)) {
      if (k !== '_id') {
        next[k] = deepClone(v);
      }
    }
  }
  return next;
}

function setNested(obj: any, keyPath: string, val: any) {
  const parts = keyPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur[parts[i]] == null || typeof cur[parts[i]] !== 'object') {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = deepClone(val);
}

export const embeddedStore = new EmbeddedStore();
