"""Private S3-compatible object storage adapter for user documents."""
from __future__ import annotations

import os
from functools import lru_cache
from typing import Any

import boto3
from botocore.client import Config
from botocore.exceptions import BotoCoreError, ClientError


class StorageNotConfigured(RuntimeError):
    pass


class StorageOperationError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def get_s3_client():
    endpoint = os.getenv("S3_ENDPOINT_URL", "").strip() or None
    access_key = os.getenv("S3_ACCESS_KEY_ID", "").strip()
    secret_key = os.getenv("S3_SECRET_ACCESS_KEY", "").strip()
    if not access_key or not secret_key:
        raise StorageNotConfigured("Private document storage credentials are not configured.")
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name=os.getenv("S3_REGION", "us-east-1"),
        config=Config(signature_version="s3v4", s3={"addressing_style": "path" if endpoint else "virtual"}),
    )


def get_bucket() -> str:
    bucket = os.getenv("S3_DOCUMENTS_BUCKET", "").strip()
    if not bucket:
        raise StorageNotConfigured("S3_DOCUMENTS_BUCKET is not configured.")
    return bucket


def get_server_side_encryption() -> str:
    value = os.getenv("S3_SERVER_SIDE_ENCRYPTION", "AES256").strip()
    if value not in {"AES256", "aws:kms"}:
        raise StorageNotConfigured("S3_SERVER_SIDE_ENCRYPTION must be AES256 or aws:kms.")
    if value == "aws:kms" and not os.getenv("S3_KMS_KEY_ID", "").strip():
        raise StorageNotConfigured("S3_KMS_KEY_ID is required for aws:kms encryption.")
    return value


def presign_upload(object_key: str, mime_type: str, *, expires_seconds: int = 300) -> dict[str, Any]:
    client = get_s3_client()
    bucket = get_bucket()
    encryption = get_server_side_encryption()
    params: dict[str, Any] = {
        "Bucket": bucket,
        "Key": object_key,
        "ContentType": mime_type,
        "ServerSideEncryption": encryption,
    }
    headers = {
        "Content-Type": mime_type,
        "x-amz-server-side-encryption": encryption,
    }
    if encryption == "aws:kms":
        kms_key = os.getenv("S3_KMS_KEY_ID", "").strip()
        params["SSEKMSKeyId"] = kms_key
        headers["x-amz-server-side-encryption-aws-kms-key-id"] = kms_key
    try:
        url = client.generate_presigned_url(
            "put_object", Params=params, ExpiresIn=expires_seconds, HttpMethod="PUT"
        )
        return {"url": url, "headers": headers, "expires_in_seconds": expires_seconds}
    except (BotoCoreError, ClientError) as exc:
        raise StorageOperationError("Could not create a private upload URL.") from exc


def head_object(object_key: str) -> dict[str, Any]:
    try:
        response = get_s3_client().head_object(Bucket=get_bucket(), Key=object_key)
        return {
            "content_length": int(response.get("ContentLength", 0)),
            "content_type": response.get("ContentType", ""),
            "server_side_encryption": response.get("ServerSideEncryption"),
            "kms_key_id": response.get("SSEKMSKeyId"),
            "metadata": response.get("Metadata", {}),
        }
    except (BotoCoreError, ClientError) as exc:
        raise StorageOperationError("The uploaded object could not be verified.") from exc


def read_object(object_key: str, *, max_bytes: int) -> bytes:
    try:
        response = get_s3_client().get_object(Bucket=get_bucket(), Key=object_key)
        body = response["Body"]
        chunks: list[bytes] = []
        total = 0
        while True:
            chunk = body.read(64 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > max_bytes:
                raise StorageOperationError("The object exceeds the allowed scan size.")
            chunks.append(chunk)
        return b"".join(chunks)
    except StorageOperationError:
        raise
    except (BotoCoreError, ClientError) as exc:
        raise StorageOperationError("Could not read the private object for scanning.") from exc


def presign_download(object_key: str, filename: str, mime_type: str, *, expires_seconds: int = 60) -> str:
    try:
        return get_s3_client().generate_presigned_url(
            "get_object",
            Params={
                "Bucket": get_bucket(),
                "Key": object_key,
                "ResponseContentType": mime_type,
                "ResponseContentDisposition": f'attachment; filename="{filename.replace(chr(34), "")}"',
            },
            ExpiresIn=expires_seconds,
            HttpMethod="GET",
        )
    except (BotoCoreError, ClientError) as exc:
        raise StorageOperationError("Could not create a private download URL.") from exc


def delete_object(object_key: str) -> None:
    try:
        get_s3_client().delete_object(Bucket=get_bucket(), Key=object_key)
    except (BotoCoreError, ClientError) as exc:
        raise StorageOperationError("Could not delete the private object.") from exc
