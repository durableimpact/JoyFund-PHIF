import hashlib
import hmac
import json
import time
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace as Obj
from unittest.mock import patch
from uuid import uuid4

from django.db import connections
from django.test import TestCase, TransactionTestCase, override_settings
from rest_framework.test import APIClient

from accounts.models import User, Role
from campaigns.models import Donation
from hospitals.models import Hospital
from payments.models import (
    CollectionAttempt,
    Disbursement,
    EscrowAccount,
    FeePolicy,
    FeeSplit,
    Transaction,
)
from payments.tasks.process_payment import (
    check_pending_donations,
    process_disbursement_task,
    process_payment_task,
    verify_card,
)
from payments.test_config import hosted, link

BASE = "/api/payments/"
START = BASE + "v1/initiate/"
MANUAL = BASE + "disbursements/"
WITHDRAW = BASE + "campay/disburse/"


def payload():
    return dict(
        provider="CAMPAY",
        method="MOMO",
        community="individual",
        amount=1000,
        phone_number="670000002",
        idempotency_key=str(uuid4()),
    )


def initiate(data):
    return APIClient().post(START, data, format="json")


def callback(donation):
    return dict(
        reference=donation.payment.payment_reference,
        external_reference=str(donation.pk),
    )


def success(**data):
    return dict(
        **data,
        amount=1000,
        currency="XAF",
        status="SUCCESSFUL",
        app_amount=980,
        operator="MTN",
    )


@hosted()
class CollectionTests(TestCase):
    def test_limits_routes_and_quote(self):
        caps = self.client.get(BASE + "v1/capabilities/").json()
        self.assertEqual([m["eligible"] for m in caps["methods"]], [True, False])
        with patch("payments.checkout.CamPayManager.create_payment_link") as provider:
            for amount in [True, 0, -1, 24, 25.1, "100", 100001]:
                self.assertEqual(
                    initiate(payload() | {"amount": amount}).status_code, 400
                )
            for method in ["BANK", "CARD"]:
                self.assertEqual(
                    initiate(payload() | {"method": method}).status_code, 400
                )
            self.assertEqual(
                initiate(
                    payload() | dict(provider="STRIPE", method="CARD")
                ).status_code,
                503,
            )
            self.assertEqual(
                initiate(
                    payload() | dict(success_url="https://else.example")
                ).status_code,
                400,
            )
            self.assertEqual(
                APIClient().post(BASE + "v1/quote/", payload(), format="json").json(),
                dict(currency="XAF", amount=1000, fee=None, net=None),
            )
            provider.assert_not_called()
        self.assertFalse(Donation.objects.exists())

    @override_settings(CAMPAY_APP_PASSWORD="")
    def test_missing_config(self):
        self.assertEqual(initiate(payload()).status_code, 503)

    @patch(
        "payments.checkout.CamPayManager.create_payment_link", side_effect=TimeoutError
    )
    def test_timeout_and_replay(self, provider):
        data = payload()
        result = initiate(data)
        self.assertEqual(result.data["state"], "UNKNOWN")
        self.assertIsNone(initiate(data).data["payment_link"])
        self.assertEqual(initiate(data | dict(amount=25)).status_code, 409)
        provider.assert_called_once()
        self.assertEqual(Donation.objects.count(), 1)

    @patch(
        "payments.checkout.CamPayManager.create_payment_link",
        return_value=dict(
            reference="ref", link="https://demo.campay.net.bad.example/pay"
        ),
    )
    def test_invalid_link_and_late_recovery(self, provider):
        result = initiate(payload())
        self.assertIsNone(result.data["payment_link"])
        token = {"receipt": result.data["receipt"]}
        endpoint = BASE + "v1/receipt/"
        client = APIClient()
        self.assertEqual(
            client.post(endpoint, {"receipt": "bad"}, format="json").status_code, 404
        )
        with patch("django.core.signing.time.time", return_value=time.time() + 604801):
            self.assertEqual(
                client.post(endpoint, token, format="json").status_code, 410
            )
        gift = Donation.objects.get()
        event = callback(gift)
        self.assertEqual(event["reference"], "ref")
        with patch.object(process_payment_task, "delay") as queue:
            check_pending_donations.run()
            queue.assert_called_once_with(event)
        with patch("utils.campay.CamPayManager.check_transaction_status") as lookup:
            lookup.return_value = event | {"status": "PENDING"}
            process_payment_task.run(event)
            lookup.return_value = success(**event)
            lookup.return_value.pop("app_amount")
            process_payment_task.run(event)
            self.assertEqual(
                client.post(endpoint, token, format="json").data["state"], "REVIEW"
            )
            policy = FeePolicy.objects.get(is_active=True)
            FeePolicy.objects.update(is_active=False)
            lookup.return_value = success(**event)
            process_payment_task.run(event)
            self.assertFalse(Transaction.objects.exists())
            policy.save()
            process_payment_task.run(event)
            process_payment_task.run(event)
            lookup.return_value["status"] = "FAILED"
            process_payment_task.run(event)
        self.assertEqual(FeeSplit.objects.count(), 1)
        self.assertEqual(
            client.post(endpoint, token, format="json").data["state"], "SUCCESSFUL"
        )

    @override_settings(
        STRIPE_SECRET_KEY="sk_test_mock",
        STRIPE_WEBHOOK_SECRET="mock",
        STRIPE_MIN_XAF=50,
        STRIPE_MAX_XAF=10000,
        STRIPE_XAF_APPROVED=True,
    )
    @patch("stripe.checkout.Session.create")
    @patch("stripe.checkout.Session.retrieve")
    def test_signed_card_event_and_authoritative_verification(self, retrieve, create):
        create.return_value = Obj(id="cs_test", url="https://checkout.stripe.com/c/pay")
        data = payload() | dict(provider="STRIPE", method="CARD")
        data.pop("phone_number")
        self.assertEqual(initiate(data).data["state"], "PENDING")
        gift = Donation.objects.get()
        pk = str(gift.pk)
        body = json.dumps(
            dict(
                id="evt_test",
                object="event",
                type="checkout.session.completed",
                data=dict(object=dict(id="cs_test", object="checkout.session")),
            )
        )
        endpoint = BASE + "v1/stripe/webhook/"
        ts = int(time.time())
        digest = hmac.new(b"mock", f"{ts}.{body}".encode(), hashlib.sha256).hexdigest()
        with patch.object(verify_card, "delay") as queue:
            self.assertEqual(
                self.client.post(
                    endpoint, body, content_type="application/json"
                ).status_code,
                400,
            )
            self.assertEqual(
                self.client.post(
                    endpoint,
                    body,
                    content_type="application/json",
                    HTTP_STRIPE_SIGNATURE=f"t={ts},v1={digest}",
                ).status_code,
                202,
            )
            queue.assert_called_once_with(pk, "cs_test")
        balance = Obj(amount=1000, currency="xaf", net=975, fee=25, status="available")
        charge = Obj(
            balance_transaction=balance,
            paid=True,
            captured=True,
            amount_refunded=0,
            disputed=False,
            payment_method_details=Obj(type="card"),
        )
        intent = Obj(
            status="succeeded",
            currency="xaf",
            amount_received=1000,
            latest_charge=charge,
        )
        session = Obj(
            id="cs_test",
            client_reference_id=pk,
            currency="xaf",
            amount_total=1000,
            mode="payment",
            status="complete",
            payment_status="paid",
            payment_intent=intent,
        )
        retrieve.return_value = session
        for field, bad in [
            ("currency", "usd"),
            ("amount_total", 999),
            ("client_reference_id", "other"),
            ("payment_status", "unpaid"),
        ]:
            with patch.object(session, field, bad):
                verify_card.run(pk, "cs_test")
                self.assertFalse(Transaction.objects.exists())
        verify_card.run(pk, "cs_test")
        verify_card.run(pk, "cs_test")
        self.assertEqual(FeeSplit.objects.get().gross_amount, 975)


