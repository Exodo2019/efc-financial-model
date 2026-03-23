from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from database import engine, Base
from routers import upload, analysis, companies

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="EFC Financial Model API",
    description="Goldman Sachs Private Wealth Diagnostic Report System",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router)
app.include_router(analysis.router)
app.include_router(companies.router)


@app.get("/")
def root():
    return {"message": "EFC Financial Model API", "version": "1.0.0", "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok"}
