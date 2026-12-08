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
    reports,
    search,
    ws,
)

api_router = APIRouter()

api_router.include_router(auth.router, tags=["Authentication"])
api_router.include_router(users.router, tags=["Users"])
api_router.include_router(products.router, tags=["Products"])
api_router.include_router(batches.router, tags=["Batches"])
api_router.include_router(dishes.router, tags=["Dishes"])
api_router.include_router(stock.router, tags=["Stock"])
api_router.include_router(stop_list.router, tags=["Stop List"])
api_router.include_router(recommendations.router, tags=["Recommendations"])
api_router.include_router(reports.router, tags=["Reports"])
api_router.include_router(search.router, tags=["Search"])
api_router.include_router(ws.router, tags=["WebSocket"])