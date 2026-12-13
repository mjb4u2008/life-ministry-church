# Online giving

## Before activation

Confirm that Car Ship Global is the account holder responsible for the stated worship and care programs. [Stripe’s donation requirements](https://support.stripe.com/questions/requirements-for-accepting-tips-or-donations) prohibit collecting donations on another party’s behalf. If Car Ship Global is only a payment intermediary, leave this setting disabled. Use the responsible organization’s account and update the recipient name throughout the site before enabling checkout.

1. In the Car Ship Global live Dashboard, verify the account identity and the ministry’s active [Payment Link](https://docs.stripe.com/payment-links/create). Choose **Customers choose what to pay** for one-time gifts. Check the program description, currency, amount limits, receipt settings and post-payment page.
2. Set the server environment variable `CAR_SHIP_GLOBAL_STRIPE_PAYMENT_LINK` to the original public URL under `https://donate.stripe.com/` or `https://buy.stripe.com/`. Omit tracking parameters. No API keys are needed. The host and path check cannot verify account ownership, price, or whether the link is still active.
3. After an authorized deployment, compare the link on `/admin/giving` and `/give` with the Dashboard. Check the destination on mobile and desktop without submitting a payment. Stripe handles payment details and confirmation. The site ignores payment status in query parameters.

## Pause or switch providers

To stop collection, deactivate the link in Stripe, including any previously shared copies. Set the variable to `disabled` and redeploy to hide the button. Any defined, invalid value keeps online giving off and blocks Zeffy changes. Removing the variable entirely restores the previous Zeffy settings, including any saved campaign. Review that destination before switching.
