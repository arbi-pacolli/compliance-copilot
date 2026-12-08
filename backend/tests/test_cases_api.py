import pytest


@pytest.fixture
def case_payload():
    return {
        "client_name": "Ada Lovelace",
        "client_type": "individual",
        "occupation": "Mathematician",
        "account_purpose": "Investment",
        "expected_activity": "Quarterly transfers",
        "source_of_funds": "Salary",
        "documents": [{"name": "passport.pdf"}],
        "screening_results": "No matches",
        "transaction_context": "Annual portfolio review",
        "status": "pending",
    }


def test_list_cases_returns_empty_initially(client):
    list_response = client.get("/cases/")
    assert list_response.status_code == 200
    assert list_response.json() == []


def test_create_case_returns_created(client, case_payload):
    create_response = client.post("/cases/", json=case_payload)
    assert create_response.status_code == 201
    created = create_response.json()
    assert created["client_name"] == case_payload["client_name"]
    assert created["id"]

    list_response = client.get("/cases/")
    assert list_response.status_code == 200
    assert [case["id"] for case in list_response.json()] == [created["id"]]


def test_retrieve_created_case(client, case_payload):
    create_response = client.post("/cases/", json=case_payload)
    case_id = create_response.json()["id"]

    get_response = client.get(f"/cases/{case_id}")
    assert get_response.status_code == 200
    assert get_response.json()["client_name"] == case_payload["client_name"]


def test_update_case_persists_fields(client, case_payload):
    create_response = client.post("/cases/", json=case_payload)
    case_id = create_response.json()["id"]

    update_response = client.patch(
        f"/cases/{case_id}",
        json={"client_name": "Ada Byron", "status": "in_review"},
    )
    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["client_name"] == "Ada Byron"
    assert updated["status"] == "in_review"

    persisted = client.get(f"/cases/{case_id}")
    assert persisted.status_code == 200
    assert persisted.json()["client_name"] == "Ada Byron"
    assert persisted.json()["status"] == "in_review"


def test_missing_case_returns_not_found(client):
    missing_response = client.get("/cases/missing")
    assert missing_response.status_code == 404
