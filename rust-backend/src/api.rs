use warp::{Filter, Reply};
use std::convert::Infallible;
use std::collections::HashMap;
use chrono::Utc;
use crate::{AppState, models::*};

pub fn routes(
    app_state: AppState,
) -> impl Filter<Extract = impl Reply, Error = warp::Rejection> + Clone {
    let api = warp::path("api");
    
    // Health check
    let health = api
        .and(warp::path("health"))
        .and(warp::path::end())
        .and(warp::get())
        .and(with_state(app_state.clone()))
        .and_then(health_handler);
    
    // System status
    let status = api
        .and(warp::path("status"))
        .and(warp::path::end())
        .and(warp::get())
        .and(with_state(app_state.clone()))
        .and_then(status_handler);
    
    // Models endpoints
    let models_list = api
        .and(warp::path("models"))
        .and(warp::path::end())
        .and(warp::get())
        .and(with_state(app_state.clone()))
        .and_then(list_models_handler);
    
    let models_create = api
        .and(warp::path("models"))
        .and(warp::path::end())
        .and(warp::post())
        .and(warp::body::json())
        .and(with_state(app_state.clone()))
        .and_then(create_model_handler);
    
    let models_process = api
        .and(warp::path("models"))
        .and(warp::path("process"))
        .and(warp::path::end())
        .and(warp::post())
        .and(warp::body::json())
        .and(with_state(app_state.clone()))
        .and_then(process_model_handler);
    
    // Datasets endpoints
    let datasets_list = api
        .and(warp::path("datasets"))
        .and(warp::path::end())
        .and(warp::get())
        .and(with_state(app_state.clone()))
        .and_then(list_datasets_handler);
    
    let datasets_create = api
        .and(warp::path("datasets"))
        .and(warp::path::end())
        .and(warp::post())
        .and(warp::body::json())
        .and(with_state(app_state.clone()))
        .and_then(create_dataset_handler);
    
    health
        .or(status)
        .or(models_list)
        .or(models_create)
        .or(models_process)
        .or(datasets_list)
        .or(datasets_create)
}

fn with_state(
    state: AppState,
) -> impl Filter<Extract = (AppState,), Error = Infallible> + Clone {
    warp::any().map(move || state.clone())
}

async fn health_handler(state: AppState) -> Result<impl Reply, Infallible> {
    let response = ApiResponse::success("Arrow Backend is healthy");
    Ok(warp::reply::json(&response))
}

async fn status_handler(state: AppState) -> Result<impl Reply, Infallible> {
    let models_count = state.models.read().await.len();
    let datasets_count = state.datasets.read().await.len();
    
    let python_status = state.python_bridge.get_system_status()
        .unwrap_or_else(|_| HashMap::new());
    
    let status = SystemStatus {
        initialized: true,
        models_loaded: models_count,
        datasets_loaded: datasets_count,
        rules_active: 3, // Default built-in rules
        uptime_seconds: 0, // Would track actual uptime
        memory_usage_mb: 0.0, // Would track actual memory usage
    };
    
    let response = ApiResponse::success(status);
    Ok(warp::reply::json(&response))
}

async fn list_models_handler(state: AppState) -> Result<impl Reply, Infallible> {
    let models = state.models.read().await;
    let model_list: Vec<&ModelInfo> = models.values().collect();
    
    let response = ApiResponse::success(model_list);
    Ok(warp::reply::json(&response))
}

async fn create_model_handler(
    request: CreateModelRequest,
    state: AppState,
) -> Result<impl Reply, Infallible> {
    let mut config_map = HashMap::new();
    if let Some(config) = request.config {
        config_map = config;
    }
    
    // Validate config through Python bridge
    let validation_result = state.python_bridge.validate_model_config(&config_map);
    
    match validation_result {
        Ok(true) => {
            let model_info = ModelInfo {
                model_id: request.model_id.clone(),
                model_type: request.model_type,
                model_path: request.model_path,
                config: config_map,
                enabled: true,
                created_at: Utc::now(),
                updated_at: Utc::now(),
            };
            
            state.models.write().await.insert(request.model_id, model_info.clone());
            
            let response = ApiResponse::success(model_info);
            Ok(warp::reply::json(&response))
        }
        _ => {
            let response = ApiResponse::<()>::error("Invalid model configuration".to_string());
            Ok(warp::reply::json(&response))
        }
    }
}

async fn process_model_handler(
    request: ModelRequest,
    state: AppState,
) -> Result<impl Reply, Infallible> {
    let start_time = std::time::Instant::now();
    
    // Check if model exists
    let models = state.models.read().await;
    if !models.contains_key(&request.model_id) {
        let response = ApiResponse::<()>::error("Model not found".to_string());
        return Ok(warp::reply::json(&response));
    }
    drop(models);
    
    // Prepare input data
    let mut input_data = HashMap::new();
    input_data.insert("input".to_string(), serde_json::Value::String(request.input));
    
    if let Some(params) = request.parameters {
        for (key, value) in params {
            input_data.insert(key, value);
        }
    }
    
    // Process through Python bridge
    match state.python_bridge.process_model_request(&request.model_id, &input_data) {
        Ok(result) => {
            let processing_time = start_time.elapsed().as_millis() as u64;
            
            let model_response = ModelResponse {
                model_id: request.model_id,
                output: serde_json::to_value(result).unwrap_or(serde_json::Value::Null),
                status: "success".to_string(),
                processing_time_ms: processing_time,
                timestamp: Utc::now(),
            };
            
            let response = ApiResponse::success(model_response);
            Ok(warp::reply::json(&response))
        }
        Err(e) => {
            let response = ApiResponse::<()>::error(format!("Processing failed: {}", e));
            Ok(warp::reply::json(&response))
        }
    }
}

async fn list_datasets_handler(state: AppState) -> Result<impl Reply, Infallible> {
    let datasets = state.datasets.read().await;
    let dataset_list: Vec<&DatasetInfo> = datasets.values().collect();
    
    let response = ApiResponse::success(dataset_list);
    Ok(warp::reply::json(&response))
}

async fn create_dataset_handler(
    request: CreateDatasetRequest,
    state: AppState,
) -> Result<impl Reply, Infallible> {
    let mut metadata_map = HashMap::new();
    if let Some(metadata) = request.metadata {
        metadata_map = metadata;
    }
    
    let dataset_info = DatasetInfo {
        dataset_id: request.dataset_id.clone(),
        source: request.source,
        metadata: metadata_map,
        num_rows: 0,
        columns: vec![],
        created_at: Utc::now(),
        updated_at: Utc::now(),
    };
    
    state.datasets.write().await.insert(request.dataset_id, dataset_info.clone());
    
    let response = ApiResponse::success(dataset_info);
    Ok(warp::reply::json(&response))
}
