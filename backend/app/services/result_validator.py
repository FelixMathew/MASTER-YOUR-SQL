from collections import Counter
from datetime import date, datetime
from decimal import Decimal
import re
from typing import Any, Dict, List, Optional, Tuple


def _strip_explain_timings(rows: List[List[Any]]) -> List[List[Any]]:
    """Strip non-deterministic timing/memory lines from EXPLAIN ANALYZE QUERY PLAN output."""
    cleaned: List[List[Any]] = []
    for row in rows:
        line = str(row[0]) if row else ""
        if line.strip().startswith(("Planning Time:", "Execution Time:")):
            continue
        line = re.sub(r"\s*\(actual time=[^)]+\)", "", line)
        line = re.sub(r"cost=\d+\.\d+\.\.\d+\.\d+", "cost=*", line)
        cleaned.append([line])
    return cleaned


def normalize_cell(value: Any) -> Any:
    """Normalize PostgreSQL Python values for fair semantic comparison."""
    if value is None:
        return ("null", None)
    if isinstance(value, bool):
        return ("bool", value)
    if isinstance(value, (int, float, Decimal)):
        # Normalize 40, 40.0, Decimal('40.00') -> canonical float/int representation
        dec = Decimal(str(value))
        if dec == dec.to_integral_value():
            return ("num", int(dec))
        return ("num", float(round(dec, 6)))
    if isinstance(value, datetime):
        return ("dt", value.isoformat())
    if isinstance(value, date):
        return ("date", value.isoformat())
    if isinstance(value, (list, dict)):
        return ("json", repr(value))
    return ("str", str(value).strip())


def normalize_rows(rows: List[List[Any]]) -> List[Tuple[Any, ...]]:
    return [tuple(normalize_cell(cell) for cell in row) for row in rows]


def compare_query_results(
    user_columns: List[str],
    user_rows: List[List[Any]],
    expected_columns: List[str],
    expected_rows: List[List[Any]],
    *,
    order_sensitive: bool = False,
    strict_column_names: bool = False,
) -> Dict[str, Any]:
    """
    Compare learner query output against expected PostgreSQL result set.
    Does not depend on SQL formatting, whitespace, or keyword casing.
    """
    u_cols = [c.lower().strip() for c in user_columns]
    e_cols = [c.lower().strip() for c in expected_columns]

    if u_cols == ["query plan"] and e_cols == ["query plan"]:
        user_rows = _strip_explain_timings(user_rows)
        expected_rows = _strip_explain_timings(expected_rows)

    if len(u_cols) != len(e_cols):
        return {
            "is_correct": False,
            "reason": "column_count_mismatch",
            "feedback": (
                f"Expected {len(e_cols)} column(s) ({', '.join(expected_columns)}), "
                f"but your query returned {len(u_cols)} column(s) ({', '.join(user_columns) or 'none'})."
            ),
        }

    # Check column names or allow reordering if strict_column_names is False and names match
    col_perm: Optional[List[int]] = None
    if u_cols != e_cols:
        if strict_column_names:
            return {
                "is_correct": False,
                "reason": "column_name_mismatch",
                "feedback": (
                    f"Column names or order differ. Expected ({', '.join(expected_columns)}), "
                    f"got ({', '.join(user_columns)}). Check column aliases (AS) or SELECT list order."
                ),
            }
        # If same set of column names in a different order, remap columns;
        # otherwise compare positional columns while gently noting alias difference if rows fail.
        if sorted(u_cols) == sorted(e_cols) and len(set(u_cols)) == len(u_cols):
            col_perm = [u_cols.index(ec) for ec in e_cols]

    mapped_user_rows = (
        [[row[idx] for idx in col_perm] for row in user_rows]
        if col_perm is not None
        else user_rows
    )

    norm_user = normalize_rows(mapped_user_rows)
    norm_expected = normalize_rows(expected_rows)

    if len(norm_user) != len(norm_expected):
        return {
            "is_correct": False,
            "reason": "row_count_mismatch",
            "feedback": (
                f"Expected {len(norm_expected)} row(s), but your query returned {len(norm_user)} row(s). "
                "Review your WHERE filter, JOIN type, GROUP BY, or LIMIT clause."
            ),
        }

    if order_sensitive:
        if norm_user == norm_expected:
            return {
                "is_correct": True,
                "reason": "exact_match",
                "feedback": "Great job! Your query returned the exact expected rows in the right order.",
            }
        if Counter(norm_user) == Counter(norm_expected):
            return {
                "is_correct": False,
                "reason": "order_mismatch",
                "feedback": (
                    "Your query returned the right rows and values, but in a different order. "
                    "Check your ORDER BY clause (ASC vs DESC)."
                ),
            }
    else:
        if Counter(norm_user) == Counter(norm_expected):
            return {
                "is_correct": True,
                "reason": "set_match",
                "feedback": "Correct! Your result set matches the expected data.",
            }

    # Find first differing row for helpful feedback
    for idx, (u_row, e_row) in enumerate(zip(norm_user, norm_expected), start=1):
        if u_row != e_row:
            return {
                "is_correct": False,
                "reason": "value_mismatch",
                "feedback": (
                    f"Row {idx} differs from the expected output. "
                    "Compare your selected columns, expressions, NULL handling, or filter values."
                ),
            }

    return {
        "is_correct": False,
        "reason": "duplicate_mismatch",
        "feedback": "Row values or duplicate counts do not match the expected result. Check DISTINCT or JOIN conditions.",
    }
