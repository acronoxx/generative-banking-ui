from datetime import date

from fastapi.encoders import jsonable_encoder
from mcp.server.fastmcp import FastMCP, Context
from mcp.server.transport_security import TransportSecuritySettings
from mcp.server.fastmcp.exceptions import ToolError

from backend.app.mcp.auth import authenticated_customer

from backend.app.services.accounts import get_customer_accounts
from backend.app.services.transactions import get_account_transactions
from backend.app.services.cards import (
    get_customer_cards,
    get_customer_card,
)

from backend.app.services.analytics import (
    get_expense_summary,
    get_expenses_by_category,
    get_monthly_expenses,
)

from backend.app.services.banking_products import (
    get_banking_products,
    get_banking_product_by_id,
)

from backend.models.customers import Customer

from decimal import Decimal
from pydantic import ValidationError

from backend.app.schemas.transfers import TransferCreate

from backend.app.mcp.actions import (
    prepare_transfer_data,
    prepare_subscription_data,
)

# ============================================================
# MCP SERVER
# ============================================================

mcp = FastMCP(
    name="SoprIA Banking Tools",
    stateless_http=True,
    json_response=True,
    streamable_http_path="/",
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=True, allowed_hosts=["localhost:*", "127.0.0.1:*", "backend:8000"], allowed_origins=["http://localhost:*", "http://127.0.0.1:*", "http://backend:8000"]),
)


# ============================================================
# HELPERS
# ============================================================

DEBIT_TYPES = {
    "card_payment",
    "direct_debit",
    "withdrawal",
    "transfer_out",
    "bank_fee",
}

CREDIT_TYPES = {
    "salary",
    "transfer_in",
    "refund",
    "cash_deposit",
}


def mask_iban(iban: str) -> str:
    return f"{iban[:4]} **** **** {iban[-4:]}"


def serialize_product(product) -> dict:
    return {
        "id": product.id,
        "name": product.name,
        "description": product.description,
        "product_type": product.product_type,
        "monthly_fee": str(product.monthly_fee),
        "status": product.status,
    }


# ============================================================
# SERVER HEALTH
# ============================================================

@mcp.tool()
def ping() -> dict:
    """Check whether the banking MCP server is operational."""

    return {
        "status": "ok",
        "service": "banking-mcp",
    }


# ============================================================
# ACCOUNTS
# ============================================================

@mcp.tool()
def list_accounts(ctx: Context) -> list[dict]:
    """
    Return all bank accounts belonging to the authenticated
    customer, including their balances, account types,
    masked IBANs, currencies and account IDs.
    """

    with authenticated_customer(ctx) as (db, user):

        accounts = get_customer_accounts(db, user)

        return [
            {
                "id": account.id,
                "account_type": account.account_type,
                "masked_iban": mask_iban(account.iban),
                "balance": str(account.balance),
                "currency": account.currency,
                "status": account.status,
            }
            for account in accounts
        ]


# ============================================================
# TRANSACTIONS
# ============================================================

@mcp.tool()
def get_recent_transactions(
    ctx: Context,
    account_id: int,
    limit: int = 10,
) -> list[dict]:
    """
    Return the most recent transactions of an account
    belonging to the authenticated customer.

    Use list_accounts first to obtain the account ID.
    Debit amounts are negative and credit amounts positive.
    The limit must be between 1 and 100.
    """

    if not 1 <= limit <= 100:
        raise ToolError("Limit must be between 1 and 100")

    with authenticated_customer(ctx) as (db, user):

        transactions = get_account_transactions(
            db,
            user,
            account_id,
        )

        results = []

        for transaction in transactions[:limit]:

            if transaction.type in DEBIT_TYPES:
                amount = -abs(transaction.amount)

            elif transaction.type in CREDIT_TYPES:
                amount = abs(transaction.amount)

            else:
                raise ToolError(
                    "Unsupported transaction type"
                )

            results.append({
                "id": transaction.id,
                "account_id": transaction.account_id,
                "type": transaction.type,
                "amount": str(amount),
                "currency": transaction.currency,
                "description": transaction.description,
                "merchant": transaction.merchant,
                "category": (
                    transaction.category.name
                    if transaction.category is not None
                    else None
                ),
                "transaction_date": (
                    transaction.transaction_date.isoformat()
                ),
                "status": transaction.status,
            })

        return results


