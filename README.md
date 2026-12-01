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

React 18

Recharts

React Icons

Fetch API

Create React App

📂 Project Structure
EstateMind-AI-Smart-Real-Estate-Insight-Platform/
│
├── backend/
│   ├── main.py
│   ├── feature_engineering.py
│   ├── pyproject.toml
│   └── README.md
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── PriceForecasting.js
│   │   │   └── PricePrediction.js
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
│
├── Models/
│   ├── real_estate_pipeline.joblib
│   └── all_region_models.joblib
│
├── Notebooks/
│   ├── Feature Engineering & Training
│   ├── Time Series Forecasting
│   ├── EDA Notebooks
│
├── LICENSE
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
uv run uvicorn main:app --reload --host 127.0.0.1 --port 8000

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

☁️ Deployment (Render backend + Vercel frontend)

1. Backend on Render
   - Push the whole repository to GitHub (the backend loads ../Models, so Models/ must be included).
   - Render > New > Blueprint, select the repo (uses render.yaml), or create a Web Service manually:
     - Build command: pip install -r requirements.txt
     - Start command: cd backend && uvicorn main:app --host 0.0.0.0 --port $PORT
     - Health check path: /healthz
     - Env var PYTHON_VERSION=3.11.9
   - Prophet + scikit-learn need roughly 400-500 MB RAM; use a plan with at least 1 GB if the free instance runs out of memory.
   - Verify: https://<your-backend>.onrender.com/available_regions

2. Frontend on Vercel
   - Vercel > Add New > Project, import the repo.
   - Root Directory: frontend (Create React App, build: npm run build, output: build).
   - Environment variable: REACT_APP_API_URL=https://<your-backend>.onrender.com (no trailing slash).
   - Redeploy the frontend whenever this variable changes (it is read at build time).

3. Lock down CORS
   - In Render, set FRONTEND_URL=https://<your-app>.vercel.app and redeploy the backend.
   - Multiple origins can be comma-separated.

📄 License

This project is licensed under the MIT License.
