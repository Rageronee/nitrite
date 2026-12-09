"""Strict anti-data-leakage verification tests."""

import numpy as np

from nitrit.models import get_model_spec
from nitrit.preprocess import CVSignalPreprocessor
from nitrit.splits import generate_group_splits, verify_no_group_overlap
from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset


def test_scaler_does_not_learn_from_test_data() -> None:
    """Verify StandardScaler mean_ and scale_ depend exclusively on X_train."""
    rng = np.random.default_rng(42)
    X_train = rng.normal(loc=5.0, scale=2.0, size=(20, 4))
    y_train = 2.0 * X_train[:, 0] + 1.0

    X_test_normal = rng.normal(loc=5.0, scale=2.0, size=(10, 4))
    X_test_extreme = rng.normal(loc=1_000_000.0, scale=500.0, size=(10, 4))

    spec = get_model_spec("linear_regression_multifeature")
    pipe_a = spec.pipeline.fit(X_train, y_train)
    scaler = pipe_a.named_steps["scaler"]

    np.testing.assert_allclose(scaler.mean_, X_train.mean(axis=0), rtol=1e-12, atol=1e-12)
    np.testing.assert_allclose(
        scaler.scale_, X_train.std(axis=0, ddof=0), rtol=1e-12, atol=1e-12
    )

    # Predicting on extreme test values must not mutate fitted scaler parameters.
    _ = pipe_a.predict(X_test_normal)
    mean_before = scaler.mean_.copy()
    scale_before = scaler.scale_.copy()
    _ = pipe_a.predict(X_test_extreme)

    np.testing.assert_array_equal(scaler.mean_, mean_before)
    np.testing.assert_array_equal(scaler.scale_, scale_before)


def test_outer_and_inner_folds_never_share_groups() -> None:
    """Verify zero group overlap across both outer and inner CV loops."""
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(
            random_seed=11,
            n_electrodes=6,
            n_batches=2,
            concentrations_uM=(0.0, 25.0, 50.0),
            n_points_per_half=20,
        )
    )
    curve_meta = df.groupby("curve_id", sort=False).first().reset_index()
    groups = curve_meta["electrode_id"].to_numpy()

    outer = generate_group_splits(groups, strategy="group_kfold", n_splits=3)
    for train_idx, test_idx in outer.folds:
        verify_no_group_overlap(groups, train_idx, test_idx)
        train_groups = groups[train_idx]
        inner = generate_group_splits(train_groups, strategy="group_kfold", n_splits=3)
        for in_train_idx, in_val_idx in inner.folds:
            verify_no_group_overlap(train_groups, in_train_idx, in_val_idx)


def test_preprocessor_grid_unaffected_by_test_potential_range() -> None:
    """Verify CVSignalPreprocessor.fit ignores test set potential bounds."""
    train_df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(random_seed=1, n_electrodes=2, concentrations_uM=(10.0,), v_min=-0.1, v_max=0.9)
    )
    test_df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(random_seed=2, n_electrodes=1, concentrations_uM=(10.0,), v_min=-0.8, v_max=1.8)
    )

    prep = CVSignalPreprocessor(branch="forward", n_points=50).fit(train_df)
    assert np.isclose(prep.fitted_v_min_, -0.1)
    assert np.isclose(prep.fitted_v_max_, 0.9)

    grid_before = prep.potential_grid_v_.copy()
    _ = prep.transform(test_df)
    np.testing.assert_array_equal(prep.potential_grid_v_, grid_before)
