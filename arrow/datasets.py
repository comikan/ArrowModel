"""
Arrow Datasets - Dataset management and processing.
"""

import asyncio
import logging
import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional, Union
from pathlib import Path
import json
from datasets import Dataset, load_dataset

logger = logging.getLogger(__name__)

class DatasetManager:
    """Manages datasets for AI model training and inference."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.datasets: Dict[str, Dataset] = {}
        self.dataset_metadata: Dict[str, Dict[str, Any]] = {}
        self.data_path = Path(config.get('data_path', './data'))
        self._initialized = False
        
    async def initialize(self):
        """Initialize the dataset manager."""
        if self._initialized:
            return
            
        logger.info("Initializing Dataset Manager...")
        
        # Create data directory if it doesn't exist
        self.data_path.mkdir(parents=True, exist_ok=True)
        
        # Load existing datasets
        await self._load_existing_datasets()
        
        self._initialized = True
        logger.info(f"Dataset Manager initialized with {len(self.datasets)} datasets")
    
    async def _load_existing_datasets(self):
        """Load existing datasets from the data directory."""
        metadata_file = self.data_path / "datasets_metadata.json"
        
        if metadata_file.exists():
            with open(metadata_file, 'r') as f:
                self.dataset_metadata = json.load(f)
            
            for dataset_id, metadata in self.dataset_metadata.items():
                try:
                    await self.load_dataset(dataset_id, metadata['source'])
                except Exception as e:
                    logger.warning(f"Failed to load dataset {dataset_id}: {e}")
    
    async def load_dataset(self, dataset_id: str, source: Union[str, Dict[str, Any]]) -> Dataset:
        """Load a dataset from various sources."""
        try:
            logger.info(f"Loading dataset: {dataset_id}")
            
            if isinstance(source, str):
                if source.startswith('huggingface:'):
                    # Load from HuggingFace Hub
                    hf_name = source.replace('huggingface:', '')
                    dataset = load_dataset(hf_name, split='train')
                elif source.endswith('.csv'):
                    # Load from CSV file
                    df = pd.read_csv(self.data_path / source)
                    dataset = Dataset.from_pandas(df)
                elif source.endswith('.json'):
                    # Load from JSON file
                    with open(self.data_path / source, 'r') as f:
                        data = json.load(f)
                    dataset = Dataset.from_list(data)
                else:
                    raise ValueError(f"Unsupported source format: {source}")
            
            elif isinstance(source, dict):
                # Create dataset from dictionary data
                dataset = Dataset.from_dict(source)
            
            else:
                raise ValueError(f"Invalid source type: {type(source)}")
            
            self.datasets[dataset_id] = dataset
            
            # Update metadata
            self.dataset_metadata[dataset_id] = {
                'source': source,
                'num_rows': len(dataset),
                'columns': list(dataset.column_names),
                'created_at': pd.Timestamp.now().isoformat()
            }
            
            await self._save_metadata()
            logger.info(f"Successfully loaded dataset: {dataset_id} ({len(dataset)} rows)")
            
            return dataset
            
        except Exception as e:
            logger.error(f"Failed to load dataset {dataset_id}: {e}")
            raise
    
    async def create_dataset(self, dataset_id: str, data: List[Dict[str, Any]]) -> Dataset:
        """Create a new dataset from data."""
        dataset = Dataset.from_list(data)
        self.datasets[dataset_id] = dataset
        
        self.dataset_metadata[dataset_id] = {
            'source': 'created',
            'num_rows': len(dataset),
            'columns': list(dataset.column_names),
            'created_at': pd.Timestamp.now().isoformat()
        }
        
        await self._save_metadata()
        logger.info(f"Created dataset: {dataset_id} ({len(dataset)} rows)")
        
        return dataset
    
    async def get_dataset(self, dataset_id: str) -> Optional[Dataset]:
        """Get a dataset by ID."""
        return self.datasets.get(dataset_id)
    
    async def get_dataset_sample(self, dataset_id: str, n: int = 5) -> Optional[List[Dict[str, Any]]]:
        """Get a sample from a dataset."""
        dataset = await self.get_dataset(dataset_id)
        if dataset is None:
            return None
        
        sample_size = min(n, len(dataset))
        indices = np.random.choice(len(dataset), sample_size, replace=False)
        
        return [dataset[int(idx)] for idx in indices]
    
    async def filter_dataset(self, dataset_id: str, filter_fn, new_dataset_id: str = None) -> Dataset:
        """Filter a dataset and optionally save as new dataset."""
        dataset = await self.get_dataset(dataset_id)
        if dataset is None:
            raise ValueError(f"Dataset {dataset_id} not found")
        
        filtered_dataset = dataset.filter(filter_fn)
        
        if new_dataset_id:
            self.datasets[new_dataset_id] = filtered_dataset
            self.dataset_metadata[new_dataset_id] = {
                'source': f'filtered_from_{dataset_id}',
                'num_rows': len(filtered_dataset),
                'columns': list(filtered_dataset.column_names),
                'created_at': pd.Timestamp.now().isoformat()
            }
            await self._save_metadata()
        
        return filtered_dataset
    
    async def transform_dataset(self, dataset_id: str, transform_fn, new_dataset_id: str = None) -> Dataset:
        """Transform a dataset and optionally save as new dataset."""
        dataset = await self.get_dataset(dataset_id)
        if dataset is None:
            raise ValueError(f"Dataset {dataset_id} not found")
        
        transformed_dataset = dataset.map(transform_fn)
        
        if new_dataset_id:
            self.datasets[new_dataset_id] = transformed_dataset
            self.dataset_metadata[new_dataset_id] = {
                'source': f'transformed_from_{dataset_id}',
                'num_rows': len(transformed_dataset),
                'columns': list(transformed_dataset.column_names),
                'created_at': pd.Timestamp.now().isoformat()
            }
            await self._save_metadata()
        
        return transformed_dataset
    
    async def save_dataset(self, dataset_id: str, format: str = 'json'):
        """Save a dataset to disk."""
        dataset = await self.get_dataset(dataset_id)
        if dataset is None:
            raise ValueError(f"Dataset {dataset_id} not found")
        
        if format == 'json':
            output_path = self.data_path / f"{dataset_id}.json"
            dataset.to_json(output_path)
        elif format == 'csv':
            output_path = self.data_path / f"{dataset_id}.csv"
            dataset.to_csv(output_path)
        else:
            raise ValueError(f"Unsupported format: {format}")
        
        logger.info(f"Saved dataset {dataset_id} to {output_path}")
    
    async def _save_metadata(self):
        """Save dataset metadata to disk."""
        metadata_file = self.data_path / "datasets_metadata.json"
        with open(metadata_file, 'w') as f:
            json.dump(self.dataset_metadata, f, indent=2)
    
    def get_available_datasets(self) -> List[str]:
        """Get list of available dataset IDs."""
        return list(self.datasets.keys())
    
    def get_dataset_info(self, dataset_id: str) -> Optional[Dict[str, Any]]:
        """Get information about a specific dataset."""
        return self.dataset_metadata.get(dataset_id)
    
    def get_status(self) -> Dict[str, Any]:
        """Get dataset manager status."""
        return {
            "initialized": self._initialized,
            "loaded_datasets": len(self.datasets),
            "available_datasets": self.get_available_datasets(),
            "data_path": str(self.data_path)
        }
    
    async def shutdown(self):
        """Shutdown dataset manager."""
        logger.info("Shutting down Dataset Manager...")
        await self._save_metadata()
        self.datasets.clear()
        self.dataset_metadata.clear()
        self._initialized = False
