"""Authenticated RAHGO user workspace endpoints."""
from __future__ import annotations
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.encoders import jsonable_encoder
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .auth_api import get_current_user
from .database import get_db
from .models import Application, ApplicationDocument, ApplicationReminder, AuditLog, Country, EducationRecord, Opportunity, SavedOpportunity, SearchAlert, User, UserProfile
from .schemas import PublicOpportunity
from .user_schemas import EducationRecordCreate, EducationRecordUpdate, ApplicationCreate, ApplicationReminderCreate, ApplicationResponse, ApplicationUpdate, SearchAlertCreate, SearchAlertUpdate, UserProfileResponse, UserProfileUpdate, WorkspaceOverview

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


def _education_payload(row: EducationRecord, db: Session) -> dict:
    documents = db.scalars(select(ApplicationDocument).where(
        ApplicationDocument.user_id == row.user_id,
        ApplicationDocument.education_record_id == row.id,
    ).order_by(ApplicationDocument.created_at.desc())).all()
    return {
        "id": str(row.id), "education_level": row.education_level, "degree_title": row.degree_title,
        "field_of_study": row.field_of_study, "specialization": row.specialization, "subjects": row.subjects or [],
        "institution_name": row.institution_name, "country_code": row.country_code, "city": row.city,
        "institution_type": row.institution_type, "study_mode": row.study_mode,
        "start_month": row.start_month, "start_year": row.start_year, "end_month": row.end_month,
        "end_year": row.end_year, "currently_studying": row.currently_studying,
        "result_status": row.result_status, "grade_value": row.grade_value, "grading_scale": row.grading_scale,
        "percentage": float(row.percentage) if row.percentage is not None else None,
        "class_division": row.class_division, "verification_status": row.verification_status,
        "notes": row.notes, "is_public": row.is_public, "is_highest": row.is_highest,
        "documents": [{"id": str(d.id), "filename": d.original_filename, "document_type": d.document_type,
            "upload_status": d.upload_status, "scan_status": d.scan_status,
            "download_available": d.upload_status == "uploaded" and d.scan_status == "clean"} for d in documents],
        "created_at": row.created_at.isoformat(), "updated_at": row.updated_at.isoformat(),
    }

def _sync_highest_profile(db: Session, user_id: UUID) -> None:
    highest = db.scalar(select(EducationRecord).where(
        EducationRecord.user_id == user_id, EducationRecord.is_highest.is_(True)
    ).limit(1))
    profile = db.get(UserProfile, user_id)
    if profile is None:
        profile = UserProfile(user_id=user_id)
        db.add(profile)
    profile.education_level = highest.education_level if highest else None
    profile.institution_name = highest.institution_name if highest else None
    profile.graduation_year = highest.end_year if highest and highest.result_status == "completed" else None
    profile.field_of_study = highest.field_of_study if highest else None

@router.get("/users/me/education")
def list_education(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(EducationRecord).where(EducationRecord.user_id == user.id)
        .order_by(EducationRecord.start_year.desc().nullslast(), EducationRecord.start_month.desc().nullslast(), EducationRecord.created_at.desc())).all()
    highest = next((row for row in rows if row.is_highest), None)
    return {"items": [_education_payload(row, db) for row in rows], "total": len(rows),
        "highest_education_level": highest.education_level if highest else None,
        "highest_record_id": str(highest.id) if highest else None}

