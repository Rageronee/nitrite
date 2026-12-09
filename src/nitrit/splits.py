"""Group-based cross-validation splitters to prevent data leakage across electrodes/batches.

Methodological rule:
Curves originating from the same physical group (e.g., ``electrode_id`` or
``batch_id``) must NEVER appear in both training and test partitions of any fold.
If the number of available groups is smaller than ``n_splits``, a warning is
emitted and the splitter falls back to ``LeaveOneGroupOut`` rather than forcing
an invalid split configuration.
"""

from __future__ import annotations

import warnings
from dataclasses import dataclass
from typing import Literal

import numpy as np
import pandas as pd
from sklearn.model_selection import GroupKFold, LeaveOneGroupOut

ValidationStrategy = Literal["group_kfold", "leave_one_group_out"]


@dataclass(frozen=True)
class GroupSplitPlan:
    """Resolved group-based CV splits and strategy metadata."""

    requested_strategy: ValidationStrategy
    resolved_strategy: ValidationStrategy
    n_groups: int
    n_folds: int
    folds: list[tuple[np.ndarray, np.ndarray]]


def validate_groups_array(groups: pd.Series | np.ndarray | list[str]) -> np.ndarray:
    """Validate and normalize group identifiers into a 1D string array."""
    arr = np.asarray(groups)
    if arr.ndim != 1:
        raise ValueError(f"groups must be 1D; got shape {arr.shape}.")
    if arr.size == 0:
        raise ValueError("groups must not be empty.")
    if pd.isna(arr).any():
        raise ValueError("groups contains missing (NaN/None) values.")

    normalized = np.asarray([str(g).strip() for g in arr], dtype=object)
    if any(g == "" for g in normalized):
        raise ValueError("groups contains empty string values.")
    return normalized


def verify_no_group_overlap(
    groups: np.ndarray,
    train_idx: np.ndarray,
    test_idx: np.ndarray,
) -> None:
    """Assert that training and testing indices share zero group identifiers."""
    train_groups = set(groups[train_idx].tolist())
    test_groups = set(groups[test_idx].tolist())
    overlap = train_groups.intersection(test_groups)
    if overlap:
        raise AssertionError(
            f"Data leakage detected: overlapping group(s) {sorted(overlap)} "
            "between train and test partitions."
        )


def generate_group_splits(
    groups: pd.Series | np.ndarray | list[str],
    *,
    strategy: ValidationStrategy = "group_kfold",
    n_splits: int = 5,
    fallback_strategy: ValidationStrategy = "leave_one_group_out",
) -> GroupSplitPlan:
    """Build group-based CV train/test index pairs without group overlap.

    Args:
        groups: 1D sequence of group identifiers (e.g., ``electrode_id``).
        strategy: Requested CV strategy (``"group_kfold"`` or ``"leave_one_group_out"``).
        n_splits: Desired number of folds when using ``group_kfold``.
        fallback_strategy: Fallback strategy if ``n_groups < n_splits``.

    Returns:
        ``GroupSplitPlan`` containing the resolved strategy and list of ``(train_idx, test_idx)``.
    """
    if strategy not in {"group_kfold", "leave_one_group_out"}:
        raise ValueError(
            f"Unsupported validation strategy '{strategy}'. "
            "Expected 'group_kfold' or 'leave_one_group_out'."
        )
    if fallback_strategy not in {"group_kfold", "leave_one_group_out"}:
        raise ValueError(f"Unsupported fallback_strategy '{fallback_strategy}'.")
    if n_splits < 2:
        raise ValueError("n_splits must be >= 2.")

    group_arr = validate_groups_array(groups)
    unique_groups = np.unique(group_arr)
    n_groups = len(unique_groups)

    if n_groups < 2:
        raise ValueError(
            f"At least 2 distinct groups are required for group CV; found {n_groups}."
        )

    resolved_strategy: ValidationStrategy = strategy
    effective_splits = n_splits

    if strategy == "group_kfold" and n_groups < n_splits:
        warnings.warn(
            f"Requested GroupKFold(n_splits={n_splits}) but only {n_groups} distinct "
            f"group(s) are available. Falling back to '{fallback_strategy}'.",
            UserWarning,
            stacklevel=2,
        )
        if fallback_strategy == "leave_one_group_out":
            resolved_strategy = "leave_one_group_out"
        else:
            effective_splits = n_groups

    if resolved_strategy == "leave_one_group_out":
        splitter = LeaveOneGroupOut()
    else:
        splitter = GroupKFold(n_splits=effective_splits)

    dummy_X = np.zeros((len(group_arr), 1), dtype=float)
    folds: list[tuple[np.ndarray, np.ndarray]] = []
    for train_idx, test_idx in splitter.split(dummy_X, groups=group_arr):
        verify_no_group_overlap(group_arr, train_idx, test_idx)
        folds.append((train_idx, test_idx))

    return GroupSplitPlan(
        requested_strategy=strategy,
        resolved_strategy=resolved_strategy,
        n_groups=n_groups,
        n_folds=len(folds),
        folds=folds,
    )
