import getpass
import psycopg2

pw = getpass.getpass("Database password (typing is hidden): ")
try:
    con = psycopg2.connect(
        host="aws-0-eu-west-2.pooler.supabase.com", port=5432, dbname="postgres",
        user="postgres.eocijpfjvxwlatbjabka", password=pw, sslmode="require", connect_timeout=10,
    )
    cur = con.cursor()
    cur.execute("select current_user, version()")
    print("OK:", cur.fetchone())
    cur.execute("select count(*) from families")
    print("families:", cur.fetchone()[0])
except Exception as e:
    print("FAILED:", e)