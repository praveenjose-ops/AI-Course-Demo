# Sahaay

A small classroom demo of a customer-support website. It uses React and Vite.

All names, orders, and answers on the page are fictional demo data. The sample questions are read from the classroom Supabase table. The chat does not call a live AI model, and the project does not use login.

## Run the site

```powershell
cd ai-course-demo-1
npm install
npm run dev
```

Then open the local address shown in the terminal, usually `http://localhost:5173`.

Copy `.env.example` to `.env.local` and add the project URL and publishable key if those values are missing. On Vercel, the site can also use the public `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` values.

## What to try

- Browse the help topics, such as orders, returns, and payments.
- Search for a sample question.
- Click a question card to send it into the chat.
- Type a message such as “Where is my order?” and press Send.
- Select the **Praveen** button in the top right corner for a Christmas and New Year greeting with confetti.
