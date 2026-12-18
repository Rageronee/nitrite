"""Unit tests for the FastAPI wrapper in ``api/main.py``."""

from __future__ import annotations

from api.main import app
from fastapi.testclient import TestClient

from nitrit.synth import SyntheticCVConfig, generate_synthetic_cv_dataset

client = TestClient(app)


def _sample_curves_payload() -> list[dict[str, object]]:
    res = client.post(
        "/data/synthetic",
        json={
            "random_seed": 42,
            "n_electrodes": 3,
            "n_batches": 1,
            "concentrations_uM": [0.0, 25.0, 50.0, 100.0],
            "n_points_per_half": 25,
        },
    )
    assert res.status_code == 200
    return res.json()["curves"]


def test_health_endpoint() -> None:
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["data_status"] == "awaiting_brin_data"
    assert "random_forest" in body["supported_models"]


def test_synthetic_endpoint_labels_provenance() -> None:
    res = client.post(
        "/data/synthetic",
        json={
            "random_seed": 7,
            "n_electrodes": 3,
            "n_batches": 1,
            "concentrations_uM": [0.0, 10.0, 50.0],
            "n_points_per_half": 20,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_synthetic"] is True
    assert "SYNTHETIC / TEST ONLY" in body["provenance_banner"]
    assert body["summary"]["n_curves"] == 9
    assert len(body["curves"]) == 9


def test_synthetic_endpoint_plausible_cv_preset() -> None:
    res = client.post(
        "/data/synthetic",
        json={
            "random_seed": 7,
            "n_electrodes": 2,
            "n_batches": 1,
            "concentrations_uM": [0.0, 50.0],
            "n_points_per_half": 25,
            "noise_std_a": 5e-7,
            "preset": "plausible_cv",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_synthetic"] is True
    assert body["summary"]["n_curves"] == 4


def test_validate_csv_upload_in_memory() -> None:
    df = generate_synthetic_cv_dataset(
        SyntheticCVConfig(
            random_seed=11,
            n_electrodes=2,
            n_batches=1,
            concentrations_uM=(0.0, 50.0),
            n_points_per_half=15,
        )
    )
    csv_bytes = df.to_csv(index=False).encode("utf-8")
    res = client.post(
        "/data/validate",
        files={"file": ("synthetic_test.csv", csv_bytes, "text/csv")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["summary"]["n_curves"] == 4
    assert body["is_synthetic"] is True


def test_validate_csv_rejects_invalid_schema() -> None:
    bad_csv = b"curve_id,potential_v,current_a\nc1,0.1,0.2\n"
    res = client.post(
        "/data/validate",
        files={"file": ("bad.csv", bad_csv, "text/csv")},
    )
    assert res.status_code == 422
    assert "Missing required column" in res.json()["detail"]


def test_preprocess_preview_endpoint() -> None:
    curves = _sample_curves_payload()
    res = client.post(
        "/preprocess/preview",
        json={
            "curves": curves,
            "branch": "forward",
            "n_points": 40,
            "airpls_lam": 100000.0,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body["potential_grid_v"]) == 40
    assert len(body["resampled_none_a"]) == 40
    assert len(body["airpls_corrected_a"]) == 40
    assert len(body["airpls_baseline_a"]) == 40


def test_train_group_cv_endpoint() -> None:
    curves = _sample_curves_payload()
    res = client.post(
        "/train/group-cv",
        json={
            "curves": curves,
            "model_name": "random_forest",
            "n_splits": 3,
            "nested_cv": False,
            "n_points": 30,
            "baseline_method": "none",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["model_name"] == "random_forest"
    assert body["is_synthetic"] is True
    assert body["n_folds"] == 3
    assert len(body["residuals"]) == len(curves)
    assert "rmse" in body["metrics"]


def test_explain_shap_and_permutation_endpoints() -> None:
    curves = _sample_curves_payload()
    shap_res = client.post(
        "/explain/shap",
        json={
            "curves": curves,
            "model_name": "random_forest",
            "feature_representation": "peak",
            "n_points": 30,
            "top_k": 5,
        },
    )
    assert shap_res.status_code == 200
    shap_body = shap_res.json()
    assert shap_body["explainer_type"] == "TreeExplainer"
    assert len(shap_body["top_features"]) == 5
    assert shap_body["limitations_note"]

    perm_res = client.post(
        "/explain/permutation",
        json={
            "curves": curves,
            "model_name": "baseline_single_peak",
            "n_permutations": 2,
            "n_splits": 3,
            "n_points": 30,
        },
    )
    assert perm_res.status_code == 200
    perm_body = perm_res.json()
    assert len(perm_body["permuted_rmse_scores"]) == 2
    assert 0.0 < perm_body["empirical_p_value_rmse"] <= 1.0