# ============================================================
# EXPENSE ANALYTICS
# ============================================================

@mcp.tool()
def expense_summary(
    ctx: Context,
    start_date: date,
    end_date: date,
) -> dict:
    """
    Return the customer's total completed expenses in EUR
    and transaction count for an inclusive date range.

    Expenses include card payments, direct debits and bank fees.
    Dates must use YYYY-MM-DD format.
    """

    with authenticated_customer(ctx) as (db, user):

        result = get_expense_summary(
            db,
            user,
            start_date,
            end_date,
        )

        return jsonable_encoder(result)


@mcp.tool()
def get_spending_by_category(
    ctx: Context,
    start_date: date,
    end_date: date,
) -> list[dict]:
    """
    Return the customer's completed EUR expenses grouped
    by category for an inclusive date range.

    Includes category names, total amounts and transaction counts.
    Use this result to generate a SpendingChart.
    Dates must use YYYY-MM-DD format.
    """

    with authenticated_customer(ctx) as (db, user):

        result = get_expenses_by_category(
            db,
            user,
            start_date,
            end_date,
        )

        return jsonable_encoder(result)


@mcp.tool()
def monthly_expenses(
    ctx: Context,
    start_date: date,
    end_date: date,
) -> list[dict]:
    """
    Return the customer's completed EUR expenses grouped
    by month over an inclusive date range.

    Dates must use YYYY-MM-DD format.
    """

    with authenticated_customer(ctx) as (db, user):

        result = get_monthly_expenses(
            db,
            user,
            start_date,
            end_date,
        )

        return jsonable_encoder(result)


@mcp.tool()
def compare_spending(
    ctx: Context,
    first_start_date: date,
    first_end_date: date,
    second_start_date: date,
    second_end_date: date,
) -> dict:
    """
    Compare the customer's completed EUR expenses between
    two date ranges.

    Returns both totals, the absolute difference and the
    percentage change relative to the first period.

    Dates must use YYYY-MM-DD format.
    """

    with authenticated_customer(ctx) as (db, user):

        first = get_expense_summary(
            db,
            user,
            first_start_date,
            first_end_date,
        )

        second = get_expense_summary(
            db,
            user,
            second_start_date,
            second_end_date,
        )

        first_total = first["total_expenses"]
        second_total = second["total_expenses"]

        difference = second_total - first_total

        percentage_change = (
            round(difference / first_total * 100, 2)
            if first_total != 0
            else None
        )

        return {
            "first_period": {
                "start_date": first_start_date.isoformat(),
                "end_date": first_end_date.isoformat(),
                "total": str(first_total),
            },
            "second_period": {
                "start_date": second_start_date.isoformat(),
                "end_date": second_end_date.isoformat(),
                "total": str(second_total),
            },
            "difference": str(difference),
            "percentage_change": (
                str(percentage_change)
                if percentage_change is not None
                else None
            ),
            "currency": "EUR",
        }


# ============================================================
# BANKING PRODUCTS
# ============================================================

@mcp.tool()
def list_products(
    ctx: Context,
    product_type: str | None = None,
    limit: int = 50,
) -> list[dict]:
    """
    List available active banking products, including
    their IDs, names, descriptions and monthly fees.

    Optionally filter by product type.
    Use this result to generate ProductCard components.
    This tool does not subscribe the customer to any product.
    """

    if not 1 <= limit <= 100:
        raise ToolError("Limit must be between 1 and 100")

    with authenticated_customer(ctx) as (db, user):

        products = get_banking_products(
            db,
            product_type=product_type,
            active_only=True,
            limit=limit,
        )

        return [
            serialize_product(product)
            for product in products
        ]


