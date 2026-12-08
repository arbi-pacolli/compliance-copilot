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


@pytest.mark.parametrize(
    ("old_status", "new_status"),
    [
        ("pending", "in_review"),
        ("in_review", "pending"),
        ("in_review", "completed"),
    ],
)
def test_allowed_status_transitions(client, case_payload, old_status, new_status):
    case_payload["status"] = old_status
    created = client.post("/cases/", json=case_payload)
    assert created.status_code == 201
    case_id = created.json()["id"]

    updated = client.patch(f"/cases/{case_id}", json={"status": new_status})

    assert updated.status_code == 200
    assert updated.json()["status"] == new_status


@pytest.mark.parametrize(
    ("old_status", "new_status"),
    [
        ("pending", "completed"),
        ("completed", "pending"),
        ("completed", "in_review"),
        ("completed", "completed"),
    ],
)
def test_rejected_status_transitions(client, case_payload, old_status, new_status):
    case_payload["status"] = old_status
    created = client.post("/cases/", json=case_payload)
    assert created.status_code == 201
    case_id = created.json()["id"]

    updated = client.patch(f"/cases/{case_id}", json={"status": new_status})

    assert updated.status_code == 409
    persisted = client.get(f"/cases/{case_id}")
    assert persisted.json()["status"] == old_status


def test_status_change_updates_case_and_inserts_audit_row(
    client, case_payload
):
    created = client.post("/cases/", json=case_payload)
    case_id = created.json()["id"]

    updated = client.patch(
        f"/cases/{case_id}",
        json={"client_name": "Ada Byron", "status": "in_review"},
    )

    assert updated.status_code == 200
    assert updated.json()["client_name"] == "Ada Byron"
    assert updated.json()["status"] == "in_review"

    from app.database import get_db
    from app.models import CaseAudit

    db_generator = client.app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        rows = db.query(CaseAudit).filter_by(case_id=case_id).all()
    finally:
        db_generator.close()

    assert len(rows) == 1
    assert rows[0].previous_status == "pending"
    assert rows[0].new_status == "in_review"
    assert rows[0].created_at is not None


def test_non_status_patch_remains_valid(client, case_payload):
    created = client.post("/cases/", json=case_payload)
    case_id = created.json()["id"]

    updated = client.patch(
        f"/cases/{case_id}",
        json={"client_name": "Augusta Ada King"},
    )

    assert updated.status_code == 200
    assert updated.json()["client_name"] == "Augusta Ada King"
    assert updated.json()["status"] == "pending"


def test_unknown_status_is_rejected_by_schema(client, case_payload):
    created = client.post("/cases/", json=case_payload)
    case_id = created.json()["id"]

    updated = client.patch(
        f"/cases/{case_id}",
        json={"status": "archived"},
    )

    assert updated.status_code == 422


def test_delete_is_blocked_when_case_has_status_history(client, case_payload):
    created = client.post("/cases/", json=case_payload)
    case_id = created.json()["id"]
    updated = client.patch(
        f"/cases/{case_id}",
        json={"status": "in_review"},
    )
    assert updated.status_code == 200

    from sqlalchemy import text

    from app.database import get_db
    from app.models import Case, CaseAudit

    db_generator = client.app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        db.execute(text("PRAGMA foreign_keys=ON"))
        assert db.execute(text("PRAGMA foreign_keys")).scalar_one() == 1
    finally:
        db_generator.close()

    deleted = client.delete(f"/cases/{case_id}")

    assert deleted.status_code == 409
    db_generator = client.app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        assert db.get(Case, case_id) is not None
        rows = db.query(CaseAudit).filter_by(case_id=case_id).all()
    finally:
        db_generator.close()

    assert len(rows) == 1
    assert rows[0].previous_status == "pending"
    assert rows[0].new_status == "in_review"


def test_delete_without_status_history_succeeds(client, case_payload):
    created = client.post("/cases/", json=case_payload)
    case_id = created.json()["id"]

    deleted = client.delete(f"/cases/{case_id}")

    assert deleted.status_code == 204
    assert client.get(f"/cases/{case_id}").status_code == 404
