# Google sign-in runbook

Subsidm signs in with one Google OAuth client. Do every step while signed in to Google with the account you'll use to sign in to Subsidm.

## Create the Google app

1. Open [Google Cloud Console](https://console.cloud.google.com/). In the project picker at the top, select **New project**, name it `subsidm`, select **Create**, and make sure the new project is selected.
2. Open [Google Auth Platform → Overview](https://console.cloud.google.com/auth/overview) and select **Get started**.
3. **App Information:** set App name to `Subsidm` and User support email to your Gmail address. Select **Next**.
4. **Audience:** choose **External**, then select **Next**. Don't choose Personal: it can't be changed later, and it only allows your own account to sign in.
5. **Contact Information:** enter your Gmail address. Select **Next**.
6. **Finish:** agree to the Google API Services User Data Policy, select **Continue**, then **Create**.

Leave the publishing status on **Testing**, and don't add test users or scopes. Subsidm asks only for name, email and profile picture. For those, Google lets any Google account sign in without a warning, even while the app is in Testing.

## Create the OAuth client

7. Open [Clients](https://console.cloud.google.com/auth/clients) and select **Create client**.
8. Set Application type to **Web application** and Name to `Subsidm web`. Leave the AI agent checkbox unchecked; it is only for clients that call Google MCP tools.
9. Under **Authorized JavaScript origins**, add `https://subsidm.vercel.app` and `http://localhost:3000`.
10. Under **Authorized redirect URIs**, add `https://subsidm.vercel.app/api/auth/callback/google` and `http://localhost:3000/api/auth/callback/google`.
11. Select **Create**. Copy the Client ID and Client secret right away; Google shows the secret only once.

## Configure Vercel

Finish these steps before merging the Google sign-in PR. Until then, nobody can sign in to Production.

12. In Vercel, open the subsidm project, then **Settings → Environment Variables**. Add these with only **Production** selected:
    - `AUTH_GOOGLE_ID`: the Client ID
    - `AUTH_GOOGLE_SECRET`: the Client secret
13. Set `AUTH_SECRET` for Production to a new random value, for example the output of `openssl rand -base64 32`. If `AUTH_SECRET` already exists, edit its value; it takes precedence over `NEXTAUTH_SECRET`. This signs out existing GitHub sessions, so nothing new is saved under a GitHub user ID.
14. Merge the PR. Vercel applies variable changes only to new deployments, and the merge triggers one.

## Check sign-in

15. Open <https://subsidm.vercel.app>, select **Login**, and sign in with your Google account. Save a card, reload the page, and confirm it's still in **Saved cards**. If the card disappears after a while, Production has no Upstash keys; see the environment table in the [README](../../README.md#running-locally).

## Remove GitHub sign-in

16. In Vercel, delete `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`.
17. On GitHub, open **Settings → Developer settings → OAuth Apps**, open the Subsidm app, and select **Delete application**.

## Local development

Copy `.env.example` to `.env.local`, set `AUTH_SECRET` to its own random value (not the Production one), and add `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. The same client works locally because step 10 added the localhost redirect URI.

## Limits

- Preview deployments can't sign in. Google requires exact redirect URIs, and each preview has its own URL. Previews stay signed out and use `mock:dm`.
- Accounts use the Google user ID. Data saved while signed in with GitHub doesn't appear under the Google account.
