"""
Arrow - AI Model Management System

A comprehensive library for managing AI model rules, datasets, and database operations.
"""

__version__ = "1.0.0"
__author__ = "Arrow Team"

from .core import ArrowCore
from .models import ModelManager
from .datasets import DatasetManager
from .database import DatabaseManager
from .rules import RuleEngine

__all__ = [
    "ArrowCore",
    "ModelManager", 
    "DatasetManager",
    "DatabaseManager",
    "RuleEngine"
]
