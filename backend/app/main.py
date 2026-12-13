from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.routers import auth_router, bookings_router, events_router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Event Ticket Booking System API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(events_router.router)
app.include_router(bookings_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}
