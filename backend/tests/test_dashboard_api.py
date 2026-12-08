from datetime import datetime, timedelta, timezone


def test_dashboard_summary_empty_database(client):
    response = client.get("/dashboard/summary")

    assert response.status_code == 200
    assert response.json() == {
        "total_cases": 0,
        "pending_reviews": 0,
        "missing_information": 0,
        "completed": 0,
        "recent_cases": [],
    }


def test_dashboard_summary_uses_persisted_cases_and_real_ordering(client):
    from app.database import get_db
    from app.models import Case

    base_payload = {
        "client_name": "Case",
        "client_type": "individual",
        "occupation": "Engineer",
        "account_purpose": "Savings",
        "expected_activity": "Monthly transfers",
        "source_of_funds": "Salary",
        "documents": [{"name": "identity.pdf"}],
        "screening_results": "No matches",
        "transaction_context": None,
        "status": "pending",
    }

    case_ids = []
    statuses = ["pending", "in_review", "completed", "pending", "completed", "in_review"]
    for index, status in enumerate(statuses):
        payload = {**base_payload, "client_name": f"Case {index + 1}", "status": status}
        if index == 1:
            payload["documents"] = []
            payload["screening_results"] = None
            payload["account_purpose"] = None
        if index == 3:
            payload["occupation"] = None
        response = client.post("/cases/", json=payload)
        assert response.status_code == 201
        case_ids.append(response.json()["id"])

    now = datetime.now(timezone.utc)
    db_generator = client.app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        for index, case_id in enumerate(case_ids):
            case = db.get(Case, case_id)
            if index < 3:
                case.updated_at = now - timedelta(days=index)
            else:
                case.updated_at = now - timedelta(days=3)
        db.commit()
    finally:
        db_generator.close()

    response = client.get("/dashboard/summary")

    assert response.status_code == 200
    summary = response.json()
    assert summary["total_cases"] == 6
    assert summary["pending_reviews"] == 2
    assert summary["completed"] == 2
    assert summary["missing_information"] == 2
    assert len(summary["recent_cases"]) == 5

    recent = summary["recent_cases"]
    assert [entry["id"] for entry in recent[:3]] == [case_ids[0], case_ids[1], case_ids[2]]
    tied_ids = sorted(case_ids[3:])
    assert [entry["id"] for entry in recent[3:]] == tied_ids[:2]

    for entry in recent:
        assert set(entry) == {
            "id",
            "client_name",
            "account_purpose",
            "status",
            "updated_at",
            "missing_information",
        }
        expected_purpose = None if entry["id"] == case_ids[1] else "Savings"
        assert entry["account_purpose"] == expected_purpose
