from app.models import Case


REQUIRED_FIELDS = (
    ("occupation", "Occupation"),
    ("account_purpose", "Purpose of account"),
    ("expected_activity", "Expected activity"),
    ("source_of_funds", "Source of funds"),
    ("screening_results", "Screening results"),
)


def get_missing_information(
    case: Case,
    *,
    include_transaction_context: bool = True,
) -> list[str]:
    required_fields = list(REQUIRED_FIELDS)
    if include_transaction_context:
        required_fields.append(("transaction_context", "Transaction context"))

    missing = [
        label
        for field, label in required_fields
        if not getattr(case, field)
    ]

    if not case.documents:
        missing.append("Supporting documents")

    return missing
