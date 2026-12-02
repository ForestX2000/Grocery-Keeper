from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    users,
    products,
    batches,
    dishes,
    stock,
    stop_list,
    recommendations,
    ws,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(products.router, prefix="/products", tags=["Products"])
api_router.include_router(batches.router, prefix="/batches", tags=["Batches"])
api_router.include_router(dishes.router, prefix="/dishes", tags=["Dishes"])
api_router.include_router(stock.router, prefix="/stock", tags=["Stock"])
api_router.include_router(stop_list.router, prefix="/stop-list", tags=["Stop List"])
api_router.include_router(recommendations.router, prefix="/recommendations", tags=["Recommendations"])
api_router.include_router(ws.router, prefix="/ws", tags=["WebSocket"])