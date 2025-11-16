# AI Influencer Backend (Express) — Deploy to Render

## Env vars (required)
Add these environment variables in Render (or locally for testing):

- OPENAI_API_KEY             (OpenAI API key) 
- OPENAI_MODEL               (optional — default 'gpt-4o-mini' or your preferred model)
- REPLICATE_API_TOKEN        (Replicate API token)
- REPLICATE_MODEL           (Replicate model or version identifier — e.g. 'stability-ai/stable-diffusion-xl' OR replicate version id)
- REPLICATE_INFLUENCER_MODEL (optional — if you use a different model for influencer portraits)
- FRONTEND_ORIGIN            (Set to your Vercel app domain, e.g. https://your-app.vercel.app)
- PORT                      (optional; Render sets automatically)

## Quick test (locally)
1. Install:
   npm install
2. Run:
   EXPORT OPENAI_API_KEY=...; EXPORT REPLICATE_API_TOKEN=...; npm run dev
3. Test:
   curl http://localhost:3000/_health

## Render Deploy
1. Push this repo to GitHub.
2. Create a new Web Service in Render, connect to the repo and branch.
3. Set Build Command: `npm install`
4. Set Start Command: `npm start`
5. Add environment variables in Render dashboard (see above).
6. Deploy.

## Notes
- Replicate model/version and expected input names vary by model. If your chosen model expects `image` vs `image_url` vs multipart upload, update the server to match your model's input schema.
- If you plan to support large files or many concurrent users, use S3/R2 for reference uploads and pass a URL to the model instead of multipart base64 to keep memory usage low.
