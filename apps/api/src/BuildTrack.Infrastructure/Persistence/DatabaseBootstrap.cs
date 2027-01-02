using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;

namespace BuildTrack.Infrastructure.Persistence;

public static class DatabaseBootstrap
{
    public static string Generate(ApplicationDbContext context)
    {
        var tables = context.Model.GetRelationalModel().Tables.OrderBy(table => table.Name).ToArray();
        var sql = new StringBuilder("""
            -- Generated from ApplicationDbContext. Do not edit by hand.
            -- Paste this whole file into Supabase SQL Editor as an administrator.
            -- Additive: no drops, deletes, owner backfills, or automatic reassignment.
            -- Missing columns on existing tables remain nullable to preserve legacy rows.
            BEGIN;
            CREATE SCHEMA IF NOT EXISTS public;

            """);

        foreach (var table in tables)
        {
            var definitions = table.Columns.Select(column =>
                $"{Quote(column.Name)} {column.StoreType}{Default(column)}{(column.IsNullable ? "" : " NOT NULL")}").ToList();
            if (table.PrimaryKey is { } key)
                definitions.Add($"CONSTRAINT {Quote(key.Name)} PRIMARY KEY ({Columns(key.Columns)})");
            sql.AppendLine($"CREATE TABLE IF NOT EXISTS {Name(table)} (\n    {string.Join(",\n    ", definitions)}\n);");
        }

        foreach (var table in tables)
        {
            foreach (var column in table.Columns)
            {
                // Existing unowned rows must not acquire fabricated required values.
                sql.AppendLine($"ALTER TABLE {Name(table)} ADD COLUMN IF NOT EXISTS {Quote(column.Name)} {column.StoreType}{(column.Name == "id" ? Default(column) : "")};");
            }
            // Fornecedores de usuários não pertencem necessariamente a uma organização.
            if (table.Name == "suppliers")
                sql.AppendLine($"ALTER TABLE {Name(table)} ALTER COLUMN organization_id DROP NOT NULL;");
            sql.AppendLine($$"""
                DO $check$
                DECLARE mismatch record;
                BEGIN
                  FOR mismatch IN
                    SELECT actual.column_name, actual.udt_name
                    FROM (VALUES
                      {{string.Join(",\n      ", table.Columns.Select(column => $"({Literal(column.Name)}, ARRAY[{CompatibleTypes(column.StoreType)}]::text[])"))}}
                    ) AS expected(column_name, allowed_types)
                    JOIN information_schema.columns actual ON actual.column_name = expected.column_name
                    WHERE actual.table_schema = {{Literal(table.Schema!)}} AND actual.table_name = {{Literal(table.Name)}}
                      AND actual.udt_name <> ALL(expected.allowed_types)
                  LOOP
                    RAISE EXCEPTION 'Incompatible column %.%: type %. No data was changed; administrator must review conversion.',
                      {{Literal(table.Name)}}, mismatch.column_name, mismatch.udt_name;
                  END LOOP;
                END $check$;
                """);
            if (table.PrimaryKey is { } key)
                sql.AppendLine($$"""
                    DO $key$
                    BEGIN
                      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = {{Literal(Name(table))}}::regclass AND contype = 'p') THEN
                        ALTER TABLE {{Name(table)}} ADD CONSTRAINT {{Quote(key.Name)}} PRIMARY KEY ({{Columns(key.Columns)}});
                      END IF;
                    END $key$;
                    """);
        }

        foreach (var table in tables)
        {
            foreach (var key in table.ForeignKeyConstraints.OrderBy(key => key.Name))
                AddForeignKey(sql, table, key.Name, key.Columns, key.PrincipalTable, key.PrincipalColumns, key.OnDeleteAction.ToString());
            if (table.Name.StartsWith("catalog_", StringComparison.Ordinal))
            {
                AddCatalogAccess(sql, table);
                continue;
            }
            sql.AppendLine($$"""
                DO $owner$
                BEGIN
                  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = {{Literal(Name(table))}}::regclass AND conname = {{Literal(table.Name + "_owner_user_fk")}}) THEN
                    ALTER TABLE {{Name(table)}} ADD CONSTRAINT {{Quote(table.Name + "_owner_user_fk")}}
                      FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) NOT VALID;
                  END IF;
                END $owner$;
                """);
            foreach (var index in table.Indexes.OrderBy(index => index.Name))
                sql.AppendLine($"CREATE {(index.IsUnique ? "UNIQUE " : "")}INDEX IF NOT EXISTS {Quote(index.Name)} ON {Name(table)} ({Columns(index.Columns)});");
            sql.AppendLine($"CREATE INDEX IF NOT EXISTS {Quote(table.Name + "_owner_idx")} ON {Name(table)} (owner_user_id);");
            if (table.Name == "legacy_quarantines")
            {
                sql.AppendLine($$"""
                    ALTER TABLE {{Name(table)}} ALTER COLUMN owner_user_id SET DEFAULT NULL;
                    ALTER TABLE {{Name(table)}} ENABLE ROW LEVEL SECURITY;
                    ALTER TABLE {{Name(table)}} FORCE ROW LEVEL SECURITY;
                    DO $quarantine$
                    BEGIN
                      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = {{Literal(Name(table))}}::regclass AND conname = 'legacy_quarantines_ownerless') THEN
                        ALTER TABLE {{Name(table)}} ADD CONSTRAINT legacy_quarantines_ownerless CHECK (owner_user_id IS NULL) NOT VALID;
                      END IF;
                      IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'legacy_quarantines'
                        AND policyname = 'quarantine_admin_only' AND permissive <> 'RESTRICTIVE') THEN
                        RAISE EXCEPTION 'Existing quarantine policy is incompatible; administrator must review it.';
                      END IF;
                      IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'legacy_quarantines' AND policyname = 'quarantine_admin_only') THEN
                        CREATE POLICY quarantine_admin_only ON {{Name(table)}} AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);
                      ELSE
                        ALTER POLICY quarantine_admin_only ON {{Name(table)}} TO public USING (false) WITH CHECK (false);
                      END IF;
                      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                        REVOKE ALL ON {{Name(table)}} FROM anon;
                      END IF;
                    END $quarantine$;
                    REVOKE ALL ON {{Name(table)}} FROM public, authenticated;
                    """);
                continue;
            }
            sql.AppendLine($"ALTER TABLE {Name(table)} ALTER COLUMN owner_user_id SET DEFAULT auth.uid();");
            sql.AppendLine($"ALTER TABLE {Name(table)} ENABLE ROW LEVEL SECURITY;");
            sql.AppendLine($"ALTER TABLE {Name(table)} FORCE ROW LEVEL SECURITY;");
            AddPolicy(sql, table, "owner_only_restrictive", "RESTRICTIVE", "public");
            AddPolicy(sql, table, "owner_access", "PERMISSIVE", "authenticated");
            sql.AppendLine($"GRANT SELECT, INSERT, UPDATE, DELETE ON {Name(table)} TO authenticated;");
        }
        sql.AppendLine("GRANT USAGE ON SCHEMA public TO authenticated;");
        sql.AppendLine("""
            -- Supabase owns storage.*. Plain PostgreSQL test clusters may omit Storage.
            DO $storage$
            BEGIN
              IF to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN
                RAISE NOTICE 'Supabase Storage schema absent: private files require real Supabase Storage.';
                RETURN;
              END IF;
              IF EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'buildtrack-private' AND public IS TRUE) THEN
                RAISE EXCEPTION 'buildtrack-private already exists as public; administrator must review it. No bucket privacy was changed.';
              END IF;
              INSERT INTO storage.buckets(id, name, public)
                VALUES ('buildtrack-private', 'buildtrack-private', false) ON CONFLICT (id) DO NOTHING;
              IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
                AND ((policyname = 'buildtrack_private_owner_guard' AND permissive <> 'RESTRICTIVE')
                  OR (policyname = 'buildtrack_private_owner_access' AND permissive <> 'PERMISSIVE'))) THEN
                RAISE EXCEPTION 'Existing private Storage policy has incompatible mode; administrator must review it.';
              END IF;
              IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'buildtrack_private_owner_guard') THEN
                CREATE POLICY buildtrack_private_owner_guard ON storage.objects AS RESTRICTIVE FOR ALL TO public
                  USING (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text)
                  WITH CHECK (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text);
              ELSE
                ALTER POLICY buildtrack_private_owner_guard ON storage.objects TO public
                  USING (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text)
                  WITH CHECK (bucket_id <> 'buildtrack-private' OR split_part(name, '/', 1) = auth.uid()::text);
              END IF;
              IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'buildtrack_private_owner_access') THEN
                CREATE POLICY buildtrack_private_owner_access ON storage.objects AS PERMISSIVE FOR ALL TO authenticated
                  USING (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text)
                  WITH CHECK (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text);
              ELSE
                ALTER POLICY buildtrack_private_owner_access ON storage.objects TO authenticated
                  USING (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text)
                  WITH CHECK (bucket_id = 'buildtrack-private' AND split_part(name, '/', 1) = auth.uid()::text);
              END IF;
            END $storage$;
            """);
        sql.AppendLine("COMMIT;");
        return sql.ToString().Replace("\r\n", "\n");
    }