@mcp.tool()
def get_product_details(
    ctx: Context,
    product_id: int,
) -> dict:
    """
    Return detailed information about an active banking
    product using its ID.

    This tool does not create a subscription.
    """

    with authenticated_customer(ctx) as (db, user):

        product = get_banking_product_by_id(
            db,
            product_id,
        )

        if product.status != "active":
            raise ToolError("Product unavailable")

        return serialize_product(product)


# ============================================================
# BANKING ADVISOR
# ============================================================

@mcp.tool()
def get_advisor(ctx: Context) -> dict:
    """
    Return the contact information of the banking advisor
    assigned to the authenticated customer.

    Includes name, email, phone and specialisation.
    """

    with authenticated_customer(ctx) as (db, user):

        customer = db.get(Customer, user.customer_id)

        if customer is None:
            raise ToolError("Customer not found")

        advisor = customer.advisor

        if advisor is None or advisor.status != "active":
            raise ToolError("No active advisor assigned")

        return {
            "id": advisor.id,
            "name": advisor.name,
            "email": advisor.email,
            "phone": advisor.phone,
            "specialisation": advisor.specialisation,
        }
# ============================================================
# TRANSFER PREPARATION
# ============================================================

@mcp.tool()
def prepare_transfer(
    ctx: Context,
    source_account_id: int,
    destination_account_id: int,
    amount: Decimal,
    description: str = "Bank transfer",
) -> dict:
    """
    Prepare a transfer between two accounts belonging
    to the authenticated customer.

    Use list_accounts first to identify the accounts.

    This tool validates the transfer and returns a preview.
    It does not execute the transfer or modify balances.

    The customer must explicitly confirm the operation
    through the frontend.

    Never claim that a prepared transfer has been completed.
    """

    with authenticated_customer(ctx) as (db, user):

        try:
            payload = TransferCreate(
                source_account_id=source_account_id,
                destination_account_id=destination_account_id,
                amount=amount,
                description=description,
            )

        except ValidationError as exc:
            raise ToolError("Invalid transfer parameters") from exc

        return prepare_transfer_data(
            db=db,
            user=user,
            payload=payload,
        )


# ============================================================
# SUBSCRIPTION PREPARATION
# ============================================================

@mcp.tool()
def prepare_subscription(
    ctx: Context,
    product_id: int,
) -> dict:
    """
    Prepare a subscription to an active banking product.

    Use list_products first to identify the product.

    Returns the product details and monthly fee
    for customer confirmation.

    This tool does not create a subscription.

    Never claim that a prepared subscription is active.
    """

    with authenticated_customer(ctx) as (db, user):

        return prepare_subscription_data(
            db=db,
            user=user,
            product_id=product_id,
        )
@mcp.tool()
def list_cards(ctx: Context) -> list[dict]:
    """List the authenticated customer's bank cards."""

    with authenticated_customer(ctx) as (db, user):

        cards = get_customer_cards(db, user)

        return [
            {
                "id": card.id,
                "account_id": card.account_id,
                "card_type": card.card_type,
                "last_four_digits": card.last_four_digits,
                "status": card.status,
                "currency": card.currency,
            }
            for card in cards
        ]


@mcp.tool()
def get_card_details(
    ctx: Context,
    card_id: int
) -> dict:
    """Get the details and limits of a customer's card."""

    with authenticated_customer(ctx) as (db, user):

        card = get_customer_card(db, user, card_id)

        return {
            "id": card.id,
            "account_id": card.account_id,
            "card_type": card.card_type,
            "last_four_digits": card.last_four_digits,
            "status": card.status,
            "currency": card.currency,
            "daily_payment_limit": str(
                card.daily_payment_limit
            ),
            "monthly_payment_limit": str(
                card.monthly_payment_limit
            ),
            "daily_withdrawal_limit": str(
                card.daily_withdrawal_limit
            ),
        }