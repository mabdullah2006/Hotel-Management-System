# Security
Default deny; role and active checks on every request; field validation; text rendered with textContent; CSP headers on Vercel. The Firebase web config is public by design.

| Role | Access |
|---|---|
| owner | everything, including rates, expenses, reports, staff, log |
| receptionist | bookings, check-in/out, orders, payments, bills, room status |
| kitchen | read rooms; add orders to checked-in rooms |
| housekeeping | read rooms; change status of unoccupied rooms |

Kitchen and housekeeping can also read `nights` (room and date only, no guest data).

## Limitations (need trusted server code, e.g. Cloud Functions)
- Bill totals and "fully paid at checkout" are calculated in the browser; rules cannot sum orders and payments.
- The activity log is written by the app, so a technical staff member could skip it. Entries cannot be edited or deleted in the app.
- A receptionist using developer tools could delete night locks or set room status incorrectly.
- Card payments are only recorded, never processed or verified.
- Creating logins and deleting accounts is done in Firebase Console.

## Permission tests
1. Signed out: no data loads. 2. Kitchen sees only Dashboard and Kitchen. 3. Housekeeping cannot change an occupied room. 4. Receptionist entering a different rate is refused. 5. Booking the same room and date twice is refused. 6. Inactive user cannot sign in.