    // Catálogo compartilhado: sem dono. Só a API escreve; produtos e SINAPI são legíveis por usuários autenticados.
    private static void AddCatalogAccess(StringBuilder sql, ITable table)
    {
        foreach (var index in table.Indexes.OrderBy(index => index.Name))
            sql.AppendLine($"CREATE {(index.IsUnique ? "UNIQUE " : "")}INDEX IF NOT EXISTS {Quote(index.Name)} ON {Name(table)} ({Columns(index.Columns)});");
        sql.AppendLine($"ALTER TABLE {Name(table)} ENABLE ROW LEVEL SECURITY;");
        sql.AppendLine($"ALTER TABLE {Name(table)} FORCE ROW LEVEL SECURITY;");
        sql.AppendLine($$"""
            DO $catalog$
            BEGIN
              IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
                REVOKE ALL ON {{Name(table)}} FROM anon;
              END IF;
            END $catalog$;
            REVOKE ALL ON {{Name(table)}} FROM public, authenticated;
            """);
        if (table.Name is not ("catalog_products" or "catalog_sinapi_prices")) return;
        sql.AppendLine($$"""
            DO $policy$
            BEGIN
              IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = {{Literal(table.Schema!)}} AND tablename = {{Literal(table.Name)}} AND policyname = 'catalog_read') THEN
                CREATE POLICY catalog_read ON {{Name(table)}} FOR SELECT TO authenticated USING (true);
              END IF;
            END $policy$;
            GRANT SELECT ON {{Name(table)}} TO authenticated;
            """);
    }

