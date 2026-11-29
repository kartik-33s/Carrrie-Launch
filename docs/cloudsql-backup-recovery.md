# CareerLaunch — Google Cloud SQL Backup, Disaster Recovery & PITR Runbook

This runbook outlines backup policies, Point-In-Time Recovery (PITR) procedures, role separation, and database connection hardening for the CareerLaunch PostgreSQL production instance in `asia-southeast1`.

---

## 1. Cloud SQL Backup Architecture & Policies

### 1.1 Automated Backups
- **Schedule**: Automated daily backups configured with a defined backup window during off-peak hours (e.g., `03:00 UTC` / `11:00 SGT`).
- **Retention**: Minimum 7 days (recommended 14–30 days for enterprise compliance).
- **Location**: Multi-region or paired regional backups within the `asia-southeast1` geographic boundary.
- **Deletion Protection**: Enabled on the Cloud SQL instance to prevent accidental teardown through Google Cloud Console or Terraform/gcloud CLI commands.

### 1.2 Point-In-Time Recovery (PITR)
- **Write-Ahead Logging (WAL)**: Transaction log retention is enabled (`--enable-bin-log` equivalent for PostgreSQL: automated WAL archiving).
- **Recovery Granularity**: Allows restoring database state to any specific microsecond within the log retention window (default 7 days).

---

## 2. Least-Privilege Database Role Separation

To protect production data against SQL injection and operational accidents, CareerLaunch enforces strict database role separation:

| Role / User | Environment Variable | Granted Privileges | Scope of Use |
| :--- | :--- | :--- | :--- |
| **Application Runtime User** | `SQL_USER` / `SQL_PASSWORD` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on tables; `USAGE`, `SELECT` on sequences. **No DDL** (`DROP`, `ALTER`, `CREATE` prohibited). | Used exclusively by FastAPI runtime workers (`get_engine()` in `app/db/session.py`). |
| **Migration Administrator** | `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD` | Full DDL on schema (`CREATE TABLE`, `ALTER TABLE`, `CREATE INDEX`, migration lock advisory). | Used only during explicit pre-deploy migration jobs via `scripts/migrate.py` or Alembic. |

### Enforcing Runtime Role Privileges in PostgreSQL:
```sql
-- Revoke default DDL from application user
REVOKE CREATE ON SCHEMA public FROM careerlaunch_app;

-- Grant DML only
GRANT CONNECT ON DATABASE careerlaunch TO careerlaunch_app;
GRANT USAGE ON SCHEMA public TO careerlaunch_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO careerlaunch_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO careerlaunch_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO careerlaunch_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO careerlaunch_app;
```

---

## 3. Connection Security & Connection Pooling

### 3.1 Google Cloud SQL Auth Proxy Unix Socket
- Production deployments in Google AI Studio / Cloud Run connect via the Auth Proxy Unix domain socket mounted at `/app/cloudsql/<PROJECT_ID>:<REGION>:<INSTANCE_ID>`.
- Benefits:
  - Local IPC communication without exposing PostgreSQL ports to public internet.
  - Automatic IAM-based mTLS authentication and certificate rotation handled by Google Cloud SQL Auth Proxy.
  - Zero plain TCP network exposure.

### 3.2 SQLAlchemy Connection Pool Hardening
Configured in `careerlaunch/backend/app/db/session.py`:
- `pool_pre_ping=True`: Tests connections before handing them to requests, transparently dropping terminated proxy sockets.
- `pool_recycle=1800`: Automatically recycles connections every 30 minutes to prevent stale Cloud SQL timeouts.
- `pool_size=5, max_overflow=10`: Bounded pool preventing connection exhaustion on Cloud SQL.
- `connect_timeout=10`: Prevents indefinite socket hangs during network transitions.

---

## 4. Point-In-Time Recovery (PITR) Execution Procedure

When an accidental data corruption or schema error occurs, execute this runbook.

### Step 1: Identify the Target Recovery Timestamp
Determine the exact UTC timestamp immediately prior to the incident (e.g. `2026-11-29T03:15:00.000000Z`).

### Step 2: Clone/Restore to a Standalone Verification Instance
**Never restore directly over the active production instance while diagnosing.** Always restore to a clone or target instance first:

```bash
# Clone the instance to the target recovery timestamp
gcloud sql instances clone <SOURCE_INSTANCE_NAME> <RECOVERY_INSTANCE_NAME> \
  --point-in-time "2026-11-29T03:15:00.000000Z" \
  --project "<PROJECT_ID>"
```

### Step 3: Validate Restored Data
1. Inspect the restored instance using read-only queries:
   ```bash
   gcloud sql connect <RECOVERY_INSTANCE_NAME> --user=postgres
   ```
2. Verify:
   - 8 initial internship records exist and are intact.
   - Admin account exists and matches bcrypt hash.
   - Student registrations and migration version table `alembic_version` match expectations.

### Step 4: Repoint Application Traffic
Once verified, update the Cloud SQL connection string or proxy instance target:
```bash
gcloud run services update careerlaunch-prod \
  --set-env-vars SQL_HOST="/cloudsql/<PROJECT_ID>:asia-southeast1:<RECOVERY_INSTANCE_NAME>" \
  --project "<PROJECT_ID>"
```

---

## 5. Secret Hygiene Checklist

- [x] No `SQL_PASSWORD` or `SQL_ADMIN_PASSWORD` in Git or client-side Vite bundles.
- [x] Backend processes run under non-root unprivileged containers.
- [x] Production server (`server.js`) injects only approved public `VITE_` variables into static HTML.
- [x] `RUN_MIGRATIONS_ON_STARTUP=false` enforced on production API boot to avoid uncontrolled schema locks.
- [x] Flagsmith Management tokens (`FLAGSMITH_API_TOKEN`) restricted to server-side `/api/experiments/analytics` requests only.
