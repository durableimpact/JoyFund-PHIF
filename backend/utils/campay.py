import logging
import re
from typing import Dict, Optional, Union
from urllib.parse import quote

import requests
from campay.sdk import Client as CamPayClient


logger = logging.getLogger(__name__)


class CamPayPaymentError(Exception):
    """Raised when CamPay cannot create a usable payment link."""


class CamPayManager:
    """
    A class to manage CamPay payment operations efficiently.
    """
    
    def __init__(self, app_username: str, app_password: str, environment: str = "DEV"):
        """
        Initialize the CamPay manager.
        
        Args:
            app_username (str): CamPay application username
            app_password (str): CamPay application password
            environment (str): Either 'DEV' for testing or 'PROD' for production
        """
        if environment not in ["DEV", "PROD"]:
            raise ValueError("Environment must be either 'DEV' or 'PROD'")

        self.environment = environment
        self.host = (
            "https://demo.campay.net"
            if environment == "DEV"
            else "https://www.campay.net"
        )
        self.mock_mode = (environment == "DEV" and not app_username and not app_password)
        if self.mock_mode:
            self.client = None
        else:
            self.client = CamPayClient({
                "app_username": app_username,
                "app_password": app_password,
                "environment": environment
            })

    def validate_phone_number(self, phone: str) -> bool:
        """
        Validate Cameroon phone number format.
        
        Args:
            phone (str): Phone number to validate
            
        Returns:
            bool: True if valid, False otherwise
        """
        # Cameroon phone number pattern (237) followed by 9 digits
        pattern = r'^237\d{9}$'
        return bool(re.match(pattern, phone))

    @staticmethod
    def normalize_phone_number(phone: Optional[str]) -> str:
        """Normalize Cameroon phone numbers to the 237XXXXXXXXX format."""
        normalized_phone = re.sub(r"[^0-9]", "", phone or "")
        if normalized_phone.startswith("00"):
            normalized_phone = normalized_phone[2:]
        if normalized_phone.startswith("0") and len(normalized_phone) == 10:
            normalized_phone = normalized_phone[1:]
        if len(normalized_phone) == 9:
            normalized_phone = f"237{normalized_phone}"
        return normalized_phone

    def collect_payment(self, 
                       amount: Union[int, float, str],
                       phone: str,
                       description: str,
                       external_reference: str = "",
                       currency: str = "XAF",
                       wait_for_completion: bool = True) -> Dict:
        """
        Collect payment from a customer.
        
        Args:
            amount: Amount to collect
            phone: Customer's phone number (must include country code)
            description: Payment description
            external_reference: External reference for tracking
            currency: Currency code (default: XAF)
            wait_for_completion: Whether to wait for transaction completion
            
        Returns:
            Dict: Transaction response
        """
        if not self.validate_phone_number(phone):
            raise ValueError("Invalid phone number format. Must start with 237 followed by 9 digits")
            
        try:
            amount = str(float(amount))  # Validate and convert amount to string
        except ValueError:
            raise ValueError("Invalid amount provided")

        payment_data = {
            "amount": amount,
            "currency": currency,
            "from": phone,
            "description": description,
            "external_reference": external_reference
        }

        if self.mock_mode:
            return {
                "status": "SUCCESS",
                "message": "Mock payment collected successfully.",
                "reference": external_reference or "MOCK-REF"
            }

        if wait_for_completion:
            return self.client.collect(payment_data)
        return self.client.initCollect(payment_data)

    def create_payment_link(self,
                          amount: Union[int, float, str],
                          description: str,
                          external_reference: str,
                          redirect_url: str,
                          phone: Optional[str] = None,
                          first_name: str = "",
                          last_name: str = "",
                          email: str = "",
                          failure_redirect_url: str = "",
                          payment_options: str = "MOMO,CARD",
                          currency: str = "XAF") -> Dict:
        """
        Create a payment link for customer checkout.
        """
        phone_was_provided = bool(phone)
        phone = self.normalize_phone_number(phone)
        if phone_was_provided and not self.validate_phone_number(phone):
            raise ValueError("Invalid phone number format. Must start with 237 followed by 9 digits")

        try:
            amount = str(float(amount))
        except ValueError:
            raise ValueError("Invalid amount provided")

        def _clean_str(value):
            if value is None:
                return ""
            if isinstance(value, str):
                v = value.strip()
                if v.lower() in ("none", "null", "undefined"):
                    return ""
                return v
            try:
                v = str(value).strip()
                if v.lower() in ("none", "null", "undefined"):
                    return ""
                return v
            except Exception:
                return ""

        first_name_clean = _clean_str(first_name)
        last_name_clean = _clean_str(last_name)
        email_clean = _clean_str(email)

        # Validate email format if provided; if invalid, treat as empty to avoid CamPay rejecting
        if email_clean:
            email_pattern = r'^[^@\s]+@[^@\s]+\.[^@\s]+$'
            if not re.match(email_pattern, email_clean):
                email_clean = ""

        def _clean_str(value):
            if value is None:
                return ""
            if isinstance(value, str):
                v = value.strip()
                if v.lower() in ("none", "null", "undefined"):
                    return ""
                return v
            try:
                v = str(value).strip()
                if v.lower() in ("none", "null", "undefined"):
                    return ""
                return v
            except Exception:
                return ""

        first_name_clean = _clean_str(first_name)
        last_name_clean = _clean_str(last_name)
        email_clean = _clean_str(email)

        if email_clean:
            email_pattern = r'^[^@\s]+@[^@\s]+\.[^@\s]+$'
            if not re.match(email_pattern, email_clean):
                email_clean = ""

        if self.mock_mode:
            mock_url = redirect_url
            separator = '&' if '?' in mock_url else '?'
            return {
                "link": f"{mock_url}{separator}mock_payment=1&environment=DEV&reference={external_reference}"
            }

        try:
            token_response = self.client.get_token()
        except Exception as error:
            logger.exception("CamPay authentication failed while creating a payment link")
            raise CamPayPaymentError("CamPay authentication failed") from error

        token = token_response.get("token") if isinstance(token_response, dict) else None
        if not token:
            logger.error("CamPay authentication failed while creating a payment link")
            raise CamPayPaymentError("CamPay authentication failed")

        payload = {
            "amount": amount,
            "currency": currency,
            "description": description,
            "external_reference": external_reference,
            "from": phone or "",
            "first_name": first_name_clean,
            "last_name": last_name_clean,
            "email": email_clean,
            "redirect_url": redirect_url,
            "failure_redirect_url": failure_redirect_url,
            "payment_options": payment_options,
        }
        response = requests.post(
            f"{self.client.host}/api/get_payment_link/",
            json=payload,
            headers={
                "Authorization": f"Token {token}",
                "Content-Type": "application/json",
            },
            timeout=30,
        )

        sensitive_headers = {
            "authorization",
            "cookie",
            "proxy-authorization",
            "set-cookie",
        }
        response_headers = {
            name: (
                "[REDACTED]"
                if name.lower() in sensitive_headers
                or "token" in name.lower()
                or "api-key" in name.lower()
                else value
            )
            for name, value in response.headers.items()
        }
        logger.info(
            "CamPay payment-link response: status=%s headers=%s body=%s",
            response.status_code,
            response_headers,
            response.text,
        )

        if not 200 <= response.status_code < 300:
            logger.error(
                "CamPay payment-link request failed with HTTP status %s",
                response.status_code,
            )
            raise CamPayPaymentError("CamPay rejected the payment-link request")

        try:
            response_data = response.json()
        except ValueError as error:
            logger.error("CamPay payment-link response was not valid JSON")
            raise CamPayPaymentError("CamPay returned an invalid response") from error

        if not isinstance(response_data, dict):
            logger.error("CamPay payment-link response was not a JSON object")
            raise CamPayPaymentError("CamPay returned an invalid response")

        nested_data = response_data.get("data")
        if not isinstance(nested_data, dict):
            nested_data = {}

        provider_status = response_data.get("status", nested_data.get("status"))
        if provider_status is not None and str(provider_status).upper() not in {
            "SUCCESS",
            "SUCCESSFUL",
        }:
            logger.error("CamPay payment-link request returned status %r", provider_status)
            raise CamPayPaymentError("CamPay could not create the payment link")

        payment_link = response_data.get("link") or nested_data.get("link")
        if not isinstance(payment_link, str) or not payment_link.strip():
            logger.error("CamPay payment-link response did not contain a usable link")
            raise CamPayPaymentError("CamPay did not return a payment link")

        return {
            "status": "SUCCESSFUL",
            "link": payment_link.strip(),
            "reference": response_data.get("reference") or nested_data.get("reference"),
        }

    def check_transaction_status(self, reference: str) -> Dict:
        """
        Check the status of a transaction.
        
        Args:
            reference (str): Transaction reference
            
        Returns:
            Dict: Transaction status response
        """
        if self.mock_mode:
            raise CamPayPaymentError(
                "CamPay transaction verification is unavailable in mock mode."
            )

        token_response = requests.post(
            f"{self.host}/api/token/",
            json={
                "username": self.client.app_username,
                "password": self.client.app_password,
            },
            timeout=10,
            verify=True,
            allow_redirects=False,
        )
        token_response.raise_for_status()
        if token_response.status_code != requests.codes.ok:
            raise CamPayPaymentError("CamPay authentication was unsuccessful.")

        try:
            token = token_response.json().get("token")
        except (AttributeError, ValueError) as exc:
            raise CamPayPaymentError(
                "CamPay returned an invalid authentication response."
            ) from exc
        if not isinstance(token, str) or not token:
            raise CamPayPaymentError("CamPay authentication did not return a token.")

        status_response = requests.get(
            f"{self.host}/api/transaction/{quote(reference, safe='')}/",
            headers={
                "Authorization": f"Token {token}",
                "Content-Type": "application/json",
            },
            timeout=10,
            verify=True,
            allow_redirects=False,
        )
        status_response.raise_for_status()
        if status_response.status_code != requests.codes.ok:
            raise CamPayPaymentError(
                "CamPay transaction verification was unsuccessful."
            )

        try:
            transaction_data = status_response.json()
        except ValueError as exc:
            raise CamPayPaymentError(
                "CamPay returned an invalid transaction response."
            ) from exc
        if not isinstance(transaction_data, dict):
            raise CamPayPaymentError(
                "CamPay returned an invalid transaction response."
            )
        return transaction_data

    def disburse_payment(self,
                        amount: Union[int, float, str],
                        phone: str,
                        description: str,
                        external_reference: str = "",
                        currency: str = "XAF") -> Dict:
        """
        Disburse payment to a recipient.
        
        Args:
            amount: Amount to disburse
            phone: Recipient's phone number
            description: Payment description
            external_reference: External reference for tracking
            currency: Currency code
            
        Returns:
            Dict: Disbursement response
        """
        if not self.validate_phone_number(phone):
            raise ValueError("Invalid phone number format. Must start with 237 followed by 9 digits")

        try:
            amount = str(float(amount))
        except ValueError:
            raise ValueError("Invalid amount provided")

        if self.mock_mode:
            return {
                "status": "SUCCESS",
                "message": "Mock disbursement completed successfully.",
                "reference": external_reference or "MOCK-DISBURSE-REF"
            }

        return self.client.disburse({
            "amount": amount,
            "currency": currency,
            "to": phone,
            "description": description,
            "external_reference": external_reference
        })

    def transfer_airtime(self,
                        amount: Union[int, float, str],
                        phone: str,
                        external_reference: str = "") -> Dict:
        """
        Transfer airtime to a phone number.
        
        Args:
            amount: Amount of airtime to transfer
            phone: Recipient's phone number
            external_reference: External reference for tracking
            
        Returns:
            Dict: Airtime transfer response
        """
        if not self.validate_phone_number(phone):
            raise ValueError("Invalid phone number format. Must start with 237 followed by 9 digits")

        try:
            amount = str(float(amount))
        except ValueError:
            raise ValueError("Invalid amount provided")

        return self.client.transfer_airtime({
            "amount": amount,
            "to": phone,
            "external_reference": external_reference
        })

    def get_balance(self) -> Dict:
        """
        Get the current balance of the application.
        
        Returns:
            Dict: Balance information
        """
        return self.client.get_balance()