    private static void AddForeignKey(StringBuilder sql, ITable table, string name, IEnumerable<IColumn> columns,
        ITable principal, IEnumerable<IColumn> principalColumns, string delete)
    {
        var action = delete switch { "Cascade" => "CASCADE", "SetNull" => "SET NULL", "Restrict" => "RESTRICT", _ => "NO ACTION" };
        var from = columns.ToArray();
        var to = principalColumns.ToArray();
        sql.AppendLine($$"""
            DO $fk$
            BEGIN
              IF NOT EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conrelid = {{Literal(Name(table))}}::regclass AND contype = 'f'
                  AND confrelid = {{Literal(Name(principal))}}::regclass
                  AND conkey = ARRAY[{{string.Join(", ", from.Select(column => $"(SELECT attnum FROM pg_attribute WHERE attrelid = {Literal(Name(table))}::regclass AND attname = {Literal(column.Name)})"))}}]::smallint[]
                  AND confkey = ARRAY[{{string.Join(", ", to.Select(column => $"(SELECT attnum FROM pg_attribute WHERE attrelid = {Literal(Name(principal))}::regclass AND attname = {Literal(column.Name)})"))}}]::smallint[]
              ) THEN
                ALTER TABLE {{Name(table)}} ADD CONSTRAINT {{Quote(name)}} FOREIGN KEY ({{Columns(from)}})
                  REFERENCES {{Name(principal)}} ({{Columns(to)}}) ON DELETE {{action}} NOT VALID;
              END IF;
            END $fk$;
            """);
    }

    private static void AddPolicy(StringBuilder sql, ITable table, string name, string mode, string role) =>
        sql.AppendLine($$"""
            DO $policy$
            BEGIN
              IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = {{Literal(table.Schema!)}} AND tablename = {{Literal(table.Name)}} AND policyname = {{Literal(name)}} AND permissive <> {{Literal(mode)}}) THEN
                RAISE EXCEPTION 'Existing policy has incompatible mode; administrator must review it.';
              END IF;
              IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = {{Literal(table.Schema!)}} AND tablename = {{Literal(table.Name)}} AND policyname = {{Literal(name)}}) THEN
                CREATE POLICY {{Quote(name)}} ON {{Name(table)}} AS {{mode}} FOR ALL TO {{role}}
                  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
              ELSE
                ALTER POLICY {{Quote(name)}} ON {{Name(table)}} TO {{role}}
                  USING (owner_user_id = auth.uid()) WITH CHECK (owner_user_id = auth.uid());
              END IF;
            END $policy$;
            """);

    private static string Default(IColumn column) =>
        column.DefaultValueSql is { } value ? $" DEFAULT {value}" : "";
    private static string CompatibleTypes(string type) => type switch
    {
        "text" => "'text', 'varchar', 'bpchar'",
        "numeric" => "'numeric'",
        "integer" => "'int4'",
        "boolean" => "'bool'",
        "uuid" => "'uuid'",
        "date" => "'date'",
        "timestamp with time zone" => "'timestamptz'",
        "jsonb" => "'jsonb'",
        "bytea" => "'bytea'",
        _ => throw new NotSupportedException($"Review bootstrap compatibility for PostgreSQL type {type}.")
    };
    private static string Quote(string value) => "\"" + value.Replace("\"", "\"\"") + "\"";
    private static string Literal(string value) => "'" + value.Replace("'", "''") + "'";
    private static string Name(ITable table) => $"{Quote(table.Schema!)}.{Quote(table.Name)}";
    private static string Columns(IEnumerable<IColumn> columns) => string.Join(", ", columns.Select(column => Quote(column.Name)));
}
