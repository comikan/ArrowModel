use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use warp::Filter;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use chrono::{DateTime, Utc};

mod api;
mod models;
mod python_bridge;

use api::*;
use models::*;
use python_bridge::PythonBridge;

#[derive(Debug, Clone)]
pub struct AppState {
    pub python_bridge: Arc<PythonBridge>,
    pub models: Arc<RwLock<HashMap<String, ModelInfo>>>,
    pub datasets: Arc<RwLock<HashMap<String, DatasetInfo>>>,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Initialize tracing
    tracing_subscriber::init();
    
    tracing::info!("Starting Arrow Rust Backend Server...");
    
    // Initialize Python bridge
    let python_bridge = Arc::new(PythonBridge::new()?);
    
    // Initialize application state
    let app_state = AppState {
        python_bridge,
        models: Arc::new(RwLock::new(HashMap::new())),
        datasets: Arc::new(RwLock::new(HashMap::new())),
    };
    
    // CORS configuration
    let cors = warp::cors()
        .allow_any_origin()
        .allow_headers(vec!["content-type", "authorization"])
        .allow_methods(vec!["GET", "POST", "PUT", "DELETE", "OPTIONS"]);
    
    // Static files route
    let static_files = warp::path("static")
        .and(warp::fs::dir("../web/"));
    
    // Root route serves the main HTML
    let root = warp::path::end()
        .and(warp::fs::file("../web/index.html"));
    
    // API routes
    let api_routes = api::routes(app_state.clone());
    
    // Combine all routes
    let routes = root
        .or(static_files)
        .or(api_routes)
        .with(cors)
        .with(warp::log("arrow_backend"));
    
    tracing::info!("Server starting on http://localhost:8080");
    
    warp::serve(routes)
        .run(([127, 0, 0, 1], 8080))
        .await;
    
    Ok(())
}
