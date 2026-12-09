# Upload delete-account page to incloser.in (Hostinger)

The live marketing site is **not** in the main app repo. These files match **https://incloser.in** (same header/footer as `privacy.html`).

## 1. Upload the new page

1. Log in to **Hostinger → hPanel → Files → File Manager** (or FTP).
2. Open **`public_html`** (site root — same folder as `index.html`, `privacy.html`).
3. Upload:
   - `delete-account.html` → `public_html/delete-account.html`
   - If you use clean URLs, append the rules in `.htaccess` to your existing `public_html/.htaccess`.

## 2. Test

- https://incloser.in/delete-account.html  
- After `.htaccess` (if added): https://incloser.in/delete-account  

Both should return **200** without login. The pink **Request Account Deletion** button should open email to `support@incloser.in`.

## 3. Footer link on other pages (recommended)

On **every** page that has the Legal footer column, add this line next to Privacy / Terms (copy from `delete-account.html` footer):

```html
<li><a href="delete-account.html">Delete Account</a></li>
```

At minimum update: `index.html`, `privacy.html`, `terms.html`, `contact.html`.

## 4. Google Play Console

**Delete account URL:**

```text
https://incloser.in/delete-account.html
```

Or, if you enabled the rewrite:

```text
https://incloser.in/delete-account
```

Support email on this page: **support@incloser.in** (matches `contact.html`).
