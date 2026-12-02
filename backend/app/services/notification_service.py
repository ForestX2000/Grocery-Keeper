import json
import structlog
from redis.asyncio import Redis

from app.core.config import settings

logger = structlog.get_logger()


class NotificationService:
    def __init__(self, redis: Redis):
        self.redis = redis
        self.pubsub = None

    async def start_listener(self):
        """Start listening for Redis pub/sub messages"""
        self.pubsub = self.redis.pubsub()
        await self.pubsub.subscribe(
            "stop_list:updated",
            "recommendations:updated",
            "stock:alert",
        )
        logger.info("notification_listener_started")

    async def stop_listener(self):
        if self.pubsub:
            await self.pubsub.unsubscribe()
            await self.pubsub.close()
            logger.info("notification_listener_stopped")

    async def publish_stop_list_updated(self):
        await self.redis.publish("stop_list:updated", json.dumps({
            "type": "STOP_LIST_UPDATED",
            "timestamp": "now",
        }))

    async def publish_recommendations_updated(self):
        await self.redis.publish("recommendations:updated", json.dumps({
            "type": "RECOMMENDATIONS_UPDATED",
            "timestamp": "now",
        }))

    async def publish_stock_alert(self, product_id: int, message: str, level: str = "warning"):
        await self.redis.publish("stock:alert", json.dumps({
            "type": "STOCK_ALERT",
            "product_id": product_id,
            "message": message,
            "level": level,
            "timestamp": "now",
        }))


async def get_notification_service() -> NotificationService:
    from redis.asyncio import from_url
    redis = from_url(settings.redis_url, encoding="utf-8", decode_responses=True)
    return NotificationService(redis)