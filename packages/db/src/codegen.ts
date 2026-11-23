import type { SqlExecutor } from "./executor.js";

interface CatalogColumnRow {
  table_name: string;
  relkind: string;
  column_name: string;
  udt_name: string;
  is_nullable: boolean;
  has_default: boolean;
  is_generated_always: boolean;
}

const EXCLUDED_TABLES = new Set(["schema_migrations", "spatial_ref_sys", "geography_columns", "geometry_columns"]);

function toPascalCase(snake: string): string {
  return snake
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function mapPgTypeToTs(udtName: string): string {
  switch (udtName) {
    case "bool":
      return "boolean";
    case "int2":
    case "int4":
    case "float4":
    case "float8":
      return "number";
    case "int8":
    case "numeric":
      return "string";
    case "timestamptz":
    case "timestamp":
    case "date":
      return "Date | string";
    case "json":
    case "jsonb":
      return "Record<string, unknown> | unknown[]";
    case "bytea":
      return "Uint8Array";
    case "uuid":
    case "text":
    case "varchar":
    case "bpchar":
    case "citext":
    case "inet":
    case "cidr":
    case "time":
    case "timetz":
    case "interval":
    case "geography":
    case "geometry":
    case "vector":
      return "string";
    default:
      if (udtName.startsWith("_")) {
        const inner = mapPgTypeToTs(udtName.slice(1));
        return inner.includes("|") ? `(${inner})[]` : `${inner}[]`;
      }
      return "unknown";
  }
}

/**
 * Sinh tệp khai báo kiểu TypeScript (`types.generated.ts`) tương thích Kysely/SQL từ catalog PostgreSQL thật
 * hoặc PostgreSQL nhúng PGlite (TD-11 / S0-02). Sắp xếp tất định để diff Git sạch tuyệt đối.
 */
export async function generateDbTypes(db: SqlExecutor): Promise<string> {
  const res = await db.query<CatalogColumnRow>(
    `SELECT c.relname AS table_name,
            c.relkind::text AS relkind,
            a.attname AS column_name,
            t.typname AS udt_name,
            NOT a.attnotnull AS is_nullable,
            (a.atthasdef OR a.attidentity = 'd') AS has_default,
            (a.attgenerated <> '' OR a.attidentity = 'a') AS is_generated_always
       FROM pg_catalog.pg_class c
       JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid
       JOIN pg_catalog.pg_type t ON t.oid = a.atttypid
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r', 'm', 'v')
        AND a.attnum > 0
        AND NOT a.attisdropped
      ORDER BY c.relname ASC, a.attnum ASC`,
  );

  const tables = new Map<string, { relkind: string; cols: CatalogColumnRow[] }>();
  for (const row of res.rows) {
    if (EXCLUDED_TABLES.has(row.table_name)) continue;
    const entry = tables.get(row.table_name) ?? { relkind: row.relkind, cols: [] };
    entry.cols.push(row);
    tables.set(row.table_name, entry);
  }

  const lines: string[] = [
    `/**`,
    ` * Tệp kiểu dữ liệu PostgreSQL sinh tự động từ migration Phase 1A (TD-11 / S0-02).`,
    ` * KHÔNG sửa tay. Chạy lại bằng:`,
    ` *   DATABASE_URL=postgres://... pnpm --filter @nghe-ke/db exec tsx src/cli/codegen.ts`,
    ` *   hoặc không cần Docker: pnpm --filter @nghe-ke/db exec tsx src/cli/codegen.ts --pglite`,
    ` */`,
    ``,
    `export type ColumnType<SelectType, InsertType = SelectType, UpdateType = InsertType> = {`,
    `  readonly __select__: SelectType;`,
    `  readonly __insert__: InsertType;`,
    `  readonly __update__: UpdateType;`,
    `};`,
    `export type Generated<T> = T extends ColumnType<infer S, infer I, infer U>`,
    `  ? ColumnType<S, I | undefined, U>`,
    `  : ColumnType<T, T | undefined, T>;`,
    `export type GeneratedAlways<T> = ColumnType<T, never, never>;`,
    ``,
  ];

  const dbEntries: string[] = [];
  for (const [tableName, info] of tables) {
    const ifaceName = `${toPascalCase(tableName)}Table`;
    dbEntries.push(`  ${tableName}: ${ifaceName};`);
    const kindNote = info.relkind === "m" ? "Materialized view" : info.relkind === "v" ? "View" : "Table";
    lines.push(`/** ${kindNote}: public.${tableName} */`);
    lines.push(`export interface ${ifaceName} {`);
    for (const col of info.cols) {
      const baseType = mapPgTypeToTs(col.udt_name);
      const nullableType = col.is_nullable ? `${baseType} | null` : baseType;
      const finalType = col.is_generated_always
        ? `GeneratedAlways<${nullableType}>`
        : col.has_default
          ? `Generated<${nullableType}>`
          : nullableType;
      lines.push(`  ${col.column_name}: ${finalType};`);
    }
    lines.push(`}`);
    lines.push(``);
  }

  lines.push(`export interface DB {`);
  lines.push(...dbEntries);
  lines.push(`}`);
  lines.push(``);
  return lines.join("\n");
}
