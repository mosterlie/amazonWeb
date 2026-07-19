from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import uvicorn

import models, schemas, crud
from database import engine, get_db
from logic import calculate_logistics

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Amazon Logistics Calc API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    db = next(get_db())
    crud.init_default_parameters(db)

@app.get("/api/parameters", response_model=list[schemas.ParameterResponse])
def read_parameters(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_parameters(db, skip=skip, limit=limit)

@app.put("/api/parameters/{key}", response_model=schemas.ParameterResponse)
def update_parameter(key: str, param: schemas.ParameterBase, db: Session = Depends(get_db)):
    db_param = crud.update_parameter(db, key, param.value)
    if db_param is None:
        raise HTTPException(status_code=404, detail="Parameter not found")
    return db_param

@app.post("/api/calculate", response_model=schemas.CalculateResponse)
def calculate(item: schemas.ProductInput, db: Session = Depends(get_db)):
    # 动态加载数据库中的参数配置
    db_params = crud.get_parameters(db)
    params_dict = {p.key: p.value for p in db_params}
    
    response_data = calculate_logistics(item, params_dict)
    # 按总成本从低到高排序
    response_data.results.sort(key=lambda x: (x.status != "可用", x.total_cost))
    
    return response_data

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
