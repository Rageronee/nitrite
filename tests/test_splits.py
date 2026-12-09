"""Unit tests for group-based cross-validation splitters."""

import numpy as np
import pytest

from nitrit.splits import (
    generate_group_splits,
    validate_groups_array,
    verify_no_group_overlap,
)


def test_group_kfold_zero_overlap() -> None:
    groups = np.array(["E1", "E1", "E2", "E2", "E3", "E3", "E4", "E4", "E5", "E5"])
    plan = generate_group_splits(groups, strategy="group_kfold", n_splits=5)

    assert plan.resolved_strategy == "group_kfold"
    assert plan.n_groups == 5
    assert plan.n_folds == 5

    all_test = []
    for train_idx, test_idx in plan.folds:
        verify_no_group_overlap(groups, train_idx, test_idx)
        all_test.extend(test_idx.tolist())
    assert sorted(all_test) == list(range(len(groups)))


def test_leave_one_group_out_holds_out_single_group() -> None:
    groups = ["E1", "E1", "E2", "E2", "E3", "E3"]
    plan = generate_group_splits(groups, strategy="leave_one_group_out")

    assert plan.resolved_strategy == "leave_one_group_out"
    assert plan.n_folds == 3
    group_arr = validate_groups_array(groups)
    for train_idx, test_idx in plan.folds:
        verify_no_group_overlap(group_arr, train_idx, test_idx)
        assert len(np.unique(group_arr[test_idx])) == 1


def test_too_few_groups_emits_warning_and_falls_back_to_logo() -> None:
    groups = ["E1", "E1", "E2", "E2", "E3", "E3"]
    with pytest.warns(UserWarning, match="Falling back to 'leave_one_group_out'"):
        plan = generate_group_splits(
            groups,
            strategy="group_kfold",
            n_splits=5,
            fallback_strategy="leave_one_group_out",
        )
    assert plan.resolved_strategy == "leave_one_group_out"
    assert plan.n_folds == 3


def test_invalid_groups_raise_errors() -> None:
    with pytest.raises(ValueError, match="At least 2 distinct groups"):
        generate_group_splits(["E1", "E1", "E1"], strategy="group_kfold", n_splits=2)

    with pytest.raises(ValueError, match="missing"):
        validate_groups_array(["E1", None, "E2"])  # type: ignore[list-item]

    with pytest.raises(AssertionError, match="Data leakage detected"):
        verify_no_group_overlap(
            np.array(["E1", "E2", "E1"]),
            np.array([0, 1]),
            np.array([2]),
        )
