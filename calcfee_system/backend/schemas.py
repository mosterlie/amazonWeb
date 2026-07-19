from pydantic import BaseModel
from typing import List, Optional

class ProductInput(BaseModel):
    purchase_price: float
    length: float
    width: float
    height: float
    actual_weight: float

class ChannelResult(BaseModel):
    channel_name: str
    status: str  # "可用" 或 "拒收"
    reject_reason: Optional[str] = None
    billing_weight: float = 0.0
    base_fee: float = 0.0
    surcharge: float = 0.0
    tax: float = 0.0
    total_shipping_fee: float = 0.0
    total_cost: float = 0.0
    planned_profit: float = 0.0
    suggested_price_jpy: float = 0.0
    after_tax_price: float = 0.0
    profit_margin: float = 0.0

class CommonDetails(BaseModel):
    vol_6000: float
    vol_8000: float
    sum_sides: float
    max_side: float
    declared_value: float
    tax_commercial: float

class CalculateResponse(BaseModel):
    common: CommonDetails
    results: List[ChannelResult]

class ParameterBase(BaseModel):
    value: float
    description: Optional[str] = None

class ParameterCreate(ParameterBase):
    key: str

class ParameterResponse(ParameterCreate):
    id: int
    class Config:
        orm_mode = True
        from_attributes = True
