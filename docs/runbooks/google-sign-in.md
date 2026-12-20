# Google sign-in runbook

1. In Google Cloud Console, create or select a project.
2. In Google Auth Platform, set Branding to **Subsidm** and choose a support email. Set Audience to **External** and request only the non-sensitive `openid`, `email` and `profile` scopes.
3. While the publishing status is **Testing**, add your account under test users. Only listed users can sign in, up to 100. Publish the app to **Production** to open sign-in to anyone.
4. Under **Clients**, create a **Web application** client. Set authorized JavaScript origins to `https://subsidm.vercel.app` and `http://localhost:3000`. Set authorized redirect URIs to `https://subsidm.vercel.app/api/auth/callback/google` and `http://localhost:3000/api/auth/callback/google`.
5. In Vercel, open **Settings → Environment Variables → Production** and add `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`. Add the same values to `.env.local` for local development.
6. Set the Production variables before the Google sign-in change is deployed to Production. Until then, sign-in in Production fails. In the same change, replace `AUTH_SECRET` in Vercel Production with a new random value. That signs out existing GitHub sessions, so nothing new is saved under a GitHub user ID.
7. Previews run signed out on `mock:dm`; Google does not accept wildcard redirect URIs for Preview deployments.
8. After Google sign-in works in Production, delete `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` from Vercel and delete the GitHub OAuth app.
9. Accounts use the Google user ID. Saved data from a GitHub sign-in does not appear under the Google account.
