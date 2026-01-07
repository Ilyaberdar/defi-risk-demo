use anyhow::Result;
use rand::seq::SliceRandom;
use rand::thread_rng;

use crate::config::TrainingConfig;
use crate::dataset::{load_csv, to_tensor};
use crate::model::RiskModel;

use candle_core::{Tensor, IndexOp};
use candle_nn::loss;

pub fn train(cfg: &TrainingConfig) -> Result<()> {
    println!("Loading dataset...");
    let mut samples = load_csv("data/samples.csv")?;

    if samples.is_empty() {
        anyhow::bail!("Dataset is empty — data/samples.csv required.");
    }

    samples.shuffle(&mut thread_rng());

    // Split 80/20
    let split = (samples.len() as f32 * 0.8) as usize;
    let train_samples = &samples[..split];
    let val_samples = &samples[split..];

    let (train_x, train_y) = to_tensor(train_samples, &cfg.device)?;
    let (val_x, val_y) = to_tensor(val_samples, &cfg.device)?;

    let mut model = RiskModel::new(cfg.input_dim, cfg.learning_rate)?;
    println!("Training on device: {:?}", cfg.device);

    // Main training loop
    for epoch in 0..cfg.epochs {
        let train_loss = train_epoch(&mut model, &train_x, &train_y, cfg.batch_size)?;
        let val_loss = eval_epoch(&model, &val_x, &val_y, cfg.batch_size)?;

        println!(
            "Epoch {:03} | train_loss={:.6} | val_loss={:.6}",
            epoch + 1,
            train_loss,
            val_loss
        );
    }

    model.save(&cfg.model_save_path)?;
    println!("Model saved to {}", cfg.model_save_path);

    Ok(())
}

fn train_epoch(
    model: &mut RiskModel,
    x: &Tensor,
    y: &Tensor,
    batch_size: usize,
) -> Result<f32> {
    let mut total = 0.0;
    let mut batches = 0;

    for (xb, yb) in batch_iter(x, y, batch_size)? {
        let loss = model.train_step(&xb, &yb)?;
        total += loss;
        batches += 1;
    }

    Ok(total / batches as f32)
}

/// Validating (without gradient)
fn eval_epoch(
    model: &RiskModel,
    x: &Tensor,
    y: &Tensor,
    batch_size: usize,
) -> Result<f32> {
    let mut total_loss = 0f32;
    let mut n_batches = 0usize;

    for (xb, yb) in batch_iter(x, y, batch_size)? {
        let preds = model.net.forward(&xb)?;
        let loss_t = RiskModel::bce_loss(&preds, &yb)?;
        let loss = loss_t.to_vec0::<f32>()?;
        total_loss += loss;
        n_batches += 1;
    }

    Ok(total_loss / n_batches as f32)
}

fn batch_iter<'a>(
    x: &'a Tensor,
    y: &'a Tensor,
    batch_size: usize,
) -> Result<impl Iterator<Item = (Tensor, Tensor)> + 'a> {
    let n = x.dims()[0];

    Ok((0..n).step_by(batch_size).map(move |start| {
        let end = (start + batch_size).min(n);

        let xb = x.i(start..end).unwrap();
        let yb = y.i(start..end).unwrap();

        (xb, yb)
    }))
}
