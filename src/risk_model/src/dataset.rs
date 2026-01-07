use candle_core::{Tensor, Device, DType};
use serde::Deserialize;
use anyhow::{Result};

/// One row from CSV (one historical snapshot of a protocol)
#[derive(Debug, Clone, Deserialize)]
pub struct Sample {
    pub tvl: f32,
    pub whale_ratio: f32,
    pub admin_tx_freq: f32,
    pub stablecoin_deviation: f32,
    pub label: f32, // 0 = normal, 1 = scam / high risk
}

/// Loads dataset from samples.csv
pub fn load_csv(path: &str) -> Result<Vec<Sample>> {
    let mut rdr = csv::Reader::from_path(path)?;
    let mut samples = Vec::new();

    for result in rdr.deserialize() {
        let record: Sample = result?;
        samples.push(record);
    }

    Ok(samples)
}

/// Simple linear normalization to [0, 1]
fn normalize(v: f32, min: f32, max: f32) -> f32 {
    ((v - min) / (max - min)).clamp(0.0, 1.0)
}

/// Converts Vec<Sample> into Candle tensors placed on selected device.
/// Returns: Ok((X, Y))
/// - X: [N, 4]
/// - Y: [N, 1]
pub fn to_tensor(samples: &[Sample], device: &Device) -> Result<(Tensor, Tensor)> {
    let n = samples.len();
    let feature_dim = 4;

    let mut features = Vec::with_capacity(n * feature_dim);
    let mut labels = Vec::with_capacity(n);

    // normalisation ranges
    let (tvl_min, tvl_max) = (1_000.0, 10_000_000_000.0);
    let (whale_min, whale_max) = (0.0, 1.0);
    let (tx_min, tx_max) = (0.0, 500.0);
    let (dev_min, dev_max) = (0.0, 0.2);

    for s in samples {
        features.push(normalize(s.tvl, tvl_min, tvl_max));
        features.push(normalize(s.whale_ratio, whale_min, whale_max));
        features.push(normalize(s.admin_tx_freq, tx_min, tx_max));
        features.push(normalize(s.stablecoin_deviation, dev_min, dev_max));

        labels.push(s.label);
    }

    let x = Tensor::from_vec(features, (n, feature_dim), device)?
        .to_dtype(DType::F32)?;

    let y = Tensor::from_vec(labels, (n, 1), device)?
        .to_dtype(DType::F32)?;

    Ok((x, y))
}
