from sqlalchemy.orm import Session
import models
import schemas

def get_parameter(db: Session, key: str):
    return db.query(models.Parameter).filter(models.Parameter.key == key).first()

def get_parameters(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Parameter).offset(skip).limit(limit).all()

def update_parameter(db: Session, key: str, value: float):
    db_param = get_parameter(db, key)
    if db_param:
        db_param.value = value
        db.commit()
        db.refresh(db_param)
        return db_param
    return None

def init_default_parameters(db: Session):
    defaults = {
        "exchange_rate_usd_rmb": {"value": 7.19, "description": "美元对人民币预估汇率"},
        "japan_tax_rate": {"value": 0.10, "description": "日本商业件消费税率(10%)"},
        "jpy_conversion_factor": {"value": 26.0, "description": "计算建议日元售价的乘数系数(26)"},
        "profit_margin_factor": {"value": 22.0, "description": "利润率反推用的回款核算系数(22)"},
        "tax_deduction_rate": {"value": 0.17, "description": "扣完税计算比率(17%)"},
        "commercial_clearance_fee": {"value": 50.0, "description": "商业件税金附加固定手续费(50元)"}
    }
    
    for key, data in defaults.items():
        existing = get_parameter(db, key)
        if not existing:
            new_param = models.Parameter(key=key, value=data["value"], description=data["description"])
            db.add(new_param)
    db.commit()
