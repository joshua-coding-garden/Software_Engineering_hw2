from typing import List
from fastapi import APIRouter, HTTPException
from app.models import InquiryCreate, InquiryOut, InquiryReplyUpdate
from app.services import inquiry_service

router = APIRouter(prefix="/api/inquiries", tags=["inquiries"])


@router.get("", response_model=List[InquiryOut])
def get_inquiries():
    return inquiry_service.list_inquiries()


@router.post("", response_model=InquiryOut, status_code=201)
def post_inquiry(payload: InquiryCreate):
    try:
        return inquiry_service.create_inquiry(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.patch("/{inquiry_id}", response_model=InquiryOut)
def patch_inquiry(inquiry_id: int, payload: InquiryReplyUpdate):
    try:
        updated = inquiry_service.reply_inquiry(
            inquiry_id=inquiry_id,
            status=payload.status,
            admin_reply=payload.admin_reply,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    if not updated:
        raise HTTPException(status_code=404, detail="找不到該筆詢價單")
    return updated
