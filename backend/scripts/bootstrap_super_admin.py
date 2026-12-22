"""One-time deployment bootstrap for the first RAHGO Super Admin.

Set RAHGO_BOOTSTRAP_SECRET, RAHGO_SUPER_ADMIN_EMAIL, RAHGO_SUPER_ADMIN_NAME
and RAHGO_SUPER_ADMIN_PASSWORD in the deployment environment, then run:
    python -m scripts.bootstrap_super_admin

Remove the bootstrap secret and initial password from the environment after a
successful run. This command is not exposed as a public HTTP endpoint.
"""
from __future__ import annotations

import os
import sys
import hmac
import getpass

from argon2 import PasswordHasher, Type
from sqlalchemy import select

from app.database import get_session_factory
from app.models import (
    AdminPermission, AdminRole, AdminRolePermission, AdminUser,
    AdminUserRole, SystemSetting, User,
)

PERMISSIONS = [
    "dashboard.read",
    "opportunities.read", "opportunities.create", "opportunities.update",
    "opportunities.delete", "opportunities.publish", "opportunities.reject",
    "sources.read", "sources.create", "sources.update", "sources.approve",
    "verification.read", "verification.review",
    "users.read", "users.update", "organizations.read", "organizations.update",
    "agents.read", "agents.control", "analytics.read", "payments.read",
    "payments.manage", "plans.manage", "cms.manage", "translations.manage",
    "staff.manage", "security.read", "audit.read", "settings.manage",
    "backups.manage", "support.manage", "newsletter.manage", "ads.manage",
]


ROLE_PERMISSIONS = {
    "SUPER_ADMIN": set(PERMISSIONS),
    "ADMIN_MANAGER": set(PERMISSIONS) - {"staff.manage", "backups.manage"},
    "OPPORTUNITY_MANAGER": {"dashboard.read", "opportunities.read", "opportunities.create", "opportunities.update", "opportunities.publish", "opportunities.reject", "verification.read", "verification.review", "analytics.read"},
    "VERIFICATION_OFFICER": {"dashboard.read", "opportunities.read", "verification.read", "verification.review", "opportunities.reject"},
    "AI_MANAGER": {"dashboard.read", "agents.read", "agents.control", "analytics.read"},
    "SOURCE_MANAGER": {"dashboard.read", "sources.read", "sources.create", "sources.update", "sources.approve"},
    "FINANCE_MANAGER": {"dashboard.read", "payments.read", "payments.manage", "plans.manage", "analytics.read"},
    "CONTENT_MANAGER": {"dashboard.read", "cms.manage", "translations.manage", "newsletter.manage", "ads.manage"},
    "SUPPORT_MANAGER": {"dashboard.read", "support.manage", "users.read"},
    "ANALYST": {"dashboard.read", "analytics.read", "audit.read"},
    "ORGANIZATION_ADMIN": {"dashboard.read"},
    "ORGANIZATION_EDITOR": {"dashboard.read"},
}


def main() -> None:
    secret = os.getenv("RAHGO_BOOTSTRAP_SECRET", "")
    email = os.getenv("RAHGO_SUPER_ADMIN_EMAIL", "").strip().lower()
    name = os.getenv("RAHGO_SUPER_ADMIN_NAME", "").strip()
    password = os.getenv("RAHGO_SUPER_ADMIN_PASSWORD", "")
    if len(secret) < 32 or len(password) < 16 or not email or not name:
        raise SystemExit("Set bootstrap secret (32+ chars), admin email/name and password (16+ chars).")
    if os.getenv("RAHGO_BOOTSTRAP_CONFIRM") != "CREATE_FIRST_SUPER_ADMIN":
        raise SystemExit("Set RAHGO_BOOTSTRAP_CONFIRM=CREATE_FIRST_SUPER_ADMIN for this one-time command.")
    entered_secret = getpass.getpass("Enter the one-time RAHGO bootstrap secret: ")
    if not hmac.compare_digest(entered_secret, secret):
        raise SystemExit("Bootstrap secret did not match.")

    factory = get_session_factory()
    hasher = PasswordHasher(type=Type.ID)
    with factory() as db:
        completed = db.get(SystemSetting, "admin_bootstrap_completed")
        existing = db.scalar(
            select(AdminRole).where(AdminRole.name == "SUPER_ADMIN")
        )
        if completed or existing:
            raise SystemExit("Super Admin bootstrap has already been performed.")
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(
                full_name=name,
                email=email,
                password_hash=hasher.hash(password),
                account_status="active",
                email_verified_at=__import__("datetime").datetime.now(__import__("datetime").timezone.utc),
            )
            db.add(user)
            db.flush()
        else:
            user.full_name = name
            user.password_hash = hasher.hash(password)
            user.account_status = "active"
            if user.email_verified_at is None:
                user.email_verified_at = __import__("datetime").datetime.now(__import__("datetime").timezone.utc)

        admin = db.scalar(select(AdminUser).where(AdminUser.user_id == user.id))
        if admin is None:
            admin = AdminUser(user_id=user.id, status="active", mfa_enabled=False)
            db.add(admin)
            db.flush()
        else:
            admin.status = "active"

        permission_rows = {}
        for key in PERMISSIONS:
            permission = db.scalar(select(AdminPermission).where(AdminPermission.permission_key == key))
            if permission is None:
                permission = AdminPermission(permission_key=key, description="RAHGO permission: " + key)
                db.add(permission)
                db.flush()
            permission_rows[key] = permission

        for role_name, role_permissions in ROLE_PERMISSIONS.items():
            role = db.scalar(select(AdminRole).where(AdminRole.name == role_name))
            if role is None:
                role = AdminRole(name=role_name, description="RAHGO role: " + role_name)
                db.add(role)
                db.flush()
            existing_permission_ids = {
                row.permission_id
                for row in db.scalars(select(AdminRolePermission).where(AdminRolePermission.role_id == role.id)).all()
            }
            for key in role_permissions:
                permission = permission_rows[key]
                if permission.id not in existing_permission_ids:
                    db.add(AdminRolePermission(role_id=role.id, permission_id=permission.id))

        super_admin_role = db.scalar(select(AdminRole).where(AdminRole.name == "SUPER_ADMIN"))
        existing_assignment = db.get(AdminUserRole, (admin.id, super_admin_role.id))
        if existing_assignment is None:
            db.add(AdminUserRole(admin_user_id=admin.id, role_id=super_admin_role.id))
        db.add(SystemSetting(key="admin_bootstrap_completed", value={"completed": True, "email": email}))
        db.commit()
    print("Super Admin bootstrap complete. Sign in, enroll MFA, then remove bootstrap secrets.")


if __name__ == "__main__":
    main()
