import os

import psycopg
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from auth import create_access_token, get_current_user_id, password_hash
from database import get_db_connection
from models import ExpenseCreate, UserLogin, UserRegister

app = FastAPI()

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(
        dict.fromkeys([FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173"])
    ),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/register", status_code=201)
def register_user(user: UserRegister):
    hashed = password_hash.hash(user.password)
    clean_email = user.email.strip().lower()

    query = """
        INSERT INTO users (email, password_hash)
        VALUES (%s, %s)
        RETURNING id, email, created_at;
    """

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(query, (clean_email, hashed))
                new_user = cur.fetchone()
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="Email already registered")

    return new_user


@app.post("/login")
def login_user(user: UserLogin):
    clean_email = user.email.strip().lower()

    query = "SELECT id, email, password_hash FROM users WHERE email = %s;"
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, (clean_email,))
            db_user = cur.fetchone()

    if not db_user or not password_hash.verify(user.password, db_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(db_user["id"], db_user["email"])
    return {"access_token": token, "token_type": "bearer"}


@app.get("/expenses")
def get_expenses(
    category: str | None = None,
    user_id: int = Depends(get_current_user_id),
):
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            if category:
                cur.execute(
                    "SELECT * FROM expenses WHERE user_id = %s AND category = %s ORDER BY id DESC;",
                    (user_id, category),
                )
            else:
                cur.execute(
                    "SELECT * FROM expenses WHERE user_id = %s ORDER BY id DESC;",
                    (user_id,),
                )
            return cur.fetchall()


@app.post("/expenses", status_code=201)
def create_expense(
    expense: ExpenseCreate,
    user_id: int = Depends(get_current_user_id),
):
    query = """
        INSERT INTO expenses (title, category, pay_mode, amount, expense_date, user_id)
        VALUES (%s, %s, %s, %s, %s, %s)
        RETURNING *;
    """
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                query,
                (
                    expense.title,
                    expense.category,
                    expense.pay_mode,
                    expense.amount,
                    expense.expense_date,
                    user_id,
                ),
            )
            return cur.fetchone()


@app.get("/expenses/summary")
def get_summary(user_id: int = Depends(get_current_user_id)):
    query = """
        SELECT category, COUNT(*) AS expense_count, SUM(amount) AS total_amount
        FROM expenses
        WHERE user_id = %s
        GROUP BY category
        ORDER BY total_amount DESC;
    """
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, (user_id,))
            return cur.fetchall()


@app.delete("/expenses/{expense_id}")
def delete_expense(
    expense_id: int,
    user_id: int = Depends(get_current_user_id),
):
    query = "DELETE FROM expenses WHERE id = %s AND user_id = %s RETURNING id;"
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, (expense_id, user_id))
            deleted = cur.fetchone()

    if not deleted:
        raise HTTPException(status_code=404, detail="Expense not found")

    return {"message": f"Expense {expense_id} deleted"}
