/**
 * Minimal in-memory stand-in for PrismaClient, covering the query shapes the services use
 * (equality, in/not/gte/gt/lt/lte, orderBy, skip/take, count, createMany, updateMany, $transaction).
 * It evaluates `where` filters for real, so tenant-isolation tests exercise the services' actual filters.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

let seq = 0;
const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !(v instanceof Date) && !Array.isArray(v);
const norm = (v: unknown) => (v instanceof Date ? v.getTime() : v);

function matchValue(actual: unknown, cond: unknown): boolean {
  if (cond === null) return actual === null || actual === undefined;
  if (!isPlainObject(cond)) return norm(actual) === norm(cond);
  for (const [op, v] of Object.entries(cond)) {
    const a = norm(actual) as number;
    const b = norm(v) as number;
    switch (op) {
      case 'equals': if (!matchValue(actual, v)) return false; break;
      case 'in': if (!(v as unknown[]).map(norm).includes(a)) return false; break;
      case 'notIn': if ((v as unknown[]).map(norm).includes(a)) return false; break;
      case 'not': if (matchValue(actual, v)) return false; break;
      case 'gte': if (!(actual != null && a >= b)) return false; break;
      case 'gt': if (!(actual != null && a > b)) return false; break;
      case 'lte': if (!(actual != null && a <= b)) return false; break;
      case 'lt': if (!(actual != null && a < b)) return false; break;
      case 'contains': if (!String(actual ?? '').includes(String(v))) return false; break;
      default: throw new Error(`fake-prisma: unsupported operator ${op}`);
    }
  }
  return true;
}

export function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([k, cond]) => {
    if (k === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (k === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (cond === undefined) return true;
    return matchValue(row[k], cond);
  });
}

interface FindArgs { where?: Where; orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[]; skip?: number; take?: number }

export class FakeModel {
  rows: Row[] = [];

  private withDefaults(data: Row): Row {
    const now = new Date();
    return { id: `id_${++seq}`, createdAt: now, updatedAt: now, ...data };
  }

  async findMany(args: FindArgs = {}): Promise<Row[]> {
    let out = this.rows.filter((r) => matches(r, args.where));
    const orders = args.orderBy ? (Array.isArray(args.orderBy) ? args.orderBy : [args.orderBy]) : [];
    if (orders.length) {
      out = [...out].sort((x, y) => {
        for (const o of orders) {
          const [k, dir] = Object.entries(o)[0];
          const a = norm(x[k]) as number;
          const b = norm(y[k]) as number;
          if (a === b) continue;
          return (a < b ? -1 : 1) * (dir === 'desc' ? -1 : 1);
        }
        return 0;
      });
    }
    out = out.slice(args.skip ?? 0, args.take !== undefined ? (args.skip ?? 0) + args.take : undefined);
    return out.map((r) => ({ ...r }));
  }

  async findFirst(args: FindArgs = {}): Promise<Row | null> {
    return (await this.findMany({ ...args, take: 1 }))[0] ?? null;
  }

  async findUnique(args: { where: Where }): Promise<Row | null> {
    return this.findFirst({ where: args.where });
  }

  async count(args: { where?: Where } = {}): Promise<number> {
    return this.rows.filter((r) => matches(r, args.where)).length;
  }

  async create(args: { data: Row }): Promise<Row> {
    const row = this.withDefaults(args.data);
    this.rows.push(row);
    return { ...row };
  }

  async createMany(args: { data: Row[] }): Promise<{ count: number }> {
    for (const d of args.data) this.rows.push(this.withDefaults(d));
    return { count: args.data.length };
  }

  private apply(row: Row, data: Row): void {
    for (const [k, v] of Object.entries(data)) {
      if (isPlainObject(v) && 'increment' in v) row[k] = (row[k] as number) + (v.increment as number);
      else if (v !== undefined) row[k] = v;
    }
  }

  async update(args: { where: Where; data: Row }): Promise<Row> {
    const row = this.rows.find((r) => matches(r, args.where));
    if (!row) throw new Error('fake-prisma: record to update not found');
    this.apply(row, args.data);
    return { ...row };
  }

  async updateMany(args: { where?: Where; data: Row }): Promise<{ count: number }> {
    const hits = this.rows.filter((r) => matches(r, args.where));
    for (const r of hits) this.apply(r, args.data);
    return { count: hits.length };
  }

  async deleteMany(args: { where?: Where } = {}): Promise<{ count: number }> {
    const before = this.rows.length;
    this.rows = this.rows.filter((r) => !matches(r, args.where));
    return { count: before - this.rows.length };
  }
}

export type FakePrisma = Record<string, FakeModel> & {
  $transaction: <T>(arg: ((tx: FakePrisma) => Promise<T>) | Promise<unknown>[], opts?: { isolationLevel?: string }) => Promise<T | unknown[]>;
};

/**
 * Note: no rollback — tests assert on the guard behaviour, not on partial writes.
 * Serializable interactive transactions run one at a time (a stand-in for Postgres' serializable isolation).
 */
export function createFakePrisma(): FakePrisma {
  const models: Record<string, FakeModel> = {};
  let serial: Promise<unknown> = Promise.resolve();
  const proxy: FakePrisma = new Proxy({} as FakePrisma, {
    get(_t, prop: string | symbol) {
      if (typeof prop !== 'string') return undefined;
      if (prop === '$transaction') {
        return (arg: ((tx: FakePrisma) => Promise<unknown>) | Promise<unknown>[], opts?: { isolationLevel?: string }) => {
          if (typeof arg !== 'function') return Promise.all(arg);
          if (opts?.isolationLevel !== 'Serializable') return arg(proxy);
          const run = serial.then(() => arg(proxy));
          serial = run.catch(() => undefined);
          return run;
        };
      }
      if (prop === 'then') return undefined;
      models[prop] ??= new FakeModel();
      return models[prop];
    },
  });
  return proxy;
}
