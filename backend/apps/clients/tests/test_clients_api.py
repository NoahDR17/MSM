import pytest

from apps.clients.models import Asset, Client
from apps.core.testing import assert_hidden_from_other_business
from apps.core.testing.factories import AssetFactory, ClientFactory

URL = "/api/clients/"


def detail(client: Client) -> str:
    return f"{URL}{client.pk}/"


def names(response) -> list[str]:
    return [c["name"] for c in response.json()]


@pytest.mark.django_db
class TestQuickAdd:
    def test_name_and_phone_are_enough(self, operator_client, business):
        response = operator_client.post(
            URL, {"name": "  Sam   Jones ", "phone": "07700 900123"}, format="json"
        )

        assert response.status_code == 201, response.json()
        body = response.json()
        assert body["name"] == "Sam Jones"
        assert body["phone"] == "+447700900123"
        assert body["source"] == "manual"
        assert body["assets"] == []
        assert Client.objects.get(pk=body["id"]).business == business

    def test_phone_is_required(self, operator_client):
        response = operator_client.post(URL, {"name": "Sam"}, format="json")

        assert response.status_code == 400
        assert "phone" in response.json()

    def test_bad_phone_is_rejected(self, operator_client):
        response = operator_client.post(URL, {"name": "Sam", "phone": "12345"}, format="json")

        assert response.status_code == 400
        assert "phone" in response.json()

    def test_add_the_car_in_the_same_request(self, operator_client):
        response = operator_client.post(
            URL,
            {
                "name": "Sam",
                "phone": "07700900123",
                "first_asset": {
                    "label": "ab12 cde",
                    "size": "large",
                    "details": {"make": "Ford", "colour": "Blue"},
                },
            },
            format="json",
        )

        assert response.status_code == 201, response.json()
        [asset] = response.json()["assets"]
        assert asset["label"] == "AB12CDE"
        assert asset["size"] == "large"
        assert asset["kind"] == "vehicle"
        assert asset["details"] == {"make": "Ford", "colour": "Blue"}

    def test_bad_car_size_saves_nothing(self, operator_client):
        response = operator_client.post(
            URL,
            {
                "name": "Sam",
                "phone": "07700900123",
                "first_asset": {"label": "AB12CDE", "size": "huge"},
            },
            format="json",
        )

        assert response.status_code == 400
        assert "first_asset" in response.json()
        assert Client.objects.count() == 0

    def test_address_and_email_are_tidied(self, operator_client):
        response = operator_client.post(
            URL,
            {
                "name": "Sam",
                "phone": "07700900123",
                "email": "Sam@Example.COM",
                "postcode": "l18jq",
            },
            format="json",
        )

        assert response.json()["email"] == "sam@example.com"
        assert response.json()["postcode"] == "L1 8JQ"

    def test_business_in_the_body_is_ignored(self, operator_client, business, other_business):
        operator_client.post(
            URL,
            {"name": "Sam", "phone": "07700900123", "business": other_business.pk},
            format="json",
        )

        assert business.clients.count() == 1
        assert other_business.clients.count() == 0


@pytest.mark.django_db
class TestListAndSearch:
    @pytest.fixture
    def clients(self, business):
        sam = ClientFactory(business=business, name="Sam Jones", phone="+447700900123")
        AssetFactory(client=sam, label="AB12CDE")
        ClientFactory(business=business, name="alex Smith", postcode="L1 8JQ")
        ClientFactory(business=business, name="Old Customer", archived_at="2026-01-01T00:00Z")
        return sam

    def test_list_is_active_clients_by_name(self, operator_client, clients):
        assert names(operator_client.get(URL)) == ["alex Smith", "Sam Jones"]

    def test_archived_filter(self, operator_client, clients):
        assert names(operator_client.get(URL, {"archived": "true"})) == ["Old Customer"]
        assert len(operator_client.get(URL, {"archived": "all"}).json()) == 3

    @pytest.mark.parametrize(
        "search",
        ["sam", "JONES", "07700 900", "900123", "ab12 cde", "ab12"],
    )
    def test_search_finds_sam(self, operator_client, clients, search):
        assert names(operator_client.get(URL, {"search": search})) == ["Sam Jones"]

    @pytest.mark.parametrize("search", ["l1 8jq", "L18JQ", "smith"])
    def test_search_finds_alex(self, operator_client, clients, search):
        assert names(operator_client.get(URL, {"search": search})) == ["alex Smith"]

    def test_exact_phone_lookup_for_duplicate_warning(self, operator_client, clients):
        assert names(operator_client.get(URL, {"phone": "07700 900123"})) == ["Sam Jones"]
        assert names(operator_client.get(URL, {"phone": "07700 900999"})) == []

    def test_archived_vehicles_are_left_out(self, operator_client, clients):
        AssetFactory(client=clients, label="OLD1CAR", archived_at="2026-01-01T00:00Z")

        [sam] = operator_client.get(URL, {"search": "sam"}).json()

        assert [a["label"] for a in sam["assets"]] == ["AB12CDE"]
        assert names(operator_client.get(URL, {"search": "old1car"})) == []


@pytest.mark.django_db
class TestEditArchiveDelete:
    def test_edit(self, operator_client, business):
        client = ClientFactory(business=business)

        response = operator_client.patch(
            detail(client), {"notes": "Gate code 1234", "town": "Liverpool"}, format="json"
        )

        assert response.status_code == 200
        client.refresh_from_db()
        assert client.notes == "Gate code 1234"
        assert client.town == "Liverpool"

    def test_archive_and_restore(self, operator_client, business):
        client = ClientFactory(business=business)

        response = operator_client.post(f"{detail(client)}archive/")
        assert response.status_code == 200
        assert response.json()["archived"] is True
        assert operator_client.get(URL).json() == []
        assert operator_client.get(detail(client)).status_code == 200  # still viewable

        response = operator_client.post(f"{detail(client)}unarchive/")
        assert response.json()["archived"] is False

    def test_delete_removes_the_client_and_their_vehicles(self, operator_client, business):
        asset = AssetFactory(client__business=business)

        response = operator_client.delete(detail(asset.client))

        assert response.status_code == 204
        assert not Client.objects.filter(pk=asset.client.pk).exists()
        assert not Asset.objects.filter(pk=asset.pk).exists()


@pytest.mark.django_db
class TestCrossBusiness:
    def test_other_business_clients_are_hidden(self, operator_client, other_business):
        theirs = ClientFactory(business=other_business, name="Their Customer")

        assert operator_client.get(URL).json() == []
        assert operator_client.get(URL, {"search": "their"}).json() == []
        assert_hidden_from_other_business(
            operator_client, detail(theirs), {"name": "Hijacked", "phone": "07700900123"}
        )
        assert operator_client.post(f"{detail(theirs)}archive/").status_code == 404
        theirs.refresh_from_db()
        assert theirs.name == "Their Customer"
        assert theirs.archived_at is None

    def test_search_by_their_vehicle_finds_nothing(self, operator_client, other_business):
        AssetFactory(client__business=other_business, label="ZZ99ZZZ")

        assert operator_client.get(URL, {"search": "zz99"}).json() == []

    def test_needs_a_business(self, user_client):
        assert user_client.get(URL).status_code == 403
