from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_admin, get_current_user
from app.database import get_db
from app.models import Booking, Event, User
from app.routers.events_router import normalize_utc
from app.schemas import AddSeatsRequest, BookingCreate, BookingResponse, EventResponse

router = APIRouter(prefix="/api", tags=["Bookings"])


@router.post("/events/{event_id}/book", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def book_tickets(
    event_id: int,
    booking_data: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    if normalize_utc(event.date_time) <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book tickets for a past event that has already passed",
        )

    if booking_data.tickets > event.seats_available:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only {event.seats_available} seats available",
        )

    event.seats_available -= booking_data.tickets
    total_price = round(event.ticket_price * booking_data.tickets, 2)

    new_booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        tickets=booking_data.tickets,
        total_price=total_price,
        booked_at=datetime.now(timezone.utc),
        status="confirmed",
    )
    db.add(new_booking)
    db.commit()
    db.refresh(new_booking)
    return new_booking


@router.post("/events/{event_id}/add-seats", response_model=EventResponse)
def add_seats_to_event(
    event_id: int,
    seat_data: AddSeatsRequest,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")

    event.seats_available += seat_data.seats
    db.commit()
    db.refresh(event)
    return event


@router.get("/bookings/me", response_model=List[BookingResponse])
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Booking)
        .filter(Booking.user_id == current_user.id)
        .order_by(Booking.booked_at.desc())
        .all()
    )


@router.post("/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")

    if booking.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only cancel your own bookings",
        )

    if booking.status == "cancelled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking is already cancelled",
        )

    event = db.query(Event).filter(Event.id == booking.event_id).first()
    if event and normalize_utc(event.date_time) <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot cancel booking after the event has started",
        )

    booking.status = "cancelled"
    if event:
        event.seats_available += booking.tickets

    db.commit()
    db.refresh(booking)
    return booking
