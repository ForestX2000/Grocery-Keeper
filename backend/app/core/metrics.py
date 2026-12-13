"""Prometheus metrics middleware and endpoint.

Minimal, dependency-light implementation used by ``app.main``.
"""

from __future__ import annotations

import time
from typing import Callable

from fastapi import Request, Response
from fastapi.responses import PlainTextResponse
from starlette.middleware.base import BaseHTTPMiddleware

from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
import structlog

logger = structlog.get_logger()

REQUEST_COUNT = Counter(
    "grocery_keeper_http_requests_total",
    "Total HTTP requests",
    ["method", "endpoint", "status"],
)

REQUEST_LATENCY = Histogram(
    "grocery_keeper_http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "endpoint"],
)


class MetricsMiddleware(BaseHTTPMiddleware):
    """Counts requests and observes latency per route/method/status."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        start = time.perf_counter()
        response: Response = await call_next(request)
        duration = time.perf_counter() - start
        # Use the route template (e.g. /products/{product_id}) instead of the
        # raw path so resource IDs don't explode Prometheus label cardinality.
        route = request.scope.get("route")
        endpoint = getattr(route, "path", None) or request.url.path or "unknown"
        REQUEST_COUNT.labels(
            method=request.method,
            endpoint=endpoint,
            status=response.status_code,
        ).inc()
        REQUEST_LATENCY.labels(method=request.method, endpoint=endpoint).observe(
            duration
        )
        return response


async def metrics_endpoint() -> PlainTextResponse:
    """Expose the Prometheus text exposition format at ``/metrics``."""
    return PlainTextResponse(
        content=generate_latest(),
        media_type=CONTENT_TYPE_LATEST,
    )
