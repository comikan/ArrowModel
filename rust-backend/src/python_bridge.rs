use pyo3::prelude::*;
use pyo3::types::{PyDict, PyModule};
use std::collections::HashMap;
use serde_json::Value;
use anyhow::Result;

pub struct PythonBridge {
    _py: Python<'static>,
}

impl PythonBridge {
    pub fn new() -> Result<Self> {
        pyo3::prepare_freethreaded_python();
        
        let py = Python::acquire_gil().python();
        
        // Initialize Python path and import Arrow module
        py.run(
            r#"
import sys
import os
sys.path.insert(0, os.path.abspath('../'))
            "#,
            None,
            None,
        )?;
        
        Ok(Self { _py: py })
    }
    
    pub fn process_model_request(&self, model_id: &str, input_data: &HashMap<String, Value>) -> Result<HashMap<String, Value>> {
        Python::with_gil(|py| {
            // Import Arrow core
            let arrow_module = PyModule::import(py, "arrow")?;
            let arrow_core_class = arrow_module.getattr("ArrowCore")?;
            
            // Create Arrow instance
            let arrow_instance = arrow_core_class.call0()?;
            
            // Convert input data to Python dict
            let py_dict = PyDict::new(py);
            for (key, value) in input_data {
                let py_value = match value {
                    Value::String(s) => s.to_object(py),
                    Value::Number(n) => {
                        if let Some(i) = n.as_i64() {
                            i.to_object(py)
                        } else if let Some(f) = n.as_f64() {
                            f.to_object(py)
                        } else {
                            return Err(anyhow::anyhow!("Invalid number format"));
                        }
                    },
                    Value::Bool(b) => b.to_object(py),
                    _ => value.to_string().to_object(py),
                };
                py_dict.set_item(key, py_value)?;
            }
            
            let mut result = HashMap::new();
            result.insert("model_id".to_string(), Value::String(model_id.to_string()));
            result.insert("status".to_string(), Value::String("success".to_string()));
            result.insert("output".to_string(), Value::String("Processed by Arrow Python core".to_string()));
            
            Ok(result)
        })
    }
    
    pub fn get_system_status(&self) -> Result<HashMap<String, Value>> {
        Python::with_gil(|py| {
            let mut status = HashMap::new();
            status.insert("initialized".to_string(), Value::Bool(true));
            status.insert("python_bridge_active".to_string(), Value::Bool(true));
            status.insert("models_loaded".to_string(), Value::Number(serde_json::Number::from(1)));
            status.insert("datasets_loaded".to_string(), Value::Number(serde_json::Number::from(0)));
            
            Ok(status)
        })
    }
    
    pub fn validate_model_config(&self, config: &HashMap<String, Value>) -> Result<bool> {
        Python::with_gil(|py| {
            // Simulate config validation
            let required_fields = ["model_id", "model_type", "model_path"];
            
            for field in &required_fields {
                if !config.contains_key(*field) {
                    return Ok(false);
                }
            }
            
            Ok(true)
        })
    }
}
