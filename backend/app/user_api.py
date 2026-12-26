"""Authenticated RAHGO user workspace endpoints."""
from __future__ import annotations
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .auth_api import get_current_user
from .database import get_db
from .models import Application, ApplicationReminder, Country, Opportunity, SavedOpportunity, SearchAlert, User, UserProfile
from .schemas import PublicOpportunity
from .user_schemas import ApplicationCreate, ApplicationReminderCreate, ApplicationResponse, ApplicationUpdate, SearchAlertCreate, UserProfileResponse, UserProfileUpdate, WorkspaceOverview

router = APIRouter(prefix="/api/v1", tags=["user-workspace"])

def _published_opportunity(db: Session, opportunity_id: UUID) -> Opportunity:
    row = db.get(Opportunity, opportunity_id)
    if row is None or row.publication_status != "published" or row.archived_at is not None:
        raise HTTPException(status_code=404, detail="Published opportunity not found.")
    return row

@router.get("/users/me/profile", response_model=UserProfileResponse | None)
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.get(UserProfile, user.id)
    values = profile.__dict__.copy() if profile else {"user_id": user.id}
    values.update({"country_code": user.country_code, "preferred_language": user.preferred_language, "full_name": user.full_name})
    values.pop("_sa_instance_state", None)
    return values