@hosted()
class PayoutTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            "admin@example.test", role=Role.SYSTEM_ADMIN, phone_number="+237670000111"
        )
        self.client.force_authenticate(self.user)
        self.hospital = Hospital.objects.create(name="Hospital")
        self.data = dict(
            hospital=str(self.hospital.pk),
            amount=100,
            payment_method="BANK_TRANSFER",
            external_reference="bank-1",
        )
        account = EscrowAccount.get_instance()
        account.balance = 150
        account.save()

    def test_deny_unapproved_roles_and_unsigned_callbacks(self):
        self.assertEqual(self.client.post(WITHDRAW, {}, format="json").status_code, 403)
        for role in [Role.DONOR, Role.HOSPITAL_ADMIN, Role.RECEPTIONIST]:
            self.user.role = role
            for path in [MANUAL, MANUAL + "statistics/", MANUAL + "by_hospital/"]:
                self.assertEqual(self.client.get(path).status_code, 403)
            self.assertEqual(
                self.client.post(MANUAL, self.data, format="json").status_code, 403
            )
        self.assertIn(APIClient().get(MANUAL).status_code, [401, 403])
        self.assertEqual(
            self.client.post(BASE + "webhook/", self.data, format="json").status_code,
            503,
        )
        self.assertFalse(Transaction.objects.exists())

    @override_settings(CAMPAY_WITHDRAWALS_ENABLED=True, CAMPAY_WITHDRAW_TYPE="TEST")
    @patch("utils.campay.CamPayManager.disburse_payment")
    def test_provider_accepted_but_write_lost(self, provider):
        from django.db import DatabaseError
        from django.db.models.query import QuerySet

        key = str(uuid4())
        data = dict(
            amount=100,
            phone="237670000111",
            description="test",
            hospital=str(self.hospital.pk),
            idempotency_key=key,
        )
        original = QuerySet.update

        def fail_reference(query, **fields):
            if "gateway_transaction_id" in fields:
                raise DatabaseError("simulated loss")
            return original(query, **fields)

        provider.return_value = {"reference": "accepted"}
        with patch.object(QuerySet, "update", fail_reference):
            result = self.client.post(WITHDRAW, data, format="json")
        self.assertEqual(result.status_code, 202)
        self.assertEqual(
            Disbursement.objects.get(external_reference=key).status, "PENDING"
        )
        self.assertEqual(
            self.client.post(WITHDRAW, data, format="json").status_code, 409
        )
        self.assertEqual(EscrowAccount.get_instance().balance, 50)
        provider.assert_called_once()

    def test_manual_correction(self):
        result = self.client.post(MANUAL, self.data, format="json")
        self.assertEqual(result.status_code, 201, result.data)
        item = Disbursement.objects.get()
        self.assertEqual(item.transaction_id, result.data["transaction_id"])
        self.assertEqual(EscrowAccount.get_instance().balance, 50)
        self.assertEqual(
            self.client.post(MANUAL, self.data, format="json").status_code, 400
        )
        path = MANUAL + str(item.pk) + "/"
        self.assertEqual(self.client.delete(path).status_code, 405)
        for expected in [200, 409]:
            self.assertEqual(
                self.client.post(
                    path + "correct/", {"reason": "duplicate"}, format="json"
                ).status_code,
                expected,
            )
        self.assertEqual(EscrowAccount.get_instance().balance, 150)
        self.assertEqual(Transaction.objects.count(), 2)
        self.assertEqual(
            self.client.get(MANUAL + "statistics/").data["total_disbursed"], 0
        )

    @override_settings(CAMPAY_WITHDRAWALS_ENABLED=True, CAMPAY_WITHDRAW_TYPE="TEST")
    @patch("utils.campay.CamPayManager.disburse_payment")
    def test_reservation_failure_replay(self, provider):
        key = str(uuid4())
        data = dict(
            amount=100,
            phone="237670000111",
            description="test",
            hospital=str(self.hospital.pk),
            idempotency_key=key,
        )
        event = dict(reference="provider", external_reference=key)
        provider.return_value = event
        self.assertEqual(
            self.client.post(WITHDRAW, data, format="json").status_code, 202
        )
        self.assertEqual(EscrowAccount.get_instance().balance, 50)
        self.assertNotEqual(
            self.client.post(WITHDRAW, data, format="json").status_code, 202
        )
        provider.assert_called_once()
        with patch("utils.campay.CamPayManager.check_transaction_status") as lookup:
            lookup.return_value = event | dict(
                status="PENDING",
                currency="XAF",
                amount=100,
                type="TEST",
                to=data["phone"],
            )
            process_disbursement_task.run(event | {"status": "FAILED"})
            self.assertEqual(EscrowAccount.get_instance().balance, 50)
            lookup.return_value["status"] = "FAILED"
            process_disbursement_task.run(event)
            process_disbursement_task.run(event)
        self.assertEqual(EscrowAccount.get_instance().balance, 150)
        self.assertEqual(Transaction.objects.filter(type="REVERSAL").count(), 1)


