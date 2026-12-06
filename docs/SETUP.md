# ShelfCheck setup (Windows + Android, beginner friendly)

There are three parts. **Part A is free** and lets you try every screen on your phone with sample data. Part B connects the real AI and costs money (see "What it costs"). Part C is optional.

Everything below assumes the project lives at `C:\Users\richa\source\book-shelfcheck`.

---

## Part A: Run the app on your phone in Demo mode (free, about 15 minutes)

### 1. Get the code onto your computer
1. Open **PowerShell** (Start menu, type `PowerShell`, press Enter).
2. Run these one at a time:
   ```powershell
   cd C:\Users\richa\source
   git clone https://github.com/mrchunderfulgit/book-shelfcheck.git
   cd book-shelfcheck
   git checkout claude/project-thread-750975
   npm install
   ```
   `npm install` takes a minute or two. Warnings are normal; red `ERR!` lines are not.

### 2. Put Expo Go on your phone
- **Android:** open the Play Store, search **Expo Go**, install it.
- **iPhone (your wife's):** open the App Store, search **Expo Go**, install it. Free. You do not need the $99 Apple account just to test this way.

### 3. Start the app
1. Make sure your phone and computer are on the **same Wi-Fi**.
2. In PowerShell (still in `C:\Users\richa\source\book-shelfcheck`), run:
   ```powershell
   npx expo start
   ```
3. A QR code appears in the window.
   - **Android:** open Expo Go and tap **Scan QR code**.
   - **iPhone:** open the normal Camera app and point it at the QR code.
4. The app opens with a yellow **Demo mode** banner. Try **Choose photos** with a picture of the booklist: it shows the list typed in by hand, and only Legend, Legendary, and Midnight Sun have sample reports.

If the phone can't connect, stop the server (`Ctrl + C`) and run `npx expo start --tunnel` instead.

---

## Part B: Connect the real AI (costs money, about 30 minutes)

You need two accounts. Keep the keys you copy somewhere safe (a password manager), and **never paste them into GitHub** (this repo is public).

### 1. Anthropic API key (the AI)
1. Go to <https://console.anthropic.com> and sign up. This is separate from your claude.ai account.
2. Go to **Billing** and add credits. $20 covers grading the whole family list with room to spare (see costs below).
3. Optional but smart: in **Limits**, set a monthly spend limit (for example $30).
4. Go to **API Keys**, click **Create Key**, name it `shelfcheck`, and copy it (starts with `sk-ant-`). You only see it once.

### 2. Supabase project (the free backend that holds the key and saves reports)
1. Go to <https://supabase.com>, sign up (free plan), and click **New project**. Name it `shelfcheck`, pick a region near you, and let it generate a database password (save it).
2. When it finishes, open **SQL Editor** (left sidebar), click **New query**, paste everything from
   `C:\Users\richa\source\book-shelfcheck\supabase\migrations\20261206000000_init.sql`, and click **Run**. You should see "Success. No rows returned."
3. Open **Edge Functions → Secrets** (or **Project Settings → Edge Functions**) and add two secrets:
   - `ANTHROPIC_API_KEY` = the `sk-ant-...` key from step 1
   - `SHELFCHECK_APP_KEY` = a long random code you make up (for example 30 random letters and numbers). This stops strangers from using your AI credits.
4. Open **Project Settings → General** and copy the **Project ID** (looks like `abcdefghijklmnopqrst`).

### 3. Deploy the server code
In PowerShell, in `C:\Users\richa\source\book-shelfcheck`:
```powershell
npx supabase login
npm run deploy-server -- --remote=YOUR_PROJECT_ID
```
`login` opens your browser to approve. The deploy should list `read-list`, `grade-book`, and `report-problem`.

### 4. Point the app at your server
1. In File Explorer, open `C:\Users\richa\source\book-shelfcheck`, copy `.env.example`, and rename the copy to `.env`.
   (If you can't see the file extension, in File Explorer click **View → Show → File name extensions**.)
2. Open `.env` in Notepad and fill in:
   - `EXPO_PUBLIC_SUPABASE_URL` = **Project Settings → API** → Project URL (`https://YOUR_PROJECT_ID.supabase.co`)
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = **Project Settings → API Keys** → Publishable key
   - `EXPO_PUBLIC_SHELFCHECK_APP_KEY` = the same random code you used for `SHELFCHECK_APP_KEY`
3. Restart the app: in PowerShell press `Ctrl + C`, then run `npx expo start --clear`. The Demo banner should be gone.

### 5. First real test (cheap)
1. Tap **Type titles**, enter `Legend by Marie Lu`, and grade it. It takes about a minute.
2. Compare the report to what your daughters say about the book.
3. Then scan the two booklist photos with **Choose photos** (pick both at once).

To check how well the photo reader does on the booklist without grading anything (about 10 cents):
```powershell
npm run check-booklist -- "C:\path\to\photo1.jpg" "C:\path\to\photo2.jpg"
```

---

## What it costs (estimates, check your Anthropic Billing page)

| Action | Rough cost |
| --- | --- |
| Reading one photo or typed list | 3 to 10 cents |
| Grading one new book (web research + report) | 15 to 40 cents |
| A book someone in the family already graded | free (saved copy) |
| Whole family booklist, about 67 books, graded once | about $10 to $25 |
| Supabase | free plan |

Cheaper option: set a Supabase secret `SHELFCHECK_MODEL` = `claude-sonnet-5-5` to roughly halve grading cost. Quality may drop; compare a few books first.

---

## Part C (optional): Install it like a normal app, no computer needed

Expo Go needs your computer running `npx expo start`. To get a standalone Android app:
```powershell
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```
This needs a free Expo account. When the build finishes, it gives you a link: open it on your Android phone to install the app. Heads up: the cloud build can't see your private `.env` file, so the three `EXPO_PUBLIC_` values must first be added as EAS environment variables (ask Claude to walk you through it when you get here), or the installed app will run in Demo mode. iPhone standalone installs need the $99/year Apple Developer account.

---

## Troubleshooting
- **"Wrong app key"**: `.env` `EXPO_PUBLIC_SHELFCHECK_APP_KEY` doesn't match the Supabase `SHELFCHECK_APP_KEY` secret. Fix it, then `npx expo start --clear`.
- **"ANTHROPIC_API_KEY secret is not set"**: add the secret in Supabase (Part B, step 2.3).
- **A book says "Couldn't grade"**: open it and tap **Try again**. If it keeps failing, check Anthropic Billing has credits.
- **Grading stops when the phone sleeps**: the app grades while it's open. Reopen it and it picks up where it left off.