@router.post("/users/me/education", status_code=201)
def create_education(payload: EducationRecordCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.country_code and db.get(Country, payload.country_code.upper()) is None:
        raise HTTPException(status_code=422, detail="Country code is not in the country directory.")
    if payload.start_year and payload.end_year and (payload.end_year, payload.end_month or 12) < (payload.start_year, payload.start_month or 1):
        raise HTTPException(status_code=422, detail="End date cannot be earlier than start date.")
    duplicate = db.scalar(select(EducationRecord).where(
        EducationRecord.user_id == user.id,
        func.lower(EducationRecord.institution_name) == payload.institution_name.strip().lower(),
        func.lower(EducationRecord.degree_title) == payload.degree_title.strip().lower(),
    ))
    if duplicate:
        raise HTTPException(status_code=409, detail="A similar education record already exists. Edit the existing record instead.")
    count = db.scalar(select(func.count()).select_from(EducationRecord).where(EducationRecord.user_id == user.id)) or 0
    if count >= 30:
        raise HTTPException(status_code=409, detail="You can add up to 30 education records.")
    values = payload.model_dump()
    values["institution_name"] = values["institution_name"].strip()
    values["degree_title"] = values["degree_title"].strip()
    if values["country_code"]: values["country_code"] = values["country_code"].upper()
    if values["currently_studying"]:
        values["result_status"] = "in_progress"; values["end_month"] = None; values["end_year"] = None
    if values["is_highest"]:
        db.query(EducationRecord).filter(EducationRecord.user_id == user.id).update({"is_highest": False})
    elif count == 0:
        values["is_highest"] = True
    row = EducationRecord(user_id=user.id, **values)
    db.add(row); db.flush(); _sync_highest_profile(db, user.id); db.commit(); db.refresh(row)
    return _education_payload(row, db)

@router.patch("/users/me/education/{record_id}")
def update_education(record_id: UUID, payload: EducationRecordUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(EducationRecord).where(EducationRecord.id == record_id, EducationRecord.user_id == user.id))
    if row is None: raise HTTPException(status_code=404, detail="Education record not found.")
    was_highest = row.is_highest
    updates = payload.model_dump(exclude_unset=True)
    if "country_code" in updates and updates["country_code"] and db.get(Country, updates["country_code"].upper()) is None:
        raise HTTPException(status_code=422, detail="Country code is not in the country directory.")
    merged = {**{k: getattr(row, k) for k in ("start_year","start_month","end_year","end_month")}, **updates}
    if merged["start_year"] and merged["end_year"] and (merged["end_year"], merged["end_month"] or 12) < (merged["start_year"], merged["start_month"] or 1):
        raise HTTPException(status_code=422, detail="End date cannot be earlier than start date.")
    if updates.get("currently_studying"):
        updates["result_status"] = "in_progress"; updates["end_month"] = None; updates["end_year"] = None
    if updates.get("country_code"):
        updates["country_code"] = updates["country_code"].upper()
    if updates.get("is_highest") is True:
        db.query(EducationRecord).filter(EducationRecord.user_id == user.id).update({"is_highest": False})
    for key, value in updates.items(): setattr(row, key, value)
    db.flush()
    if was_highest and updates.get("is_highest") is False and row.is_highest is False:
        another = db.scalar(select(EducationRecord).where(EducationRecord.user_id == user.id, EducationRecord.id != row.id)
            .order_by(EducationRecord.currently_studying.desc(), EducationRecord.start_year.desc().nullslast(), EducationRecord.end_year.desc().nullslast()).limit(1))
        if another: another.is_highest = True
    _sync_highest_profile(db, user.id); db.commit(); db.refresh(row)
    return _education_payload(row, db)

@router.delete("/users/me/education/{record_id}")
def delete_education(record_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(EducationRecord).where(EducationRecord.id == record_id, EducationRecord.user_id == user.id))
    if row is None: raise HTTPException(status_code=404, detail="Education record not found.")
    was_highest = row.is_highest
    db.delete(row); db.flush()
    if was_highest:
        next_highest = db.scalar(select(EducationRecord).where(EducationRecord.user_id == user.id)
            .order_by(EducationRecord.end_year.desc().nullslast(), EducationRecord.start_year.desc().nullslast()).limit(1))
        if next_highest: next_highest.is_highest = True
    _sync_highest_profile(db, user.id); db.commit()
    return {"deleted": True}

@router.post("/users/me/education/{record_id}/documents/{document_id}")
def attach_education_document(record_id: UUID, document_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    education = db.scalar(select(EducationRecord).where(EducationRecord.id == record_id, EducationRecord.user_id == user.id))
    document = db.scalar(select(ApplicationDocument).where(ApplicationDocument.id == document_id, ApplicationDocument.user_id == user.id))
    if education is None or document is None: raise HTTPException(status_code=404, detail="Education record or document not found.")
    if document.document_type not in {"academic", "certificate", "academic_certificate", "academic_transcript", "enrollment_letter", "academic_other"}:
        raise HTTPException(status_code=422, detail="Only academic certificates, transcripts, enrollment letters, or supporting documents can be attached here.")
    if document.application_id is not None: raise HTTPException(status_code=409, detail="A document attached to an application cannot be attached to education.")
    document.education_record_id = education.id
    db.commit()
    return {"attached": True, "education_record_id": str(education.id), "document_id": str(document.id)}

@router.delete("/users/me/education/{record_id}/documents/{document_id}")
def detach_education_document(record_id: UUID, document_id: UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    document = db.scalar(select(ApplicationDocument).where(
        ApplicationDocument.id == document_id, ApplicationDocument.user_id == user.id,
        ApplicationDocument.education_record_id == record_id))
    if document is None: raise HTTPException(status_code=404, detail="Attached document not found.")
    document.education_record_id = None; db.commit()
    return {"detached": True}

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
    return ApplicationResponse(id=record.id,opportunity_id=record.opportunity_id,status=record.status,status_source="student_reported",personal_deadline=record.personal_deadline,applied_at=record.applied_at,notes=record.notes,created_at=record.created_at,updated_at=record.updated_at,opportunity=PublicOpportunity.model_validate(opportunity).model_dump(mode="json"))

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
    db.add(record);db.flush()
    db.add(AuditLog(actor_type="user",actor_id=user.id,action="application.status_changed",resource_type="application",resource_id=record.id,metadata_json={"from_status":None,"to_status":record.status}))
    db.commit();db.refresh(record)
    return _application_response(record,opportunity)

@router.patch("/applications/{application_id}",response_model=ApplicationResponse)
def update_application(application_id: UUID,payload: ApplicationUpdate,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    record=db.scalar(select(Application).where(Application.id==application_id,Application.user_id==user.id))
    if record is None:raise HTTPException(status_code=404,detail="Application record not found.")
    updates=payload.model_dump(exclude_unset=True)
    if "status" in updates and updates["status"] is None:
        raise HTTPException(status_code=422,detail="Application status cannot be empty.")
    previous_status=record.status
    if "status" in updates and updates["status"]=="applied" and record.applied_at is None:record.applied_at=datetime.now(timezone.utc)
    for key,value in updates.items():setattr(record,key,value)
    if "status" in updates and updates["status"] != previous_status:
        db.add(AuditLog(actor_type="user",actor_id=user.id,action="application.status_changed",resource_type="application",resource_id=record.id,metadata_json={"from_status":previous_status,"to_status":updates["status"]}))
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

@router.patch("/users/me/alerts/{alert_id}")
def update_alert(alert_id: UUID,payload: SearchAlertUpdate,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    alert=db.scalar(select(SearchAlert).where(SearchAlert.id==alert_id,SearchAlert.user_id==user.id))
    if alert is None:raise HTTPException(status_code=404,detail="Search alert not found.")
    alert.is_active=payload.is_active
    db.commit();db.refresh(alert)
    return {"id":str(alert.id),"is_active":alert.is_active,"frequency":alert.frequency,"query_payload":alert.query_payload}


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

@router.get("/users/me/export")
def export_my_account_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Return an authenticated, owner-scoped JSON export without credentials or file bytes."""
    profile = db.get(UserProfile, user.id)
    education_rows = db.scalars(
        select(EducationRecord).where(EducationRecord.user_id == user.id)
        .order_by(EducationRecord.start_year.desc().nullslast(), EducationRecord.created_at.desc())
    ).all()
    documents = db.scalars(
        select(ApplicationDocument).where(ApplicationDocument.user_id == user.id)
        .order_by(ApplicationDocument.created_at.desc())
    ).all()
    saved_rows = db.execute(
        select(SavedOpportunity, Opportunity)
        .join(Opportunity, SavedOpportunity.opportunity_id == Opportunity.id)
        .where(SavedOpportunity.user_id == user.id)
        .order_by(SavedOpportunity.saved_at.desc())
    ).all()
    application_rows = db.execute(
        select(Application, Opportunity)
        .join(Opportunity, Application.opportunity_id == Opportunity.id)
        .where(Application.user_id == user.id)
        .order_by(Application.updated_at.desc())
    ).all()
    reminders = db.scalars(
        select(ApplicationReminder).where(ApplicationReminder.user_id == user.id)
        .order_by(ApplicationReminder.remind_at.asc())
    ).all()
    alerts = db.scalars(
        select(SearchAlert).where(SearchAlert.user_id == user.id)
        .order_by(SearchAlert.created_at.desc())
    ).all()

    profile_data = {
        key: value for key, value in (profile.__dict__.items() if profile else [])
        if not key.startswith("_")
    }
    return jsonable_encoder({
        "export_version": 1,
        "exported_at": datetime.now(timezone.utc),
        "account": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "country_code": user.country_code,
            "preferred_language": user.preferred_language,
            "account_status": user.account_status,
        },
        "profile": profile_data,
        "education": [_education_payload(row, db) for row in education_rows],
        "documents": [{
            "id": row.id,
            "filename": row.original_filename,
            "mime_type": row.mime_type,
            "size_bytes": row.file_size_bytes,
            "document_type": row.document_type,
            "application_id": row.application_id,
            "education_record_id": row.education_record_id,
            "upload_status": row.upload_status,
            "scan_status": row.scan_status,
            "uploaded_at": row.created_at,
            "scanned_at": row.scanned_at,
        } for row in documents],
        "saved_opportunities": [{
            "saved_at": saved.saved_at,
            "opportunity": PublicOpportunity.model_validate(opportunity).model_dump(mode="json"),
        } for saved, opportunity in saved_rows],
        "applications": [
            _application_response(record, opportunity).model_dump(mode="json")
            for record, opportunity in application_rows
        ],
        "reminders": [{
            "id": row.id,
            "application_id": row.application_id,
            "remind_at": row.remind_at,
            "message": row.message,
            "sent_at": row.sent_at,
        } for row in reminders],
        "search_alerts": [{
            "id": row.id,
            "query_payload": row.query_payload,
            "frequency": row.frequency,
            "is_active": row.is_active,
            "created_at": row.created_at,
        } for row in alerts],
        "note": "This export contains account data and document metadata, not the private file contents.",
    })

@router.get("/applications/{application_id}/history")
def list_application_status_history(application_id: UUID,user: User=Depends(get_current_user),db: Session=Depends(get_db)):
    record=db.scalar(select(Application).where(Application.id==application_id,Application.user_id==user.id))
    if record is None:
        raise HTTPException(status_code=404,detail="Application record not found.")
    rows=db.scalars(
        select(AuditLog).where(
            AuditLog.actor_type=="user",
            AuditLog.actor_id==user.id,
            AuditLog.action=="application.status_changed",
            AuditLog.resource_type=="application",
            AuditLog.resource_id==record.id,
        ).order_by(AuditLog.created_at.asc())
    ).all()
    return {"items":[{
        "from_status":(row.metadata_json or {}).get("from_status"),
        "to_status":(row.metadata_json or {}).get("to_status"),
        "changed_at":row.created_at.isoformat(),
    } for row in rows]}
