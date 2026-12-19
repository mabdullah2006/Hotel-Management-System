# Database
| Collection / ID | Fields (type) | Example |
|---|---|---|
| users/{authUID} | name string, role string, active bool | Staff A, receptionist, true |
| rooms/{101..118} | rate int, status string, bookingId string | 5000, available, "" |
| bookings/{auto} | room, guest, phone, inDate, outDate, status strings; persons, rate, total int | "101", "Guest A", "0000", 2027-01-01, 2027-01-03, booked, 2, 5000, 0 |
| bookings/{id}/orders/{auto} | item string, qty int, price int, by uid, at date string | Tea, 2, 100 |
| bookings/{id}/payments/{auto} | amount int, method string, date string, by uid | 3000, cash |
| nights/{room_date} | room, date, bookingId strings | 101_2027-01-01 |
| expenses/{auto} | date, category, note strings; amount int | utilities, 8000 |
| logs/{auto} | action string, by uid, at timestamp | "Rate room 101: 5000 to 6000" |

Relationships: room 1-many bookings; booking 1-many orders, payments, nights. Dates are YYYY-MM-DD; money is whole rupees.
Room statuses: available, occupied, cleaning, out_of_order ("booked" is derived from nights). Booking statuses: booked, in, out, cancelled.
Index: collection-group `payments.date` (see README step 6). Roles and first admin: SECURITY.md and README steps 7-8.
