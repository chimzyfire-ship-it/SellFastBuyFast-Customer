import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { uuid_ossp } from "@electric-sql/pglite/contrib/uuid_ossp";
import { drizzle } from "drizzle-orm/pglite";
import crypto from "node:crypto";
import type { Database } from "../../db/client.js";

function adapt(database: any): Database {
  return new Proxy(database, {
    get(target, key) {
      if (key === "execute")
        return async (statement: any) => (await target.execute(statement)).rows;
      if (key === "transaction")
        return async (fn: any) =>
          target.transaction((tx: any) => fn(adapt(tx)));
      const value = Reflect.get(target, key);
      return typeof value === "function" ? value.bind(target) : value;
    },
  }) as Database;
}

export async function isolatedDatabase(options?: {
  defer?: ReadonlySet<string>;
}) {
  const pg = new PGlite({ extensions: { citext, pgcrypto, uuid_ossp } });
  await pg.exec(`SET TIME ZONE 'UTC'; CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}');
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS
 $$SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
 GRANT USAGE ON SCHEMA auth TO authenticated;
 ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon, authenticated;
 CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
  const migrations = path.resolve(
    __dirname,
    "../../../../../supabase/migrations",
  );
  const existingFashion = crypto.randomUUID();
  for (const file of (await readdir(migrations))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    if (options?.defer?.has(file)) continue;
    if (file === '20261002000001_seed_category_taxonomy.sql') {
      await pg.query("insert into categories(id, name, slug) values ($1, 'Fashion', 'fashion')", [existingFashion]);
    }
    await pg.exec(await readFile(path.join(migrations, file), "utf8"));
  }
  return { pg, database: adapt(drizzle(pg)), existingFashion };
}
