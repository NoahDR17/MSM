import pytest

from apps.clients.models import Asset
from apps.core.testing import assert_hidden_from_other_business
from apps.core.testing.factories import AssetFactory, ClientFactory

URL = "/api/assets/"


def detail(asset: Asset) -> str:
    return f"{URL}{asset.pk}/"


@pytest.mark.django_db
class TestAssets:
    def test_add_a_vehicle_to_a_client(self, operator_client, business):
        client = ClientFactory(business=business)

        response = operator_client.post(
            URL,
            {
                "client": client.pk,
                "label": "ab12 cde",
                "size": "van",
                "details": {"model": "Transit"},
            },
            format="json",
        )

        assert response.status_code == 201, response.json()
        asset = Asset.objects.get(pk=response.json()["id"])
        assert asset.business == business
        assert asset.client == client
        assert asset.kind == "vehicle"
        assert asset.label == "AB12CDE"

    def test_size_and_details_follow_the_preset(self, operator_client, business):
        client = ClientFactory(business=business)

        bad_size = operator_client.post(
            URL, {"client": client.pk, "label": "AB12CDE", "size": "tank"}, format="json"
        )
        bad_detail = operator_client.post(
            URL,
            {"client": client.pk, "label": "AB12CDE", "details": {"engine": "V8"}},
            format="json",
        )
        no_label = operator_client.post(URL, {"client": client.pk, "label": " "}, format="json")

        assert bad_size.status_code == 400 and "size" in bad_size.json()
        assert bad_detail.status_code == 400 and "details" in bad_detail.json()
        assert no_label.status_code == 400 and "label" in no_label.json()

    def test_list_one_clients_vehicles(self, operator_client, business):
        mine = AssetFactory(client__business=business)
        AssetFactory(client__business=business)

        response = operator_client.get(URL, {"client": mine.client.pk})

        assert [a["id"] for a in response.json()] == [mine.pk]

    def test_edit_keeps_the_vehicle_with_its_client(self, operator_client, business):
        asset = AssetFactory(client__business=business)
        other_client = ClientFactory(business=business)

        response = operator_client.patch(
            detail(asset), {"client": other_client.pk, "size": "small"}, format="json"
        )

        assert response.status_code == 200
        asset.refresh_from_db()
        assert asset.size == "small"
        assert asset.client_id != other_client.pk

    def test_archive_a_sold_car(self, operator_client, business):
        asset = AssetFactory(client__business=business)

        operator_client.post(f"{detail(asset)}archive/")

        assert operator_client.get(URL, {"client": asset.client.pk}).json() == []
        archived = operator_client.get(URL, {"client": asset.client.pk, "archived": "true"})
        assert [a["id"] for a in archived.json()] == [asset.pk]


@pytest.mark.django_db
class TestAssetsCrossBusiness:
    def test_other_business_vehicles_are_hidden(self, operator_client, other_business):
        theirs = AssetFactory(client__business=other_business, size="small")

        assert operator_client.get(URL).json() == []
        assert operator_client.get(URL, {"client": theirs.client.pk}).json() == []
        assert_hidden_from_other_business(operator_client, detail(theirs), {"size": "large"})
        theirs.refresh_from_db()
        assert theirs.size == "small"

    def test_cannot_add_a_vehicle_to_their_client(self, operator_client, other_business):
        their_client = ClientFactory(business=other_business)

        response = operator_client.post(
            URL, {"client": their_client.pk, "label": "AB12CDE"}, format="json"
        )

        assert response.status_code == 400
        assert "client" in response.json()
        assert not Asset.objects.exists()
