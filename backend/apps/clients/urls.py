from rest_framework.routers import SimpleRouter

from .views import AssetViewSet, ClientViewSet

router = SimpleRouter()
router.register("clients", ClientViewSet, basename="client")
router.register("assets", AssetViewSet, basename="asset")

urlpatterns = router.urls
