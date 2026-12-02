EstateMind AI – Smart Real Estate Insight Platform

A comprehensive AI-powered real estate analytics platform that provides price prediction and time series market forecasting across regions using Machine Learning and Prophet models.
Built with FastAPI, React, scikit-learn, and Prophet, the platform combines predictive modeling with intuitive visual dashboards.

📌 Features
🏡 Price Prediction

Predict real estate prices based on:

Location

City

BHK

Total Area

Price per SQFT

Bathrooms

Balcony

Model: BaggingRegressor (Decision Tree base estimators)
File: real_estate_pipeline_v20250915_182141.joblib

📈 Time Series Forecasting

Single Region Market Forecast

Multi-Region Forecast Comparison

Historical Trend Analysis & Market Insights

Confidence Interval Visualization

Forecast Horizon: 1–36 months
Model: Prophet
File: all_region_models.joblib

🎨 Visualization

Interactive charts (Recharts)

Forecast vs. Actual graphs

Confidence intervals

Mobile-friendly responsive UI

🛠 Technology Stack
Backend

FastAPI (0.104+)

scikit-learn (1.7.1)

Prophet (1.1.0+)

pandas, numpy, joblib

uv (Python package manager)

Server: Uvicorn

Frontend

React 19

Recharts

React Icons

Fetch API

Create React App

📂 Project Structure
EstateMind-AI-Smart-Real-Estate-Insight-Platform/
│
├── backend/
│   ├── main.py                    # compatibility shim: `uvicorn main:app` still works
│   ├── feature_engineering.py     # imported by the pickled ML pipeline (do not move)
│   ├── alembic.ini
│   ├── alembic/                   # database migrations
│   └── app/
│       ├── main.py                # FastAPI app, CORS, error handlers
│       ├── api/routes/            # prediction, forecasting, properties, history, dashboard, health
│       ├── core/                  # config (env vars), logging, errors
│       ├── database/              # engine, sessions, migration runner
│       ├── models/                # SQLAlchemy 2 models
│       ├── schemas/               # Pydantic schemas
│       ├── services/              # business logic
│       └── ml/                    # model loading and inference (models are never retrained)
│
├── frontend/
│   └── src/
│       ├── pages/                 # Dashboard, PricePrediction, MarketForecasting,
│       │                          # SavedProperties, PredictionHistory, Settings
│       ├── components/            # layout, charts, forms, UI kit
│       ├── styles/                # design tokens + base/layout/page styles
│       ├── api/, context/, hooks/, utils/
│       └── App.js, index.js
│
├── Models/                        # trained artifacts (unchanged)
├── Notebooks/
├── requirements.txt               # used by Render
├── render.yaml                    # Render blueprint
└── README.md

🚀 Installation & Setup
1️⃣ Clone the Repository
git clone https://github.com/roysarvesh/EstateMind-AI-Smart-Real-Estate-Insight-Platform.git
cd EstateMind-AI-Smart-Real-Estate-Insight-Platform

🖥 Backend Setup
Install uv

Windows:

powershell -c "irm https://astral.sh/uv/install.ps1 | iex"


macOS/Linux:

curl -LsSf https://astral.sh/uv/install.sh | sh

Install Dependencies
uv sync          # run from the repository root (pyproject.toml / uv.lock live here)

Run Backend
cd backend
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

🌐 Frontend Setup
cd frontend
npm install
npm start      # uses http://127.0.0.1:8000 unless REACT_APP_API_URL is set


Frontend URL:

http://localhost:3000


Backend URL:

http://127.0.0.1:8000

📊 Models
Price Prediction Model

BaggingRegressor

Features: Location, City, BHK, Area, Price/SQFT, Bathrooms, Balcony

File: real_estate_pipeline_v20250915_182141.joblib

Prophet Time Series Models

50+ US regions

Forecast horizon: 36 months

File: all_region_models.joblib

🗄️ Database (Supabase PostgreSQL)

Predictions, saved properties, forecast runs and activity are stored in PostgreSQL (SQLAlchemy 2, Alembic, psycopg 3).
The app runs without a database: price prediction and forecasting still work, but history, saved properties and the
dashboard counters need `DATABASE_URL`.

1. Create a project at supabase.com.
2. In the dashboard click **Connect** and copy the **Session pooler** string (host `...pooler.supabase.com`, port 5432).
   Render's network is IPv4-only, and Supabase's direct connection (`db.<ref>.supabase.co`) is IPv6-only on the free plan,
   so use the session pooler. (The transaction pooler on port 6543 also works; the app detects it and disables prepared statements.)
3. Set it as `DATABASE_URL` (see `backend/.env.example`). Never commit it.
4. Create the tables once, from `backend/`:

       export DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
       python -m app.database.migrate        # or: alembic upgrade head

   On Render the start command runs the same migration automatically on every deploy.
5. The migration enables Row Level Security on every table and revokes the `anon`/`authenticated` roles' access, so the tables
   are NOT readable through Supabase's public Data API. The backend connects as the database owner, which is unaffected.

Tables: `users` (reserved for multi-user mode), `properties`, `predictions`, `forecast_history`, `activity_logs`.
The app is single-user for now (`user_id` is NULL) and has no login.

☁️ Deployment (Render backend + Vercel frontend)

1. Backend on Render
   - Push the whole repository to GitHub (the backend loads ../Models, so Models/ must be included).
   - Render > New > Blueprint, select the repo (uses render.yaml), or create a Web Service manually:
     - Build command: pip install -r requirements.txt
     - Start command: cd backend && python -m app.database.migrate && uvicorn app.main:app --host 0.0.0.0 --port $PORT
     - Health check path: /healthz
     - Env vars: PYTHON_VERSION=3.11.9, DATABASE_URL (Supabase session pooler string), FRONTEND_URL
   - Prophet + scikit-learn need roughly 400-500 MB RAM; use a plan with at least 1 GB if the free instance runs out of memory.
   - Verify: https://<your-backend>.onrender.com/healthz shows models and database status.

2. Frontend on Vercel
   - Vercel > Add New > Project, import the repo.
   - Root Directory: frontend (Create React App, build: npm run build, output: build).
   - Environment variable: REACT_APP_API_URL=https://<your-backend>.onrender.com (no trailing slash).
   - Redeploy the frontend whenever this variable changes (it is read at build time).

3. Lock down CORS
   - In Render, set FRONTEND_URL=https://<your-app>.vercel.app and redeploy the backend.
   - Multiple origins can be comma-separated.

🔌 API

Existing endpoints (unchanged request/response shape; `/predict_price` gains optional extra fields):

    GET  /healthz            liveness + model/database status (always 200)
    GET  /available_regions
    POST /predict_price      optional ?property_id= links the prediction to a saved property
    POST /forecast           optional ?record=false skips saving the run to history

New endpoints (need the database):

    GET    /api/dashboard/stats
    GET    /api/predictions              filters: q, city, date_from, date_to, min_price, max_price, sort, limit, offset
    GET    /api/predictions/{id}
    DELETE /api/predictions/{id}
    DELETE /api/predictions?confirm=true   (Settings > Clear history)
    GET    /api/properties               POST /api/properties
    GET    /api/properties/{id}          PUT /api/properties/{id}      DELETE /api/properties/{id}
    GET    /api/forecast/history
    GET    /api/activity

Interactive docs: /docs

Note: the price model works with Indian property data (prices in lakhs/crores), while the forecasting models are
Zillow-style US regional home value series in USD. The UI labels each accordingly.

📄 License

This project is licensed under the MIT License.
