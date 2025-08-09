"""
Arrow Main - Entry point for the Arrow AI management system.
"""

import asyncio
import logging
import json
from pathlib import Path
from typing import Dict, Any
from .core import ArrowCore

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def load_config(config_path: str = "config.json") -> Dict[str, Any]:
    """Load configuration from file."""
    config_file = Path(config_path)
    
    if config_file.exists():
        with open(config_file, 'r') as f:
            return json.load(f)
    
    # Default configuration
    return {
        "database": {
            "database_url": "sqlite+aiosqlite:///arrow.db",
            "redis_url": "redis://localhost:6379"
        },
        "datasets": {
            "data_path": "./data"
        },
        "models": {
            "default_models": [
                {
                    "model_id": "default_text_model",
                    "model_type": "custom",
                    "model_path": "./models/default",
                    "max_tokens": 2048,
                    "temperature": 0.7,
                    "enabled": True
                }
            ]
        },
        "rules": {
            "default_rules": []
        },
        "server": {
            "host": "localhost",
            "port": 8080
        }
    }

async def main():
    """Main entry point for Arrow system."""
    logger.info("Starting Arrow AI Management System...")
    
    # Load configuration
    config = load_config()
    
    # Initialize Arrow core
    arrow = ArrowCore(config)
    
    try:
        # Initialize the system
        await arrow.initialize()
        
        # Start the Rust backend server (if available)
        try:
            import subprocess
            rust_backend = subprocess.Popen(
                ["cargo", "run", "--release"],
                cwd="./rust-backend",
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE
            )
            logger.info("Rust backend server started")
        except Exception as e:
            logger.warning(f"Could not start Rust backend: {e}")
        
        # Keep the system running
        logger.info("Arrow system is running...")
        logger.info(f"System status: {arrow.get_system_status()}")
        
        # In a real implementation, this would start the web server
        # For now, we'll just keep it running
        try:
            while True:
                await asyncio.sleep(10)
                status = arrow.get_system_status()
                logger.debug(f"System heartbeat: {status['initialized']}")
        except KeyboardInterrupt:
            logger.info("Received shutdown signal")
        
    except Exception as e:
        logger.error(f"Error running Arrow system: {e}")
        raise
    
    finally:
        # Graceful shutdown
        await arrow.shutdown()
        logger.info("Arrow system shutdown complete")

if __name__ == "__main__":
    asyncio.run(main())