@router.patch("/users/me/profile", response_model=UserProfileResponse)
def update_profile(payload: UserProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for country_code in (payload.country_code, payload.nationality_code):
        if country_code and db.get(Country, country_code.upper()) is None:
            raise HTTPException(status_code=422, detail="Country code is not in the country directory.")
    if payload.full_name is not None:
        user.full_name = payload.full_name
    if payload.country_code:
        user.country_code = payload.country_code.upper()
    if payload.preferred_language:
        from app.models import Language
        if db.get(Language, payload.preferred_language) is None:
            raise HTTPException(status_code=422, detail="Preferred language is not configured.")
        user.preferred_language = payload.preferred_language
    profile = db.get(UserProfile, user.id)
    if profile is None:
        profile = UserProfile(user_id=user.id)
        db.add(profile)
    for key, value in payload.model_dump(exclude_unset=True, exclude={"full_name", "country_code", "preferred_language"}).items():
        setattr(profile, key, value)
    db.commit()
    db.refresh(profile)
    values = {key: value for key, value in profile.__dict__.items() if not key.startswith("_")}
    values.update({"country_code": user.country_code, "preferred_language": user.preferred_language, "full_name": user.full_name})
    return values

@router.get("/users/me/saved")
def list_saved_opportunities(page: int = Query(default=1,ge=1), page_size: int = Query(default=20,ge=1,le=100), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = select(SavedOpportunity,Opportunity).join(Opportunity,SavedOpportunity.opportunity_id==Opportunity.id).where(
        SavedOpportunity.user_id==user.id,Opportunity.publication_status=="published",Opportunity.archived_at.is_(None))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.execute(query.order_by(SavedOpportunity.saved_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return {"items":[{"saved_at":saved.saved_at,"opportunity":PublicOpportunity.model_validate(opportunity)} for saved,opportunity in rows],"page":page,"page_size":page_size,"total":total}

@router.post("/users/me/saved/{opportunity_id}",status_code=201)
def save_opportunity(opportunity_id: UUID,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    _published_opportunity(db,opportunity_id)
    existing=db.get(SavedOpportunity,(user.id,opportunity_id))
    if existing:return {"saved":True,"already_saved":True}
    db.add(SavedOpportunity(user_id=user.id,opportunity_id=opportunity_id))
    db.commit()
    return {"saved":True,"already_saved":False}

@router.delete("/users/me/saved/{opportunity_id}")
def remove_saved_opportunity(opportunity_id: UUID,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    record=db.get(SavedOpportunity,(user.id,opportunity_id))
    if record is None:raise HTTPException(status_code=404,detail="Saved opportunity not found.")
    db.delete(record);db.commit()
    return {"saved":False}

def _application_response(record: Application,opportunity: Opportunity)->ApplicationResponse:
    return ApplicationResponse(id=record.id,opportunity_id=record.opportunity_id,status=record.status,personal_deadline=record.personal_deadline,applied_at=record.applied_at,notes=record.notes,created_at=record.created_at,updated_at=record.updated_at,opportunity=PublicOpportunity.model_validate(opportunity).model_dump(mode="json"))

@router.get("/applications",response_model=list[ApplicationResponse])
def list_applications(user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    rows=db.execute(select(Application,Opportunity).join(Opportunity,Application.opportunity_id==Opportunity.id).where(Application.user_id==user.id).order_by(Application.updated_at.desc())).all()
    return [_application_response(record,opportunity) for record,opportunity in rows]

@router.post("/applications",response_model=ApplicationResponse,status_code=201)
def create_application(payload: ApplicationCreate,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    opportunity=_published_opportunity(db,payload.opportunity_id)
    existing=db.scalar(select(Application).where(Application.user_id==user.id,Application.opportunity_id==payload.opportunity_id))
    if existing:raise HTTPException(status_code=409,detail="An application tracker record already exists for this opportunity.")
    applied_at=datetime.now(timezone.utc) if payload.status=="applied" else None
    record=Application(user_id=user.id,opportunity_id=opportunity.id,status=payload.status,personal_deadline=payload.personal_deadline,applied_at=applied_at,notes=payload.notes)
    db.add(record);db.commit();db.refresh(record)
    return _application_response(record,opportunity)

@router.patch("/applications/{application_id}",response_model=ApplicationResponse)
def update_application(application_id: UUID,payload: ApplicationUpdate,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    record=db.scalar(select(Application).where(Application.id==application_id,Application.user_id==user.id))
    if record is None:raise HTTPException(status_code=404,detail="Application record not found.")
    updates=payload.model_dump(exclude_unset=True)
    if "status" in updates and updates["status"]=="applied" and record.applied_at is None:record.applied_at=datetime.now(timezone.utc)
    for key,value in updates.items():setattr(record,key,value)
    db.commit();db.refresh(record)
    opportunity=_published_opportunity(db,record.opportunity_id)
    return _application_response(record,opportunity)

@router.delete("/applications/{application_id}")
def delete_application(application_id: UUID,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    record=db.scalar(select(Application).where(Application.id==application_id,Application.user_id==user.id))
    if record is None:raise HTTPException(status_code=404,detail="Application record not found.")
    db.delete(record);db.commit()
    return {"deleted":True}

@router.post("/applications/{application_id}/reminders",status_code=201)
def create_reminder(application_id: UUID,payload: ApplicationReminderCreate,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    application=db.scalar(select(Application).where(Application.id==application_id,Application.user_id==user.id))
    if application is None:raise HTTPException(status_code=404,detail="Application record not found.")
    if payload.remind_at.tzinfo is None:raise HTTPException(status_code=422,detail="Reminder time must include a time zone.")
    reminder=ApplicationReminder(user_id=user.id,application_id=application.id,remind_at=payload.remind_at,message=payload.message.strip())
    db.add(reminder);db.commit();db.refresh(reminder)
    return {"id":reminder.id,"remind_at":reminder.remind_at,"message":reminder.message,"sent_at":reminder.sent_at}



@router.get("/users/me/reminders")
def list_my_reminders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(ApplicationReminder)
        .where(ApplicationReminder.user_id == user.id)
        .order_by(ApplicationReminder.remind_at.asc())
    ).all()
    return {"items": [{
        "id": str(row.id),
        "application_id": str(row.application_id),
        "remind_at": row.remind_at.isoformat(),
        "message": row.message,
        "sent_at": row.sent_at.isoformat() if row.sent_at else None,
    } for row in rows]}


@router.get("/applications/{application_id}/reminders")
def list_application_reminders(application_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    application = db.scalar(select(Application).where(Application.id == application_id, Application.user_id == user.id))
    if application is None:
        raise HTTPException(status_code=404, detail="Application record not found.")
    rows = db.scalars(
        select(ApplicationReminder)
        .where(ApplicationReminder.user_id == user.id, ApplicationReminder.application_id == application.id)
        .order_by(ApplicationReminder.remind_at.asc())
    ).all()
    return {"items": [{
        "id": str(row.id),
        "remind_at": row.remind_at.isoformat(),
        "message": row.message,
        "sent_at": row.sent_at.isoformat() if row.sent_at else None,
    } for row in rows]}


@router.delete("/applications/{application_id}/reminders/{reminder_id}")
def delete_application_reminder(application_id: UUID, reminder_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(ApplicationReminder).where(
        ApplicationReminder.id == reminder_id,
        ApplicationReminder.application_id == application_id,
        ApplicationReminder.user_id == user.id,
    ))
    if row is None:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    if row.sent_at is not None:
        raise HTTPException(status_code=409, detail="A delivered reminder cannot be deleted from the pending queue.")
    db.delete(row)
    db.commit()
    return {"deleted": True}


@router.get("/users/me/alerts")
def list_alerts(user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    rows=db.scalars(select(SearchAlert).where(SearchAlert.user_id==user.id).order_by(SearchAlert.created_at.desc())).all()
    return {"items":rows}

@router.post("/users/me/alerts",status_code=201)
def create_alert(payload: SearchAlertCreate,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    if not payload.query_payload:raise HTTPException(status_code=422,detail="A search query or filter is required.")
    alert=SearchAlert(user_id=user.id,query_payload=payload.query_payload,frequency=payload.frequency,is_active=True)
    db.add(alert);db.commit();db.refresh(alert)
    return {"id":alert.id,"query_payload":alert.query_payload,"frequency":alert.frequency,"is_active":alert.is_active}

@router.delete("/users/me/alerts/{alert_id}")
def delete_alert(alert_id: UUID,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    alert=db.scalar(select(SearchAlert).where(SearchAlert.id==alert_id,SearchAlert.user_id==user.id))
    if alert is None:raise HTTPException(status_code=404,detail="Search alert not found.")
    db.delete(alert);db.commit()
    return {"deleted":True}

@router.get("/dashboard/overview",response_model=WorkspaceOverview)
def dashboard_overview(user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    saved=db.scalar(select(func.count()).select_from(SavedOpportunity).where(SavedOpportunity.user_id==user.id)) or 0
    applications=db.scalar(select(func.count()).select_from(Application).where(Application.user_id==user.id)) or 0
    reminders=db.scalar(select(func.count()).select_from(ApplicationReminder).where(ApplicationReminder.user_id==user.id,ApplicationReminder.sent_at.is_(None))) or 0
    alerts=db.scalar(select(func.count()).select_from(SearchAlert).where(SearchAlert.user_id==user.id,SearchAlert.is_active.is_(True))) or 0
    now=datetime.now(timezone.utc)
    upcoming=db.scalar(select(func.count()).select_from(Application).join(Opportunity,Application.opportunity_id==Opportunity.id).where(Application.user_id==user.id,Opportunity.deadline.is_not(None),Opportunity.deadline>=now,Opportunity.deadline<=now+timedelta(days=30))) or 0
    return WorkspaceOverview(saved_opportunities=saved,applications=applications,reminders=reminders,active_alerts=alerts,upcoming_deadlines=upcoming)
