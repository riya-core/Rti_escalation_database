# RTI DBMS Project (Light Frontend + Node.js Backend)

This project keeps your SQL schema logic intact and provides:
- Landing/front page style portal UI
- Signup/Login for applicants
- File RTI application
- View only logged-in applicant's applications with status tracking
- Applicant notifications

## 1) Database Setup (Use your SQL as-is)

Run:

```sql
SOURCE backend/schema.sql;
```

Or paste the file contents into MySQL client/workbench and execute.

## 2) Configure Environment

Copy `.env.example` to `.env` and set values:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=rti_system
PORT=3000
JWT_SECRET=replace_with_random_secret
```

## 3) Install and Run

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000).

## API Endpoints

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/authorities`
- `POST /api/rti`
- `GET /api/my-applications`
- `GET /api/my-notifications`

## Note

The `APPLICANT.pass` column is `VARCHAR(20)` in your schema, so this implementation stores password text matching that schema constraint to avoid changing your SQL design.

## Upload to GitHub

Run these commands from the project root:

```bash
git init
git add .
git commit -m "Initial commit: RTI DBMS project"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```
