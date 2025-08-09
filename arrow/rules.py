"""
Arrow Rules - Rule engine for AI model governance and validation.
"""

import asyncio
import logging
from typing import Dict, Any, List, Optional, Callable
from dataclasses import dataclass
from enum import Enum
import re

logger = logging.getLogger(__name__)

class RuleType(Enum):
    """Types of rules in the Arrow system."""
    VALIDATION = "validation"
    TRANSFORMATION = "transformation"
    AUTHORIZATION = "authorization"
    RATE_LIMITING = "rate_limiting"
    CONTENT_FILTERING = "content_filtering"

@dataclass
class Rule:
    """A rule in the Arrow system."""
    rule_id: str
    rule_type: RuleType
    conditions: Dict[str, Any]
    actions: Dict[str, Any]
    priority: int = 0
    enabled: bool = True
    description: str = ""

class RuleEngine:
    """Rule engine for managing AI model governance."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.rules: Dict[str, Rule] = {}
        self.rule_functions: Dict[str, Callable] = {}
        self._initialized = False
        
        # Register built-in rule functions
        self._register_builtin_functions()
    
    async def initialize(self):
        """Initialize the rule engine."""
        if self._initialized:
            return
        
        logger.info("Initializing Rule Engine...")
        
        # Load default rules from config
        default_rules = self.config.get('default_rules', [])
        for rule_config in default_rules:
            rule = Rule(**rule_config)
            self.rules[rule.rule_id] = rule
        
        # Load built-in security rules
        await self._load_builtin_rules()
        
        self._initialized = True
        logger.info(f"Rule Engine initialized with {len(self.rules)} rules")
    
    def _register_builtin_functions(self):
        """Register built-in rule functions."""
        self.rule_functions.update({
            'validate_input_length': self._validate_input_length,
            'validate_content_safety': self._validate_content_safety,
            'check_rate_limit': self._check_rate_limit,
            'transform_input': self._transform_input,
            'filter_output': self._filter_output,
            'check_authorization': self._check_authorization
        })
    
    async def _load_builtin_rules(self):
        """Load built-in security and validation rules."""
        builtin_rules = [
            Rule(
                rule_id="input_length_validation",
                rule_type=RuleType.VALIDATION,
                conditions={"max_length": 10000},
                actions={"function": "validate_input_length"},
                priority=100,
                description="Validate input length limits"
            ),
            Rule(
                rule_id="content_safety_filter",
                rule_type=RuleType.CONTENT_FILTERING,
                conditions={"blocked_patterns": ["harmful", "toxic", "inappropriate"]},
                actions={"function": "validate_content_safety"},
                priority=90,
                description="Filter harmful content"
            ),
            Rule(
                rule_id="rate_limiting",
                rule_type=RuleType.RATE_LIMITING,
                conditions={"requests_per_minute": 60},
                actions={"function": "check_rate_limit"},
                priority=80,
                description="Rate limiting for API requests"
            )
        ]
        
        for rule in builtin_rules:
            self.rules[rule.rule_id] = rule
    
    async def add_rule(self, rule: Rule):
        """Add a new rule to the engine."""
        self.rules[rule.rule_id] = rule
        logger.info(f"Added rule: {rule.rule_id}")
    
    async def remove_rule(self, rule_id: str):
        """Remove a rule from the engine."""
        if rule_id in self.rules:
            del self.rules[rule_id]
            logger.info(f"Removed rule: {rule_id}")
    
    async def validate_request(self, model_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Validate a request through all applicable rules."""
        context = {
            "model_id": model_id,
            "data": data,
            "timestamp": asyncio.get_event_loop().time()
        }
        
        # Get applicable rules sorted by priority
        applicable_rules = [
            rule for rule in self.rules.values()
            if rule.enabled and rule.rule_type in [RuleType.VALIDATION, RuleType.AUTHORIZATION, RuleType.RATE_LIMITING]
        ]
        applicable_rules.sort(key=lambda r: r.priority, reverse=True)
        
        validated_data = data.copy()
        
        for rule in applicable_rules:
            try:
                validated_data = await self._apply_rule(rule, validated_data, context)
            except Exception as e:
                logger.error(f"Rule {rule.rule_id} failed: {e}")
                if rule.rule_type == RuleType.VALIDATION:
                    raise ValueError(f"Validation failed: {e}")
        
        return validated_data
    
    async def post_process_result(self, model_id: str, result: Dict[str, Any]) -> Dict[str, Any]:
        """Post-process model results through applicable rules."""
        context = {
            "model_id": model_id,
            "result": result,
            "timestamp": asyncio.get_event_loop().time()
        }
        
        # Get applicable rules for post-processing
        applicable_rules = [
            rule for rule in self.rules.values()
            if rule.enabled and rule.rule_type in [RuleType.TRANSFORMATION, RuleType.CONTENT_FILTERING]
        ]
        applicable_rules.sort(key=lambda r: r.priority, reverse=True)
        
        processed_result = result.copy()
        
        for rule in applicable_rules:
            try:
                processed_result = await self._apply_rule(rule, processed_result, context)
            except Exception as e:
                logger.warning(f"Post-processing rule {rule.rule_id} failed: {e}")
        
        return processed_result
    
    async def _apply_rule(self, rule: Rule, data: Dict[str, Any], context: Dict[str, Any]) -> Dict[str, Any]:
        """Apply a single rule to data."""
        # Check if rule conditions are met
        if not await self._check_conditions(rule.conditions, data, context):
            return data
        
        # Execute rule actions
        function_name = rule.actions.get("function")
        if function_name and function_name in self.rule_functions:
            return await self.rule_functions[function_name](rule, data, context)
        
        return data
    
    async def _check_conditions(self, conditions: Dict[str, Any], data: Dict[str, Any], context: Dict[str, Any]) -> bool:
        """Check if rule conditions are satisfied."""
        # Simple condition checking - can be extended
        for key, expected_value in conditions.items():
            if key in data:
                if data[key] != expected_value:
                    return True  # Condition met (needs processing)
        return True
    
    # Built-in rule functions
    async def _validate_input_length(self, rule: Rule, data: Dict[str, Any], context: Dict[str, Any]) -> Dict[str, Any]:
        """Validate input length."""
        max_length = rule.conditions.get("max_length", 1000)
        input_text = data.get("input", "")
        
        if len(input_text) > max_length:
            raise ValueError(f"Input length {len(input_text)} exceeds maximum {max_length}")
        
        return data
    
    async def _validate_content_safety(self, rule: Rule, data: Dict[str, Any], context: Dict[str, Any]) -> Dict[str, Any]:
        """Validate content safety."""
        blocked_patterns = rule.conditions.get("blocked_patterns", [])
        input_text = data.get("input", "").lower()
        
        for pattern in blocked_patterns:
            if re.search(pattern, input_text, re.IGNORECASE):
                raise ValueError(f"Content contains blocked pattern: {pattern}")
        
        return data
    
    async def _check_rate_limit(self, rule: Rule, data: Dict[str, Any], context: Dict[str, Any]) -> Dict[str, Any]:
        """Check rate limiting."""
        # Simple rate limiting implementation
        # In production, this would use Redis or similar
        requests_per_minute = rule.conditions.get("requests_per_minute", 60)
        
        # For now, just log the rate limit check
        logger.debug(f"Rate limit check: {requests_per_minute} requests/minute")
        
        return data
    
    async def _transform_input(self, rule: Rule, data: Dict[str, Any], context: Dict[str, Any]) -> Dict[str, Any]:
        """Transform input data."""
        transformations = rule.actions.get("transformations", {})
        
        for field, transformation in transformations.items():
            if field in data:
                if transformation == "lowercase":
                    data[field] = str(data[field]).lower()
                elif transformation == "uppercase":
                    data[field] = str(data[field]).upper()
                elif transformation == "strip":
                    data[field] = str(data[field]).strip()
        
        return data
    
    async def _filter_output(self, rule: Rule, data: Dict[str, Any], context: Dict[str, Any]) -> Dict[str, Any]:
        """Filter output data."""
        filters = rule.conditions.get("filters", [])
        output_text = data.get("output", "")
        
        for filter_pattern in filters:
            output_text = re.sub(filter_pattern, "[FILTERED]", output_text, flags=re.IGNORECASE)
        
        data["output"] = output_text
        return data
    
    async def _check_authorization(self, rule: Rule, data: Dict[str, Any], context: Dict[str, Any]) -> Dict[str, Any]:
        """Check authorization."""
        required_permissions = rule.conditions.get("required_permissions", [])
        user_permissions = data.get("permissions", [])
        
        for permission in required_permissions:
            if permission not in user_permissions:
                raise ValueError(f"Missing required permission: {permission}")
        
        return data
    
    def get_rules(self, rule_type: Optional[RuleType] = None) -> List[Rule]:
        """Get rules by type."""
        if rule_type:
            return [rule for rule in self.rules.values() if rule.rule_type == rule_type]
        return list(self.rules.values())
    
    def get_rule(self, rule_id: str) -> Optional[Rule]:
        """Get a specific rule."""
        return self.rules.get(rule_id)
    
    def get_status(self) -> Dict[str, Any]:
        """Get rule engine status."""
        rule_counts = {}
        for rule in self.rules.values():
            rule_type = rule.rule_type.value
            rule_counts[rule_type] = rule_counts.get(rule_type, 0) + 1
        
        return {
            "initialized": self._initialized,
            "total_rules": len(self.rules),
            "enabled_rules": len([r for r in self.rules.values() if r.enabled]),
            "rule_counts": rule_counts
        }
    
    async def shutdown(self):
        """Shutdown rule engine."""
        logger.info("Shutting down Rule Engine...")
        self.rules.clear()
        self.rule_functions.clear()
        self._initialized = False
