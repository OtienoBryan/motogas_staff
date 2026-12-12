# MotorGas Staff Check-in

A small web app where staff check in and check out of their shift.
Staff sign in with their **employee ID** (`staff.empl_no`) and their usual password.

Check-ins are saved in the same `shifts` table as the attendant mobile app, so they appear
in the admin Attendance, Working Days and HR dashboard pages (notes: "Self check-in (web)").

## Rules
- One check-in per day; the station comes from the staff profile (HR must assign one).
- Check-out closes the shift opened in the last 24 hours. Older open shifts are closed by HR in Attendance.
- Times are Nairobi time, taken from the server (not the phone).
- Location is recorded with each check-in / check-out if the browser allows it.
- A check-in login only works for the check-in endpoints (`/api/portal/*`), never the admin API.
  Sessions last 12 hours; "Sign out" revokes the session.

## Run locally
```bash
npm install
npm run dev        # http://localhost:3003 (proxies /api to the backend on localhost:3005)
```

## Deploy (Vercel)
Create a separate Vercel project with this folder as the root directory.
Build command `npm run build`, output directory `dist`. `vercel.json` proxies `/api` to the backend server.
