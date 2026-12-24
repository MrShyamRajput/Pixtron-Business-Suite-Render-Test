from contextlib import asynccontextmanager
from functools import partial
from threading import RLock

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.shared.email_service import create_email_service
from app.core.config import get_settings
from app.modules.auth.repositories import InMemoryUserRepository
from app.modules.auth.services import AuthService
from app.modules.auth.invitations import send_setup_invitation
from app.modules.auth.login_attempts import (
    InMemoryLoginAttemptRepository,
)
from app.modules.auth.mfa_challenges import (
    InMemoryMFAChallengeRepository,
)
from app.modules.auth.session_repository import (
    InMemorySessionRepository,
)
from app.modules.auth.router import router as auth_router
from app.modules.auth.rate_limits import InMemoryRateLimits
from app.modules.auth.action_tokens import (
    InMemoryActionTokenRepository,
)
from app.modules.audit.service import InMemoryAuditService
from app.modules.audit.router import router as audit_router
from app.modules.hr.directory import HRDirectoryAdapter
from app.modules.hr.mailbox import MailboxVerification
from app.modules.hr.repository import HRRepository
from app.modules.hr.router import router as hr_router
from app.modules.resources.router import router as resources_router
from app.modules.crm.router import router as crm_router
from app.modules.planning.repository import InMemoryPlanningBackend
from app.modules.planning.router import create_planning_router
from app.modules.projects.repository import InMemoryProjectsBackend
from app.modules.projects.router import create_projects_router
from app.modules.inventory.host import create_host_inventory_router
from app.modules.inventory.repository import InMemoryInventoryBackend
from app.modules.resources.repository import ResourcesRepository
from app.modules.settings.catalog import default_registry
from app.modules.settings.repositories import InMemoryRoleRepository
from app.modules.settings.router import router as settings_router
from app.modules.settings.security_policy import SecurityPolicies
from app.modules.settings.security_router import router as security_router
from app.modules.settings.services import SettingsService

from app.modules.subscriptions.repositories import InMemoryPlanRepository, InMemoryRenewalRepository
from app.dev_testing import router as dev_testing_router
from app.modules.subscriptions.renewals import RenewalService
from app.modules.subscriptions.renewal_router import router as renewal_router
from app.modules.subscriptions.router import router as subscriptions_router
from app.modules.subscriptions.services import SubscriptionService
from app.modules.tenants.repositories import InMemoryCompanyRepository
from app.modules.tenants.logos import InMemoryLogoStorage
from app.modules.tenants.router import router as companies_router
from app.modules.tenants.services import CompanyService

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    repository = InMemoryUserRepository()
    auth_service = AuthService(repository)

    auth_service.bootstrap_super_admin(settings)

    app.state.auth_lock = RLock()
    app.state.password_rate_limits = InMemoryRateLimits()
    app.state.user_repository = repository

    app.state.login_attempt_repository = (
        InMemoryLoginAttemptRepository()
    )

    app.state.mfa_challenge_repository = (
        InMemoryMFAChallengeRepository()
    )

    app.state.session_repository = (
        InMemorySessionRepository()
    )

    app.state.security_policies = SecurityPolicies(settings, app.state.session_repository)

    app.state.action_token_repository = (
        InMemoryActionTokenRepository()
    )
    app.state.email_service = create_email_service(settings)
    app.state.audit_service = InMemoryAuditService()
    app.state.hr_repository = HRRepository()
    app.state.resources_repository = ResourcesRepository()
    app.state.planning_repository = InMemoryPlanningBackend()
    app.state.projects_repository = InMemoryProjectsBackend()
    app.state.inventory_repository = InMemoryInventoryBackend()
    app.state.mailbox_verification = MailboxVerification(
        app.state.hr_repository, repository, app.state.action_token_repository,
        app.state.password_rate_limits, app.state.email_service,
        f"{settings.API_V1_PREFIX}/hr/mailbox-verification/confirm",
    )
    app.state.settings_service = SettingsService(
        InMemoryRoleRepository(), default_registry(), repository,
        app.state.session_repository, app.state.mfa_challenge_repository,
        app.state.audit_service, app.state.auth_lock,
        partial(send_setup_invitation, tokens=app.state.action_token_repository,
                email=app.state.email_service, setup_path=f"{settings.API_V1_PREFIX}/auth/password/setup",
                lifetime_hours=settings.INVITATION_EXPIRE_HOURS, subject="Pixtron Employee Account Setup"),
        hr=HRDirectoryAdapter(
            app.state.hr_repository, app.state.auth_lock, app.state.mailbox_verification.verified_email,
        ),
        revoke_account_tokens=app.state.action_token_repository.revoke_all,
    )

    app.state.subscription_service = SubscriptionService(InMemoryPlanRepository())
    for code, name in (("crm", "CRM"), ("hr", "HR"), ("resources", "Resources"), ("planning", "Planning"), ("projects", "Projects"), ("inventory", "Inventory")):
        app.state.subscription_service.create_module(code, name)
    app.state.company_service = CompanyService(
        InMemoryCompanyRepository(),
        repository,
        app.state.subscription_service,
        app.state.action_token_repository,
        app.state.email_service,
        f"{settings.API_V1_PREFIX}/auth/password/setup",
        settings.INVITATION_EXPIRE_HOURS,
        app.state.session_repository,
        app.state.mfa_challenge_repository,
        InMemoryLogoStorage(),
    )

    app.state.renewal_service = RenewalService(InMemoryRenewalRepository(), app.state.company_service)

    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    debug=settings.DEBUG and settings.APP_ENV == "development",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://pixtron-frontend-test.onrender.com"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(
    auth_router,
    prefix=settings.API_V1_PREFIX,
)


app.include_router(companies_router, prefix=settings.API_V1_PREFIX)
app.include_router(subscriptions_router, prefix=settings.API_V1_PREFIX)
app.include_router(renewal_router, prefix=settings.API_V1_PREFIX)
app.include_router(settings_router, prefix=settings.API_V1_PREFIX)
app.include_router(security_router, prefix=settings.API_V1_PREFIX)
app.include_router(audit_router, prefix=settings.API_V1_PREFIX)
app.include_router(hr_router, prefix=settings.API_V1_PREFIX)
app.include_router(resources_router, prefix=settings.API_V1_PREFIX)
app.include_router(crm_router, prefix=settings.API_V1_PREFIX)
app.include_router(create_planning_router(), prefix=settings.API_V1_PREFIX)
app.include_router(create_projects_router(), prefix=settings.API_V1_PREFIX)
app.include_router(create_host_inventory_router())

if settings.APP_ENV == "development" and settings.DEV_TESTING_DASHBOARD:
    app.include_router(dev_testing_router)


@app.get(f"{settings.API_V1_PREFIX}/health", tags=["Health"])
def health_check():
    return {
        "success": True,
        "message": "Pixtron backend is running",
        "data": {
            "status": "healthy",
            "version": settings.APP_VERSION,
        },
    }
