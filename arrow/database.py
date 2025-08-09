"""
Arrow Database - Database management and operations.
"""

import asyncio
import logging
from typing import Dict, Any, List, Optional, Union
from sqlalchemy import create_engine, MetaData, Table, Column, Integer, String, Text, DateTime, Boolean, JSON
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.sql import select, insert, update, delete
import redis.asyncio as redis
from datetime import datetime

logger = logging.getLogger(__name__)

Base = declarative_base()

class ModelRecord(Base):
    """Database model for AI model records."""
    __tablename__ = 'models'
    
    id = Column(Integer, primary_key=True)
    model_id = Column(String(255), unique=True, nullable=False)
    model_type = Column(String(100), nullable=False)
    model_path = Column(String(500), nullable=False)
    config = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    enabled = Column(Boolean, default=True)

class DatasetRecord(Base):
    """Database model for dataset records."""
    __tablename__ = 'datasets'
    
    id = Column(Integer, primary_key=True)
    dataset_id = Column(String(255), unique=True, nullable=False)
    source = Column(String(500), nullable=False)
    metadata = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class RuleRecord(Base):
    """Database model for rule records."""
    __tablename__ = 'rules'
    
    id = Column(Integer, primary_key=True)
    rule_id = Column(String(255), unique=True, nullable=False)
    rule_type = Column(String(100), nullable=False)
    conditions = Column(JSON)
    actions = Column(JSON)
    priority = Column(Integer, default=0)
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class DatabaseManager:
    """Manages database operations for the Arrow system."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.db_url = config.get('database_url', 'sqlite+aiosqlite:///arrow.db')
        self.redis_url = config.get('redis_url', 'redis://localhost:6379')
        
        self.engine = None
        self.session_factory = None
        self.redis_client = None
        self._initialized = False
    
    async def initialize(self):
        """Initialize database connections."""
        if self._initialized:
            return
        
        logger.info("Initializing Database Manager...")
        
        # Initialize SQLAlchemy
        self.engine = create_async_engine(self.db_url, echo=False)
        self.session_factory = sessionmaker(
            self.engine, class_=AsyncSession, expire_on_commit=False
        )
        
        # Create tables
        async with self.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        
        # Initialize Redis (optional)
        try:
            self.redis_client = redis.from_url(self.redis_url)
            await self.redis_client.ping()
            logger.info("Redis connection established")
        except Exception as e:
            logger.warning(f"Redis connection failed: {e}")
            self.redis_client = None
        
        self._initialized = True
        logger.info("Database Manager initialized")
    
    async def get_session(self) -> AsyncSession:
        """Get a database session."""
        if not self._initialized:
            raise RuntimeError("Database not initialized")
        return self.session_factory()
    
    # Model operations
    async def save_model_config(self, model_id: str, model_type: str, model_path: str, config: Dict[str, Any]):
        """Save model configuration to database."""
        async with self.get_session() as session:
            stmt = select(ModelRecord).where(ModelRecord.model_id == model_id)
            result = await session.execute(stmt)
            existing = result.scalar_one_or_none()
            
            if existing:
                existing.model_type = model_type
                existing.model_path = model_path
                existing.config = config
                existing.updated_at = datetime.utcnow()
            else:
                new_record = ModelRecord(
                    model_id=model_id,
                    model_type=model_type,
                    model_path=model_path,
                    config=config
                )
                session.add(new_record)
            
            await session.commit()
    
    async def get_model_config(self, model_id: str) -> Optional[Dict[str, Any]]:
        """Get model configuration from database."""
        async with self.get_session() as session:
            stmt = select(ModelRecord).where(ModelRecord.model_id == model_id)
            result = await session.execute(stmt)
            record = result.scalar_one_or_none()
            
            if record:
                return {
                    'model_id': record.model_id,
                    'model_type': record.model_type,
                    'model_path': record.model_path,
                    'config': record.config,
                    'enabled': record.enabled,
                    'created_at': record.created_at.isoformat(),
                    'updated_at': record.updated_at.isoformat()
                }
            return None
    
    async def list_models(self) -> List[Dict[str, Any]]:
        """List all models in database."""
        async with self.get_session() as session:
            stmt = select(ModelRecord)
            result = await session.execute(stmt)
            records = result.scalars().all()
            
            return [
                {
                    'model_id': record.model_id,
                    'model_type': record.model_type,
                    'enabled': record.enabled,
                    'created_at': record.created_at.isoformat()
                }
                for record in records
            ]
    
    # Dataset operations
    async def save_dataset_metadata(self, dataset_id: str, source: str, metadata: Dict[str, Any]):
        """Save dataset metadata to database."""
        async with self.get_session() as session:
            stmt = select(DatasetRecord).where(DatasetRecord.dataset_id == dataset_id)
            result = await session.execute(stmt)
            existing = result.scalar_one_or_none()
            
            if existing:
                existing.source = source
                existing.metadata = metadata
                existing.updated_at = datetime.utcnow()
            else:
                new_record = DatasetRecord(
                    dataset_id=dataset_id,
                    source=source,
                    metadata=metadata
                )
                session.add(new_record)
            
            await session.commit()
    
    async def get_dataset_metadata(self, dataset_id: str) -> Optional[Dict[str, Any]]:
        """Get dataset metadata from database."""
        async with self.get_session() as session:
            stmt = select(DatasetRecord).where(DatasetRecord.dataset_id == dataset_id)
            result = await session.execute(stmt)
            record = result.scalar_one_or_none()
            
            if record:
                return {
                    'dataset_id': record.dataset_id,
                    'source': record.source,
                    'metadata': record.metadata,
                    'created_at': record.created_at.isoformat(),
                    'updated_at': record.updated_at.isoformat()
                }
            return None
    
    # Rule operations
    async def save_rule(self, rule_id: str, rule_type: str, conditions: Dict[str, Any], 
                       actions: Dict[str, Any], priority: int = 0):
        """Save rule to database."""
        async with self.get_session() as session:
            stmt = select(RuleRecord).where(RuleRecord.rule_id == rule_id)
            result = await session.execute(stmt)
            existing = result.scalar_one_or_none()
            
            if existing:
                existing.rule_type = rule_type
                existing.conditions = conditions
                existing.actions = actions
                existing.priority = priority
                existing.updated_at = datetime.utcnow()
            else:
                new_record = RuleRecord(
                    rule_id=rule_id,
                    rule_type=rule_type,
                    conditions=conditions,
                    actions=actions,
                    priority=priority
                )
                session.add(new_record)
            
            await session.commit()
    
    async def get_rules(self, rule_type: Optional[str] = None) -> List[Dict[str, Any]]:
        """Get rules from database."""
        async with self.get_session() as session:
            stmt = select(RuleRecord).where(RuleRecord.enabled == True)
            if rule_type:
                stmt = stmt.where(RuleRecord.rule_type == rule_type)
            stmt = stmt.order_by(RuleRecord.priority.desc())
            
            result = await session.execute(stmt)
            records = result.scalars().all()
            
            return [
                {
                    'rule_id': record.rule_id,
                    'rule_type': record.rule_type,
                    'conditions': record.conditions,
                    'actions': record.actions,
                    'priority': record.priority,
                    'enabled': record.enabled
                }
                for record in records
            ]
    
    # Cache operations (Redis)
    async def cache_set(self, key: str, value: Any, expire: int = 3600):
        """Set value in cache."""
        if self.redis_client:
            await self.redis_client.setex(key, expire, str(value))
    
    async def cache_get(self, key: str) -> Optional[str]:
        """Get value from cache."""
        if self.redis_client:
            return await self.redis_client.get(key)
        return None
    
    async def cache_delete(self, key: str):
        """Delete value from cache."""
        if self.redis_client:
            await self.redis_client.delete(key)
    
    def get_status(self) -> Dict[str, Any]:
        """Get database manager status."""
        return {
            "initialized": self._initialized,
            "database_url": self.db_url,
            "redis_connected": self.redis_client is not None
        }
    
    async def shutdown(self):
        """Shutdown database connections."""
        logger.info("Shutting down Database Manager...")
        
        if self.redis_client:
            await self.redis_client.close()
        
        if self.engine:
            await self.engine.dispose()
        
        self._initialized = False
