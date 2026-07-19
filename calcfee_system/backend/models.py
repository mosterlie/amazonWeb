from sqlalchemy import Column, Integer, String, Float
from database import Base

class Parameter(Base):
    __tablename__ = "parameters"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(50), unique=True, index=True, nullable=False)
    value = Column(Float, nullable=False)
    description = Column(String(255))
