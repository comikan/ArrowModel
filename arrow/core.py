"""
Arrow Core - Main orchestration module for the Arrow AI management system.
"""

import asyncio
import logging
from typing import Dict, Any, Optional
from .models import ModelManager
from .datasets import DatasetManager
from .database import DatabaseManager
from .rules import RuleEngine

logger = logging.getLogger(__name__)

class ArrowCore:
    """Main Arrow system orchestrator."""
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        """Initialize Arrow core system."""
        self.config = config or {}
        self.model_manager = ModelManager(self.config.get('models', {}))
        self.dataset_manager = DatasetManager(self.config.get('datasets', {}))
        self.database_manager = DatabaseManager(self.config.get('database', {}))
        self.rule_engine = RuleEngine(self.config.get('rules', {}))
        
        self._initialized = False
        logger.info("Arrow Core initialized")
    
    async def initialize(self):
        """Initialize all Arrow components."""
        if self._initialized:
            return
            
        logger.info("Initializing Arrow system...")
        
        # Initialize components in order
        await self.database_manager.initialize()
        await self.dataset_manager.initialize()
        await self.model_manager.initialize()
        await self.rule_engine.initialize()
        
        self._initialized = True
        logger.info("Arrow system fully initialized")
    
    async def shutdown(self):
        """Gracefully shutdown Arrow system."""
        logger.info("Shutting down Arrow system...")
        
        await self.rule_engine.shutdown()
        await self.model_manager.shutdown()
        await self.dataset_manager.shutdown()
        await self.database_manager.shutdown()
        
        self._initialized = False
        logger.info("Arrow system shutdown complete")
    
    def get_system_status(self) -> Dict[str, Any]:
        """Get current system status."""
        return {
            "initialized": self._initialized,
            "models": self.model_manager.get_status(),
            "datasets": self.dataset_manager.get_status(),
            "database": self.database_manager.get_status(),
            "rules": self.rule_engine.get_status()
        }
    
    async def process_model_request(self, model_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Process a model request through the Arrow system."""
        if not self._initialized:
            raise RuntimeError("Arrow system not initialized")
        
        # Apply rules before processing
        validated_data = await self.rule_engine.validate_request(model_id, data)
        
        # Process through model manager
        result = await self.model_manager.process_request(model_id, validated_data)
        
        # Apply post-processing rules
        final_result = await self.rule_engine.post_process_result(model_id, result)
        
        return final_result
