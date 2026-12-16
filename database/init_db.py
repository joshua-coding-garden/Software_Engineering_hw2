"""
（只有本機 PostgreSQL 需要）建立 aero_platform 資料庫。
Neon 建專案時就會給一個資料庫，不需要執行這支。

連線字串從環境變數 ADMIN_DATABASE_URL 讀，不寫死在程式裡：
因為程式碼會推上 GitHub，密碼寫在這裡等於公開。
例：$env:ADMIN_DATABASE_URL="postgresql://postgres:<密碼>@127.0.0.1:5432/postgres"
"""
import os
import sys

import psycopg


def main():
    conn_str = os.getenv("ADMIN_DATABASE_URL", "").strip()
    if not conn_str:
        sys.exit("請先設定環境變數 ADMIN_DATABASE_URL（連到 postgres 系統資料庫的連線字串）")
    conn = psycopg.connect(conn_str, autocommit=True, connect_timeout=5)
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", ("aero_platform",))
        if not cur.fetchone():
            cur.execute("CREATE DATABASE aero_platform")
            print("[OK] Created database aero_platform")
        else:
            print("[OK] Database aero_platform already exists")
    conn.close()


if __name__ == "__main__":
    main()
