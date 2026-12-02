import structlog
from typing import Callable, List, Dict, Any
from collections import defaultdict

logger = structlog.get_logger()


class EventDispatcher:
    def __init__(self):
        self._handlers: Dict[str, List[Callable]] = defaultdict(list)

    def register(self, event_type: str, handler: Callable):
        """Register a handler for an event type"""
        self._handlers[event_type].append(handler)
        logger.debug("event_handler_registered", event_type=event_type)

    def unregister(self, event_type: str, handler: Callable):
        """Unregister a handler"""
        if handler in self._handlers[event_type]:
            self._handlers[event_type].remove(handler)

    async def dispatch(self, event_type: str, data: Any):
        """Dispatch event to all registered handlers"""
        handlers = self._handlers.get(event_type, [])
        for handler in handlers:
            try:
                if hasattr(handler, '__call__'):
                    await handler(data) if hasattr(handler, '__await__') else handler(data)
            except Exception as e:
                logger.error("event_handler_failed", event_type=event_type, error=str(e))


# Global dispatcher instance
dispatcher = EventDispatcher()


# Event type constants
STOCK_CHANGED = "stock:changed"
STOP_LIST_UPDATED = "stop_list:updated"
RECOMMENDATIONS_UPDATED = "recommendations:updated"
STOCK_ALERT = "stock:alert"