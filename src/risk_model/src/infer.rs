use anyhow::Result;
use candle_core::{Tensor, DType, Device};
use candle_nn::{VarMap, VarBuilder};
use crate::model::RiskNet;

fn normalize(v: f32, min: f32, max: f32) -> f32 {
    ((v - min) / (max - min)).clamp(0.0, 1.0)
}

pub fn infer(
    model_path: &str,
    tvl: f32,
    whale_ratio: f32,
    admin_tx_freq: f32,
    stable_dev: f32,
    device: Device,
) -> Result<f32> {
    // --- Normalization ranges ---
    let (tvl_min, tvl_max) = (1_000.0, 10_000_000_000.0);
    let (whale_min, whale_max) = (0.0, 1.0);
    let (tx_min, tx_max) = (0.0, 500.0);
    let (dev_min, dev_max) = (0.0, 0.2);

    let input_vec = vec![
        normalize(tvl, tvl_min, tvl_max),
        normalize(whale_ratio, whale_min, whale_max),
        normalize(admin_tx_freq, tx_min, tx_max),
        normalize(stable_dev, dev_min, dev_max),
    ];

    let input = Tensor::from_vec(input_vec, (1, 4), &device)?
        .to_dtype(DType::F32)?;


    // --- Load model.safetensors ---
    let mut vars = VarMap::new();
    vars.load(model_path)?;
    
    let tensors = candle_core::safetensors::load(model_path, &device)?;
    let vb = VarBuilder::from_tensors(tensors, DType::F32, &device);

    let model = RiskNet::new(vb, 4)?;

    // --- Forward pass ---
    let pred = model.forward(&input)?;
    let score = pred.squeeze(0)?.to_vec0::<f32>()?;

    Ok(score)
}
