#!/usr/bin/env python3
"""CLI script to securely provision a new administrator account.

Usage:
    python careerlaunch/backend/scripts/create_admin.py --username admin --email admin@careerlaunch.com --name "Administrator" --password "SecurePassword123!"
"""

import argparse
from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.security import validate_password_complexity
from app.db.session import get_session_factory
from app.services.admin_auth_service import create_admin_user


def main() -> None:
    parser = argparse.ArgumentParser(description="Provision a CareerLaunch administrator account.")
    parser.add_argument("--username", required=True, help="Admin username")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--name", default="CareerLaunch Administrator", help="Admin full name")
    parser.add_argument("--password", required=True, help="Admin password (plaintext, will be hashed with bcrypt)")
    parser.add_argument("--role", default="admin", help="Admin role (default: admin)")

    args = parser.parse_args()

    is_valid, error_msg = validate_password_complexity(args.password)
    if not is_valid:
        print(f"Error: Password does not meet security requirements: {error_msg}", file=sys.stderr)
        sys.exit(1)

    session_factory = get_session_factory()
    if session_factory is None:
        print("Error: Database is not configured. Set DATABASE_URL or POSTGRES_* in backend/.env", file=sys.stderr)
        sys.exit(1)

    try:
        with session_factory() as db:
            admin = create_admin_user(
                db,
                username=args.username,
                email=args.email,
                password=args.password,
                full_name=args.name,
                role=args.role,
            )
            print(f"Success: Administrator '{admin.username}' (ID: {admin.id}, Email: {admin.email}) provisioned successfully.")
    except Exception as exc:
        print(f"Error provisioning administrator: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
