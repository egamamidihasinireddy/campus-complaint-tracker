from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"categories", views.CategoryViewSet, basename="category")
router.register(r"locations", views.LocationViewSet, basename="location")
router.register(r"complaints", views.ComplaintViewSet, basename="complaint")
router.register(r"escalation-rules", views.EscalationRuleViewSet, basename="escalation-rule")
router.register(r"notifications", views.NotificationViewSet, basename="notification")
router.register(r"admin/users", views.AdminUserViewSet, basename="admin-user")

urlpatterns = [
    # Auth
    path("auth/register/", views.RegisterView.as_view(), name="auth-register"),
    path("auth/login/", views.LoginView.as_view(), name="auth-login"),
    path("auth/logout/", views.LogoutView.as_view(), name="auth-logout"),
    path("auth/refresh/", views.RefreshTokenView.as_view(), name="auth-refresh"),
    path("auth/me/", views.MeView.as_view(), name="auth-me"),
    path("auth/change-password/", views.ChangePasswordView.as_view(), name="auth-change-password"),
    # Public summary
    path("public/summary/", views.PublicSummaryView.as_view(), name="public-summary"),
    # Dashboards & Analytics
    path("dashboard/admin/", views.AdminDashboardView.as_view(), name="dashboard-admin"),
    path("dashboard/student/", views.StudentDashboardView.as_view(), name="dashboard-student"),
    path("dashboard/staff/", views.StaffDashboardView.as_view(), name="dashboard-staff"),
    path("analytics/", views.AnalyticsView.as_view(), name="analytics"),
    # Staff dropdown
    path("admin/staff-list/", views.StaffDropdownView.as_view(), name="admin-staff-list"),
    # Router endpoints
    path("", include(router.urls)),
]
