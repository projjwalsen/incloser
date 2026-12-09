# Google Play test login (static phone + OTP)

Use these accounts for **Play Console → App access**, internal QA, and Google review. No real SMS is sent when test OTP is enabled on Supabase.

## Credentials

| Role | Phone (enter in app) | OTP |
|------|----------------------|-----|
| **Male user** (caller) | `9999900001` (country **+91**) → `+919999900001` | `112233` |
| **Model** (host) | `9999900002` (country **+91**) → `+919999900002` | `445566` |

In the app: select **India (+91)**, enter the **10-digit** number, tap **Get OTP**, then enter the **6-digit OTP** above. You can also enter the OTP directly after typing the phone (Send OTP still recommended once).

After login:

- **Male** → opens **Male home** (wallet preloaded with ₹500 test balance if SQL seed was run).
- **Model** → opens **Female home** (profile marked approved if SQL seed was run).

## One-time Supabase setup

### 1. Seed test users (recommended)

In **Supabase → SQL Editor**, run:

`supabase/google_play_test_accounts.sql`

### 2. Enable static OTP on Edge Functions

In **Supabase → Project Settings → Edge Functions → Secrets** (or CLI), set:

```text
GOOGLE_TEST_OTP_ENABLED=true
```

Optional custom pairs (defaults shown):

```text
GOOGLE_TEST_OTP_MAP=+919999900001=112233,+919999900002=445566
```

Redeploy functions after changing secrets:

```bash
supabase functions deploy send-otp
supabase functions deploy verify-otp
```

### 3. Play Console “App access” text (copy/paste)

```text
Phone login — Male test account:
Country code +91, phone 9999900001, OTP 112233

Phone login — Model (host) test account:
Country code +91, phone 9999900002, OTP 445566

No other credentials required. OTP is fixed for these numbers only; SMS is not used.
```

## Disable before public launch (optional)

Set `GOOGLE_TEST_OTP_ENABLED=false` or remove the secret so these numbers require normal SMS OTP again.
