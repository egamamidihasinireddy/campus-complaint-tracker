"""Rule-based smart priority recommendation & safety hazard detector."""

SAFETY_HAZARD_KEYWORDS = [
    "gas leak",
    "gas leakage",
    "fire",
    "smoke",
    "flame",
    "spark",
    "sparking",
    "exposed wire",
    "exposed electrical",
    "live wire",
    "electric shock",
    "short circuit",
    "chemical spill",
    "collapse",
    "ceiling falling",
    "elevator stuck",
    "lift stuck",
    "locked inside",
    "emergency",
    "burning smell",
    "electrocution",
]

CRITICAL_KEYWORDS = [
    *SAFETY_HAZARD_KEYWORDS,
    "major hazard",
    "unconscious",
    "blood",
    "injury",
    "dangerous",
    "flooding classroom",
    "structural crack",
    "gas smell",
]

HIGH_KEYWORDS = [
    "major water leak",
    "water leakage",
    "pipe burst",
    "burst pipe",
    "flood",
    "flooded",
    "broken door",
    "broken lock",
    "door jammed",
    "broken window",
    "shattered glass",
    "no water",
    "water shortage",
    "no power",
    "power outage",
    "blackout",
    "sewage",
    "overflowing drain",
    "toilet overflow",
    "cctv",
    "dark corridor",
    "streetlight not working",
    "security",
    "theft",
    "harassment",
    "unsafe",
    "slippery floor",
    "major leak",
    "ac leaking heavily",
    "bus breakdown",
]

MEDIUM_KEYWORDS = [
    "wifi",
    "wi-fi",
    "internet",
    "network",
    "router",
    "slow connection",
    "projector",
    "computer",
    "pc not working",
    "keyboard",
    "mouse",
    "broken chair",
    "broken desk",
    "broken bench",
    "broken table",
    "furniture",
    "fan not working",
    "tube light",
    "bulb fused",
    "light flickering",
    "switch",
    "socket",
    "tap leaking",
    "dripping tap",
    "flush",
    "washbasin",
    "clogged sink",
    "garbage",
    "dirty",
    "sanitation",
    "bad smell",
    "foul smell",
    "unclean",
    "bus delay",
    "parking",
    "water cooler",
    "ac not cooling",
    "air conditioner",
    "whiteboard",
]

LOW_KEYWORDS = [
    "paint",
    "peeling",
    "scratch",
    "stain",
    "cosmetic",
    "minor",
    "faded",
    "squeaky",
    "dusty",
    "dust",
    "label",
    "signage",
    "notice board",
    "loose hinge",
    "small crack",
    "aesthetic",
    "curtain",
    "poster",
]

EMERGENCY_MESSAGE = (
    "IMMEDIATE SAFETY HAZARD DETECTED: If there is an active fire, gas leak, "
    "exposed live wire, electric shock risk, or immediate danger to life, please "
    "evacuate the area and contact Campus Security (Ext. 100 / +91-98000-00100) "
    "or Emergency Services (112) immediately. Do not wait for ticket resolution."
)


def recommend_priority(title: str, description: str = "", category_name: str = "") -> dict:
    """
    Analyze complaint text and return:
    {
      "suggested_priority": "low"|"medium"|"high"|"critical",
      "is_safety_hazard": bool,
      "matched_keywords": list[str],
      "reason": str,
      "emergency_message": str | None,
    }
    """
    combined = f"{title} {description} {category_name}".lower()

    hazard_hits = [kw for kw in SAFETY_HAZARD_KEYWORDS if kw in combined]
    if hazard_hits:
        return {
            "suggested_priority": "critical",
            "is_safety_hazard": True,
            "matched_keywords": hazard_hits[:5],
            "reason": f"Safety hazard keyword(s) detected: {', '.join(hazard_hits[:3])}. Escalated recommendation to Critical.",
            "emergency_message": EMERGENCY_MESSAGE,
        }

    critical_hits = [kw for kw in CRITICAL_KEYWORDS if kw in combined]
    if critical_hits:
        return {
            "suggested_priority": "critical",
            "is_safety_hazard": False,
            "matched_keywords": critical_hits[:5],
            "reason": f"Critical urgency term(s) found: {', '.join(critical_hits[:3])}.",
            "emergency_message": None,
        }

    high_hits = [kw for kw in HIGH_KEYWORDS if kw in combined]
    if high_hits:
        return {
            "suggested_priority": "high",
            "is_safety_hazard": False,
            "matched_keywords": high_hits[:5],
            "reason": f"High-impact issue indicator(s) found: {', '.join(high_hits[:3])}.",
            "emergency_message": None,
        }

    low_hits = [kw for kw in LOW_KEYWORDS if kw in combined]
    medium_hits = [kw for kw in MEDIUM_KEYWORDS if kw in combined]

    if medium_hits and not (len(low_hits) >= 2 and len(medium_hits) == 1):
        return {
            "suggested_priority": "medium",
            "is_safety_hazard": False,
            "matched_keywords": medium_hits[:5],
            "reason": f"Standard operational issue detected: {', '.join(medium_hits[:3])}.",
            "emergency_message": None,
        }

    if low_hits:
        return {
            "suggested_priority": "low",
            "is_safety_hazard": False,
            "matched_keywords": low_hits[:5],
            "reason": f"Minor/cosmetic maintenance term(s) found: {', '.join(low_hits[:3])}.",
            "emergency_message": None,
        }

    cat_lower = (category_name or "").lower()
    if "safety" in cat_lower or "security" in cat_lower:
        return {
            "suggested_priority": "high",
            "is_safety_hazard": False,
            "matched_keywords": [],
            "reason": "Safety and Security complaints default to High priority.",
            "emergency_message": None,
        }

    return {
        "suggested_priority": "medium",
        "is_safety_hazard": False,
        "matched_keywords": [],
        "reason": "Default recommendation based on standard campus SLA rules.",
        "emergency_message": None,
    }
