"""QR code generation service using Python qrcode & Pillow."""
from io import BytesIO
from urllib.parse import quote

import qrcode
from django.conf import settings
from django.core.files.base import ContentFile
from PIL import Image, ImageDraw, ImageFont

from complaints.models import Location, QRCode


def build_qr_target_url(location_code: str, base_url: str | None = None) -> str:
    root = (base_url or getattr(settings, "FRONTEND_URL", "http://localhost:5173")).rstrip("/")
    return f"{root}/report?loc={quote(location_code)}"


def _render_qr_png(target_url: str, location_name: str, location_code: str) -> bytes:
    """Render a crisp, high-contrast QR code PNG with branded campus header and location footer."""
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=12,
        border=3,
    )
    qr.add_data(target_url)
    qr.make(fit=True)

    qr_img = qr.make_image(fill_color="#0f2544", back_color="white").convert("RGB")
    qr_w, qr_h = qr_img.size

    header_h = 76
    footer_h = 92
    canvas_w = qr_w + 48
    canvas_h = qr_h + header_h + footer_h

    canvas = Image.new("RGB", (canvas_w, canvas_h), "#ffffff")
    draw = ImageDraw.Draw(canvas)

    # Navy top band
    draw.rectangle([(0, 0), (canvas_w, header_h)], fill="#0f2544")
    # Teal accent line
    draw.rectangle([(0, header_h), (canvas_w, header_h + 6)], fill="#0d9488")

    # Fonts (graceful fallback to default bitmap font)
    try:
        font_title = ImageFont.truetype("arialbd.ttf", 22)
        font_sub = ImageFont.truetype("arial.ttf", 14)
        font_loc = ImageFont.truetype("arialbd.ttf", 20)
        font_code = ImageFont.truetype("arial.ttf", 15)
    except OSError:
        try:
            font_title = ImageFont.truetype("DejaVuSans-Bold.ttf", 22)
            font_sub = ImageFont.truetype("DejaVuSans.ttf", 14)
            font_loc = ImageFont.truetype("DejaVuSans-Bold.ttf", 20)
            font_code = ImageFont.truetype("DejaVuSans.ttf", 15)
        except OSError:
            font_title = ImageFont.load_default()
            font_sub = font_title
            font_loc = font_title
            font_code = font_title

    title_text = "CAMPUS COMPLAINT TRACKER"
    sub_text = "Scan to report maintenance or safety issues"
    draw.text((canvas_w // 2, 26), title_text, fill="#ffffff", font=font_title, anchor="mm")
    draw.text((canvas_w // 2, 54), sub_text, fill="#99f6e4", font=font_sub, anchor="mm")

    # Paste QR code centered
    canvas.paste(qr_img, (24, header_h + 14))

    # Footer border & labels
    footer_top = header_h + qr_h + 22
    draw.line([(28, footer_top), (canvas_w - 28, footer_top)], fill="#e2e8f0", width=2)
    draw.text((canvas_w // 2, footer_top + 24), location_name[:36], fill="#0f2544", font=font_loc, anchor="mm")
    draw.text(
        (canvas_w // 2, footer_top + 50),
        f"Location ID: {location_code}",
        fill="#475569",
        font=font_code,
        anchor="mm",
    )

    buffer = BytesIO()
    canvas.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()


def generate_qr_for_location(
    location: Location, created_by=None, base_url: str | None = None
) -> QRCode:
    target_url = build_qr_target_url(location.location_code, base_url=base_url)
    qr_obj, _ = QRCode.objects.get_or_create(
        location=location,
        defaults={
            "target_url": target_url,
            "created_by": created_by,
            "is_active": True,
        },
    )
    qr_obj.target_url = target_url
    qr_obj.is_active = True
    if created_by and not qr_obj.created_by:
        qr_obj.created_by = created_by

    png_bytes = _render_qr_png(target_url, location.name, location.location_code)
    filename = f"qr_{location.location_code.lower()}.png"

    # Remove old image file if overwriting
    if qr_obj.image:
        try:
            qr_obj.image.delete(save=False)
        except Exception:
            pass

    qr_obj.image.save(filename, ContentFile(png_bytes), save=False)
    qr_obj.save()
    return qr_obj
