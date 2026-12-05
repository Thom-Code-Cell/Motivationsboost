declare module 'pg' {
  type QueryResult<Row> = { rows: Row[]; rowCount: number | null };
  type ConnectionError = Error & { code?: string };
  interface PoolClient {
    on(event: 'error', listener: (error: ConnectionError) => void): this;
    removeListener(event: 'error', listener: (error: ConnectionError) => void): this;
    query<Row = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResult<Row>>;
    release(): void;
  }
  export class Pool {
    constructor(config?: { connectionString?: string; max?: number; connectionTimeoutMillis?: number; idleTimeoutMillis?: number; options?: string });
    on(event: 'error', listener: (error: ConnectionError) => void): this;
    on(event: 'acquire', listener: (client: PoolClient) => void): this;
    on(event: 'release', listener: (error: ConnectionError | null | undefined, client: PoolClient) => void): this;
    connect(): Promise<PoolClient>;
    query<Row = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResult<Row>>;
    end(): Promise<void>;
  }
}
