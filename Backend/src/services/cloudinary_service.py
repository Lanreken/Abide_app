"""
Cloudinary Service
Handles profile picture uploads and deletions
Location: src/services/cloudinary_service.py
"""

import cloudinary
import cloudinary.uploader
import os
from typing import Optional
from fastapi import UploadFile, HTTPException, status


class CloudinaryService:
    """Cloudinary image upload service"""

    def __init__(self):
        cloudinary.config(
            cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
            api_key=os.getenv("CLOUDINARY_API_KEY"),
            api_secret=os.getenv("CLOUDINARY_API_SECRET"),
            secure=True
        )

    async def upload_profile_picture(
        self,
        file: UploadFile,
        user_id: str
    ) -> str:
        """
        Upload profile picture to Cloudinary.
        Returns the secure URL of the uploaded image.
        """

        # Validate file type
        allowed_types = ["image/jpeg", "image/png", "image/webp", "image/gif"]
        if file.content_type not in allowed_types:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid file type. Allowed: JPEG, PNG, WEBP, GIF"
            )

        # Validate file size (max 5MB)
        MAX_SIZE = 5 * 1024 * 1024  # 5MB in bytes
        contents = await file.read()
        if len(contents) > MAX_SIZE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File too large. Maximum size is 5MB"
            )

        try:
            # Upload to Cloudinary
            # public_id ensures each user has one profile picture (overwrites old)
            result = cloudinary.uploader.upload(
                contents,
                public_id=f"sanctuary/profiles/{user_id}",
                overwrite=True,
                resource_type="image",
                transformation=[
                    # Auto-crop to square, resize to 400x400, optimize quality
                    {
                        "width": 400,
                        "height": 400,
                        "crop": "fill",
                        "gravity": "face",  # Smart face detection
                        "quality": "auto",
                        "fetch_format": "auto"
                    }
                ]
            )

            return result["secure_url"]

        except cloudinary.exceptions.Error as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Upload failed: {str(e)}"
            )

    async def delete_profile_picture(self, user_id: str) -> bool:
        """Delete profile picture from Cloudinary"""
        try:
            result = cloudinary.uploader.destroy(
                f"sanctuary/profiles/{user_id}",
                resource_type="image"
            )
            return result.get("result") == "ok"
        except Exception:
            return False


# Export instance
cloudinary_service = CloudinaryService()