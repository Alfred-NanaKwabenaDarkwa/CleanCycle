import asyncio
import json
import urllib.request
import urllib.error
from datetime import datetime
from ..database import SessionLocal
from .. import models
from ..config import settings

# Configuration constants for mybin
MY_BIN_MAC = "MY_BIN_MAC"
EMPTY_BIN_LENGTH_CM = 32.0
FULL_BIN_DISTANCE_CM = 2.0  # Safe blind-spot distance for HC-SR04 sensor

# Track the last entry_id to avoid duplicate writes
_last_entry_id = None

def calculate_fill_percentage(distance: float) -> float:
    """
    Calculates fill rate percentage for a 32 cm bin.
    distance = ultrasonic sensor reading in cm.
    32 cm → 0% full (empty), 2 cm → 100% full.
    """
    span = EMPTY_BIN_LENGTH_CM - FULL_BIN_DISTANCE_CM  # 30.0 cm
    if span <= 0:
        return 0.0
    fill = ((EMPTY_BIN_LENGTH_CM - distance) / span) * 100.0
    return round(max(0.0, min(100.0, fill)), 1)

async def fetch_thingspeak_last_entry(channel_id: str, read_key: str):
    """
    Performs a blocking-free HTTP request to fetch the last entry from the ThingSpeak channel.
    Returns the parsed JSON dict or None on failure.
    """
    url = f"https://api.thingspeak.com/channels/{channel_id}/feeds/last.json?api_key={read_key}"
    
    def http_get():
        req = urllib.request.Request(url, headers={'User-Agent': 'CleanCyclePoller/1.0'})
        with urllib.request.urlopen(req, timeout=10) as response:
            return json.loads(response.read().decode('utf-8'))
            
    return await asyncio.to_thread(http_get)

async def update_mybin_telemetry():
    """
    Fetches the latest reading from ThingSpeak and updates the 'mybin' record.
    Uses field1 as the single ultrasonic distance reading.
    Only writes to DB when a new entry_id is received from ThingSpeak.
    """
    global _last_entry_id

    channel_id = settings.THINGSPEAK_CHANNEL_ID
    read_key = settings.THINGSPEAK_READ_API_KEY
    
    if not channel_id or not read_key or str(channel_id).strip() == "":
        # No channel configured — skip silently
        return

    try:
        feed = await fetch_thingspeak_last_entry(str(channel_id).strip(), read_key)
    except Exception as e:
        print(f"[ThingSpeak Poller] Error fetching channel {channel_id}: {e}")
        return

    if not feed:
        return

    # Check if this is a new entry to avoid duplicate writes
    entry_id = feed.get("entry_id")
    if entry_id is not None and entry_id == _last_entry_id:
        # Same reading as last time — no update needed
        return
    _last_entry_id = entry_id

    # Read distance from field1
    field1 = feed.get("field1")
    if field1 is None:
        print(f"[ThingSpeak Poller] field1 is null in entry {entry_id}, skipping.")
        return

    try:
        distance_cm = float(field1)
    except (ValueError, TypeError):
        print(f"[ThingSpeak Poller] field1 value '{field1}' is not a valid number, skipping.")
        return

    # Calculate the single fill rate
    fill_rate = calculate_fill_percentage(distance_cm)

    # Update database — use the same fill value for both organic and inorganic columns
    # so the existing data model stays compatible
    db = SessionLocal()
    try:
        mybin = db.query(models.Bin).filter(models.Bin.mac_address == MY_BIN_MAC).first()
        if not mybin:
            mybin = models.Bin(
                mac_address=MY_BIN_MAC,
                location_name="mybin",
                latitude=5.6500,
                longitude=-0.1870,
                organic_fill_rate=fill_rate,
                inorganic_fill_rate=fill_rate,
                bin_type="SmartBin"
            )
            db.add(mybin)
        else:
            mybin.organic_fill_rate = fill_rate
            mybin.inorganic_fill_rate = fill_rate
            mybin.last_updated = datetime.utcnow()
            
        # Log telemetry record
        log_entry = models.TelemetryLog(
            bin_mac=MY_BIN_MAC,
            organic_distance=distance_cm,
            inorganic_distance=distance_cm,
            organic_fill_rate=fill_rate,
            inorganic_fill_rate=fill_rate,
            timestamp=datetime.utcnow()
        )
        db.add(log_entry)
        db.commit()
        
        print(f"[ThingSpeak Poller] LIVE entry#{entry_id} -> distance={distance_cm:.1f}cm, fill={fill_rate:.1f}%")
        
    except Exception as db_err:
        print(f"[ThingSpeak Poller] Database update failed: {db_err}")
        db.rollback()
    finally:
        db.close()

async def start_thingspeak_poller():
    """
    Main loop — polls ThingSpeak every 15 seconds for new sensor data.
    """
    channel_id = settings.THINGSPEAK_CHANNEL_ID
    if not channel_id or str(channel_id).strip() == "":
        print("[ThingSpeak Poller] THINGSPEAK_CHANNEL_ID not set. Poller will not start.")
        return

    print(f"[ThingSpeak Poller] Started. Polling channel {channel_id} every 15s.")
        
    while True:
        try:
            await update_mybin_telemetry()
        except Exception as e:
            print(f"[ThingSpeak Poller] Unexpected exception: {e}")
        await asyncio.sleep(15)
