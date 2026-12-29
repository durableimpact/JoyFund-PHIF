# Backend verification

Base 6d6ee21026aa6dc412c60eca10aeaa408170f287. Python 3.12, Django 6.0.2, PostgreSQL 17.12 with PostGIS 3.5, Redis 8 on isolated loopback ports. Local settings used in-memory email and Celery broker, disabled Sentry and synthetic provider mocks. No live worker, provider account, browser, real mail or production data verification.

## Run log

* Base python manage.py test payments campaigns ran 32 in 5.197s with six recurring fixture errors comparing a decimal with a string. The fixture now uses a numeric goal and active campaign.
* First implementation run had 40 passes and one obsolete gross fallback assertion. It now requires rejection when actual settlement is missing. Legacy checkout fixtures supply mobile money, idempotency keys, approved hosts and provider references. Summary assertions now require redaction.
* python manage.py test payments campaigns --keepdb --noinput ran 44 in 9.393s, OK. Django system check identified zero issues.
* After adding recent failed-attempt polling, validating the policy before initiation, aligning statistics and exercising campaign concurrency, python manage.py test payments.test_integrity campaigns.tests.test_recurring_donations.RecurringDonationAPITests.test_late_orange_success_and_cancelled_prompt --keepdb --noinput ran 11 in 3.149s, OK.
* Fresh database migrations succeeded. A separate upgrade from base retained the synthetic BANK payment for 123 XAF. campaigns 0017 and payments 0012 applied OK. makemigrations payments campaigns --check --dry-run found no drift in either app. Existing voucherfunding.campaign default warning and missing local static directory remain. Broader Ruff scan found unrelated undefined Decimal in campaigns/views/campaign.py. No unrelated fix included.

## Audit matrix

Results indicate local backend coverage. Live merchant behavior remains unverified.

|Case|Evidence or remaining dependency|
|---|---|
|T01|MTN verified amounts and one split on replay|
|T02|Late Orange success records operator, campaign and prompt|
|T03|Mocked signed Stripe event and expanded lookup without phone. Account approval pending|
|T04|Disabled capability and direct initiation refused|
|T05|BANK rejected. UI belongs to frontend workstream|
|T06|Manual donor deposit unsupported. No donor bank posting route|
|T07|Zero, negative and 24 rejected before provider|
|T08|Fraction, noninteger and over configured maximum rejected. Live limits pending|
|T09|Closed, inactive and private blocked. Owner gate tested separately|
|T10|Concurrent HTTP replay yields one attempt and one provider invocation|
|T11|Timeout stays UNKNOWN and replay does not reissue|
|T12|Wrong origin yields no link, retains reference|
|T13|Signed receipt recovered via HTTP. Tab closure requires UI test|
|T14|Client return URL ignored or rejected, no credit on redirect|
|T15|Signed card event triggers retrieval before receipt. CamPay signature contract blocked|
|T16|Beat queues stored reference without webhook. Worker tested directly|
|T17|Pending to verified settlement|
|T18|Repeated and parallel verification creates one split per gift|
|T19|Failure after success ignored|
|T20|Currency, amount and identity mismatch rejected|
|T21|Missing received amount enters REVIEW|
|T22|Missing policy prevents posting, verified retry after restoration|
|T23|Parallel gifts produce 1666 XAF in campaign and escrow|
|T24|Guest claim blocked until verified, confirmed claim links account|
|T25|Cancellation during prompt preserves its settlement and stops new prompt|
|T26|Failed initial prompt later succeeds into pending account|
|T27|Anonymous, donor and unapproved staff blocked|
|T28|Hospital role denied financial routes entirely pending read policy|
|T29|Verified failed payout replay produces one reversal|
|T30|Simulated reference-write loss preserves reservation and blocks same-key retry. Manual matching required|
|T31|Linked manual debit, immutable correction, duplicate and deletion checks|
|T32|Public nested detail and community feeds expose only net and timestamp|
|T33|Refund and chargeback policy blocked. Manual recording correction is separate|
|T34|Missing credentials disable initiation|

## Migration SQL

Choice changes have no SQL effect. The new table needs no historical rewrite. Retain it on rollback. PostgreSQL sqlmigrate payments 0012 output follows.

```sql
BEGIN;
--
-- Alter field type on transaction
--
-- (no-op)
--
-- Create model CollectionAttempt
--
CREATE TABLE "payments_collectionattempt" ("key" uuid NOT NULL PRIMARY KEY, "fingerprint" varchar(64) NOT NULL, "provider" varchar(10) NOT NULL, "link" text NOT NULL, "state" varchar(16) NOT NULL, "created_at" timestamp with time zone NOT NULL, "donation_id" uuid NOT NULL UNIQUE);
ALTER TABLE "payments_collectionattempt" ADD CONSTRAINT "payments_collectiona_donation_id_1235278c_fk_campaigns" FOREIGN KEY ("donation_id") REFERENCES "campaigns_donation" ("id") DEFERRABLE INITIALLY DEFERRED;
COMMIT;
```
