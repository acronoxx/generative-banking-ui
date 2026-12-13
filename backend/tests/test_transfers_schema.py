from decimal import Decimal
from backend.app.schemas.transfers import TransferCreate
import pytest
from pydantic import ValidationError

def test_valid_transfer_accepted():
    transfer= TransferCreate(
        source_account_id=1,
        destination_account_id=2,
        amount= Decimal("50.00"),
        description=" Loyer ",
    )
    assert transfer.amount == Decimal("50.00")
    assert transfer.description == "Loyer"

def test_transfers_vide():
    with pytest.raises(ValidationError): 
        TransferCreate(
            source_account_id=1,
            destination_account_id=2,
            amount= Decimal("0.00"),
            description="Loyer",
        )

def test_transfers_negatif():
    with pytest.raises(ValidationError): 
        TransferCreate(
            source_account_id=1,
            destination_account_id=2,
            amount= Decimal("-1.00"),
            description="Loyer",
        )

def test_transfers_3dec():
    with pytest.raises(ValidationError): 
        TransferCreate(
            source_account_id=1,
            destination_account_id=2,
            amount= Decimal("7.001"),
            description="Loyer",
        )

def test_transfers_nodescription():
    with pytest.raises(ValidationError): 
        TransferCreate(
            source_account_id=1,
            destination_account_id=2,
            amount= Decimal("6.00"),
            description=" ",
        )



