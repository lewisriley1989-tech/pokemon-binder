# Setting up your Binder Planner

This takes about **15 minutes** and is all free. You only do it once.

You'll set up two things:

- **Firebase**: Google's free service that saves your binders and lets you sign in with Google.
- **GitHub Pages**: free hosting that puts the app on the internet at a link like `https://yourname.github.io/pokemon-binder/`.

> 💡 Want to try the app first? Open the link with `#demo` on the end. Demo mode works straight away, but it saves nothing.

---

## Part 1: Firebase (saving and sign-in)

### Step 1: Create a project

1. Go to **console.firebase.google.com** and sign in with your Google account.
2. Click **Create a project** (or **Add project**).
3. Name it `binder-planner` and click **Continue**.
4. When it asks about **Google Analytics**, switch it **off** (you don't need it), then click **Create project**.
5. Wait for it to finish, then click **Continue**.

### Step 2: Add a web app

1. On the project's home page, click the **web icon** `</>` ("Add app" → Web).
2. Nickname: `Binder Planner`. **Don't** tick "Firebase Hosting".
3. Click **Register app**.
4. You'll see some code with `const firebaseConfig = { ... }`. **Keep this page open** for step 3.

### Step 3: Copy your settings into the app

Open the file `js/firebase-config.js` and replace the four `PASTE_...` values with yours from step 2:

```js
export const firebaseConfig = {
  apiKey: 'AIza...your key...',
  authDomain: 'binder-planner-xxxx.firebaseapp.com',
  projectId: 'binder-planner-xxxx',
  appId: '1:1234567890:web:abc123...',
};
```

> 🔒 These values are **not passwords**. They're safe to put on the internet. Your binders are protected by the rules in step 6.
>
> 👉 Or just paste the whole `firebaseConfig` block to Claude, and Claude will put it in for you.

### Step 4: Turn on "Sign in with Google"

1. In the left menu, go to **Build → Authentication**, then click **Get started**.
2. Under **Sign-in method**, click **Google**.
3. Switch on **Enable**, choose your email as the **support email**, and click **Save**.

### Step 5: Create the database

1. In the left menu, go to **Build → Firestore Database**, then click **Create database**.
2. Location: choose **europe-west2 (London)**. ⚠️ You can't change this later.
3. Choose **Start in production mode** and click **Create**.

### Step 6: Lock it so only you can see your binders

1. In Firestore, open the **Rules** tab.
2. Delete everything there and paste in the contents of the file `firestore.rules`:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{doc=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

3. Click **Publish**.

---

## Part 2: Put it online (GitHub Pages)

Claude sets up the GitHub side for you. You'll just be asked to create the repository (the online folder for the app's files) with one click.

Once it's live, there's **one more Firebase step**:

### Step 7: Allow your app's web address to sign in

1. In Firebase, go to **Authentication → Settings → Authorised domains**.
2. Click **Add domain** and enter `yourname.github.io` (your GitHub username, then `.github.io`).
3. Click **Add**.

Without this step, "Sign in with Google" will show an error.

---

## Part 3: Put it on your phone's home screen 📱

**iPhone (Safari):** open your app link, tap the **Share** button, then tap **Add to Home Screen**.

**Android (Chrome):** open your app link, tap the **⋮** menu, then tap **Add to Home screen** (or **Install app**).

It'll now open like a normal app, with its own icon.

---

## Good to know

- **Prices** come from Cardmarket and are converted from euros to pounds. They're a **guide**, not exact, and update about once a day.
- **Check eBay / Check Vinted** open a search for that exact card and version, so you can see what's really for sale.
- **Poor signal at a card fair?** Your binders still open and you can still tick things off. Changes save once you're back online. Searching for new cards needs signal.
- **Free limits:** Firebase's free plan allows far more than one collector will ever use.
