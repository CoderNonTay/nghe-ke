export interface SqlExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[] }>;
  transaction<R>(fn: (tx: SqlExecutor) => Promise<R>): Promise<R>;
}
