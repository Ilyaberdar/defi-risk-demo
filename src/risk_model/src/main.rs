mod model;
mod dataset;
mod train;
mod infer;
mod utils;
mod config;

use anyhow::Result;

fn main() -> Result<()> {
    env_logger::init();
    println!("Risk Engine Model – training or inference entrypoint");
    Ok(())
}
