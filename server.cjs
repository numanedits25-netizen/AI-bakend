// Load environment variables FIRST
require("dotenv").config();

// server.cjs — AI Influencer Backend

const express = require("express");
const multer = require("multer");
const fetch = require("node-fetch");
const FormData = require("form-data");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const upload = multer({ storage: multer.memoryStorage() });
const app = express();

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "*", // your Vercel frontend later
  })
);

// ===== ENV VARIABLES =====
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const OPENAI_MODEL = "gpt-4o-mini"; // using mini as you requested

const REPLICATE_API_TOKEN = process.env.REPLICATE_API_TOKEN || "";
// Your Replicate Flux Schnell model
const REPLICATE_MODEL = "black-forest-labs/flux-schnell";

if (!OPENAI_API_KEY) console.warn("❌ OPENAI_API_KEY missing");
if (!REPLICATE_API_TOKEN) console.warn("❌ REPLICATE_API_TOKEN missing");

const PORT = process.env.PORT || 4000;

// helper
const dataURLToBuffer = (dataURL) => {
  const matches = dataURL.match(/^data:(.+);base64,(.+)$/);
  if (!matches) return null;
  return Buffer.from(matches[2], "base64");
};

// ======================
// PREPROCESS PROMPT
// ======================
app.post("/api/preprocess-prompt", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: "Missing prompt" });

    const body = {
      model: OPENAI_MODEL,
      messages: [
        {
          role: "system",
          content:
            "Improve user's prompt for image generation. Make it vivid, short, and detailed.",
        },
        { role: "user", content: prompt },
      ],
      max_tokens: 80,
    };

    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const json = await resp.json();

    const enhancedPrompt =
      json?.choices?.[0]?.message?.content?.trim() || prompt;

    res.json({ enhancedPrompt });
  } catch (err) {
    console.error("preprocess error:", err);
    res.status(500).json({ error: "preprocess error" });
  }
});

// ======================
// GENERATE IMAGE (Flux Schnell)
// ======================
app.post("/api/generate-image", async (req, res) => {
  try {
    const { prompt, referenceImage, aspectRatio } = req.body;

    if (!prompt)
      return res.status(400).json({ error: "Prompt is required" });

    const input = {
      prompt,
      aspect_ratio: aspectRatio || "16:9",
    };

    // if reference image provided
    if (referenceImage?.startsWith("data:")) {
      input.image = referenceImage;
    }

    const createResp = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers: {
        Authorization: `Token ${REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        version: REPLICATE_MODEL,
        input,
      }),
    });

    const createJson = await createResp.json();
    const pollUrl = `https://api.replicate.com/v1/predictions/${createJson.id}`;

    let result = createJson;
    while (result.status !== "succeeded" && result.status !== "failed") {
      await new Promise((r) => setTimeout(r, 1500));
      const pollResp = await fetch(pollUrl, {
        headers: { Authorization: `Token ${REPLICATE_API_TOKEN}` },
      });
      result = await pollResp.json();
    }

    if (result.status !== "succeeded")
      return res.status(500).json({ error: "Generation failed" });

    res.json({ imageUrl: result.output[0] });
  } catch (err) {
    console.error("generate-image error:", err);
    res.status(500).json({ error: "generate-image error" });
  }
});

// ======================
// EDIT IMAGE (AI TOUCH)
// ======================
app.post("/api/edit-image", async (req, res) => {
  try {
    const { prompt, imageUrl } = req.body;

    if (!prompt) return res.status(400).json({ error: "Missing prompt" });

    const input = {
      prompt,
      image: imageUrl,
    };

    const createResp = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers: {
        Authorization: `Token ${REPLICATE_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        version: REPLICATE_MODEL,
        input,
      }),
    });

    const createJson = await createResp.json();
    const pollUrl = `https://api.replicate.com/v1/predictions/${createJson.id}`;

    let result = createJson;

    while (result.status !== "succeeded" && result.status !== "failed") {
      await new Promise((r) => setTimeout(r, 1500));
      const pollResp = await fetch(pollUrl, {
        headers: { Authorization: `Token ${REPLICATE_API_TOKEN}` },
      });
      result = await pollResp.json();
    }

    if (result.status !== "succeeded")
      return res.status(500).json({ error: "edit failed" });

    res.json({ imageUrl: result.output[0] });
  } catch (err) {
    console.error("edit-image error:", err);
    res.status(500).json({ error: "edit-image error" });
  }
});

// ======================
// CAPTION GENERATOR (OpenAI 4o-mini)
// ======================
app.post("/api/generate-caption", async (req, res) => {
  try {
    const { imageUrl, prompt } = req.body;

    const body = {
      model: OPENAI_MODEL,
      messages: [
        {
          role: "system",
          content: "You create viral Instagram-style captions.",
        },
        {
          role: "user",
          content: `Write a viral caption + 10 hashtags for this image:\n${imageUrl}\nPrompt context: ${prompt}`,
        },
      ],
      max_tokens: 180,
    };

    const openaiResp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const json = await openaiResp.json();
    const text = json?.choices?.[0]?.message?.content || "";

    res.json({ caption: text });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "caption error" });
  }
});

// Health Check
app.get("/_health", (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`🚀 AI backend running on http://localhost:${PORT}`);
});