@hosted()
class ConcurrentTests(TransactionTestCase):
    @patch("notifications.webpush.send_push_notification_to_all_users")
    @patch("campaigns.tasks.schedule_campaign_reminders.apply_async")
    @patch("payments.signals.notify_donation_made.delay")
    def test_duplicate_submit_and_parallel_posting(self, *_):
        from datetime import timedelta
        from django.utils import timezone
        from campaigns.models import Campaign
        from accounts.models import Donor

        user = User.objects.create_user(
            "donor@example.test", phone_number="+237670000115"
        )
        donor, _ = Donor.objects.get_or_create(user=user)
        campaign = Campaign.objects.create(
            donor=donor,
            title="Concurrency",
            status="ACTIVE",
            is_public=True,
            goal_amount=100000,
            end_date=timezone.now() + timedelta(days=5),
        )
        data = payload()
        data.pop("community")
        data["campaign_id"] = str(campaign.pk)

        def submit(_):
            try:
                return initiate(data).status_code
            finally:
                connections.close_all()

        with (
            ThreadPoolExecutor(2) as pool,
            patch(
                "utils.campay.CamPayManager.create_payment_link", side_effect=link
            ) as provider,
        ):
            self.assertEqual(list(pool.map(submit, range(2))), [201, 201])
            provider.assert_called_once()
            self.assertEqual(CollectionAttempt.objects.count(), 1)
            initiate(data | dict(idempotency_key=str(uuid4())))
            events = [callback(gift) for gift in Donation.objects.all()]

            def verify(event):
                try:
                    return process_payment_task.run(event)
                finally:
                    connections.close_all()

            with patch(
                "utils.campay.CamPayManager.check_transaction_status",
                side_effect=lambda ref: success(
                    **next(e for e in events if e["reference"] == ref)
                ),
            ):
                results = list(pool.map(verify, events * 2))
        self.assertEqual(FeeSplit.objects.count(), 2, results)
        self.assertEqual(EscrowAccount.get_instance().balance, 1666)
        campaign.refresh_from_db()
        self.assertEqual(campaign.current_amount, 1666)
