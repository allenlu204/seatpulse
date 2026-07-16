RESTAURANT_LIST_KEY = "seatpulse:cache:v1:restaurants:list"


def restaurant_detail_key(restaurant_id: str) -> str:
    return f"seatpulse:cache:v1:restaurant:{restaurant_id}"
