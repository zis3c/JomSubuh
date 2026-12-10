from datetime import date, datetime, timedelta, timezone

MYT = timezone(timedelta(hours=8))


def to_malaysia_date(dt: datetime) -> date:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(MYT).date()


def compute_subuh_summary(records: list[tuple[datetime, str]], today_myt: date | None = None) -> dict:
    """
    Computes Subuh attendance consistency metrics in Malaysia time (UTC+8).
    `records` is a list of (server_received_at, status).
    Only `verified` records count toward streaks.
    """
    today = today_myt or datetime.now(MYT).date()
    day_status: dict[date, str] = {}
    verified_dates: set[date] = set()

    for received_at, status in records:
        d = to_malaysia_date(received_at)
        if status == "verified":
            verified_dates.add(d)
            day_status[d] = "verified"
        elif d not in day_status:
            day_status[d] = status

    # Current streak: consecutive verified days ending today (or yesterday if today not yet checked in)
    current_streak = 0
    cursor = today if today in verified_dates else today - timedelta(days=1)
    while cursor in verified_dates:
        current_streak += 1
        cursor -= timedelta(days=1)

    # Longest streak across all verified dates
    longest_streak = 0
    if verified_dates:
        sorted_days = sorted(verified_dates)
        run = 1
        longest_streak = 1
        for i in range(1, len(sorted_days)):
            if sorted_days[i] == sorted_days[i - 1] + timedelta(days=1):
                run += 1
                longest_streak = max(longest_streak, run)
            else:
                run = 1

    # Last 14 days strip (oldest -> newest)
    last_14_days = []
    for offset in range(13, -1, -1):
        d = today - timedelta(days=offset)
        last_14_days.append(
            {
                "date": d.isoformat(),
                "day_label": d.strftime("%d"),
                "status": day_status.get(d, "none"),
            }
        )

    return {
        "current_streak": current_streak,
        "longest_streak": longest_streak,
        "total_verified": len(verified_dates),
        "timezone": "Asia/Kuala_Lumpur",
        "last_14_days": last_14_days,
    }
