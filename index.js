/* =======================================
 🚀 NEXGROWW BOT – FINAL VERSION
========================================== */

const TelegramBot = require("node-telegram-bot-api");
const { google } = require("googleapis");
const fs = require("fs");

// ================= CONFIG =================
const BOT_TOKEN = process.env.BOT_TOKEN || "8208063994:AAH-x13P433LgCYnRbvLwzZXUGV1uH7-BUY";
const SPREADSHEET_ID = process.env.SPREADSHEET_ID || "1_UpZjjXFKagpzuOiWm3iCjud0HFgUCV6TwLoQRWuqpI";

// ================= CREDENTIALS =================
let credentials;
try {
  credentials = JSON.parse(fs.readFileSync("./credentials.json", "utf8"));
  console.log("✔️ credentials.json loaded successfully");
} catch (e) {
  console.log("⚠️ credentials.json nahi mili, env variable try kar rahe hain...");

  if (!process.env.GOOGLE_CREDENTIALS) {
    console.error("❌ GOOGLE_CREDENTIALS env variable bhi nahi mila! Bot band ho raha hai.");
    process.exit(1);
  }

  try {
    credentials = JSON.parse(process.env.GOOGLE_CREDENTIALS);
    console.log("✔️ Credentials env variable se load ho gaye!");
  } catch (parseErr) {
    console.error("❌ GOOGLE_CREDENTIALS JSON parse nahi hua:", parseErr.message);
    process.exit(1);
  }
}

// ================= INIT BOT =================
const bot = new TelegramBot(BOT_TOKEN, {
  polling: {
    interval: 300,
    autoStart: true,
    params: { timeout: 10 }
  }
});

// ================= GOOGLE AUTH =================
const auth = new google.auth.GoogleAuth({
  credentials,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});

let sheets;

async function initSheets() {
  if (sheets) return;
  const client = await auth.getClient();
  sheets = google.sheets({ version: "v4", auth: client });
}

// ================= HEADER =================
async function ensureHeader() {
  try {
    await initSheets();
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: "Sheet1!A1:F1",
      valueInputOption: "USER_ENTERED",
      resource: {
        values: [["Name", "Username", "Username Link", "Category", "Budget", "Time"]]
      }
    });
    console.log("✔️ Google Sheet Connected & Header Ready!");
  } catch (err) {
    console.log("❌ Google Sheet Connection Error:", err.message);
  }
}
ensureHeader();

// ================= SAVE LEAD =================
async function saveLead(entry) {
  try {
    await initSheets();
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: "Sheet1!A:F",
      valueInputOption: "USER_ENTERED",
      resource: {
        values: [[
          entry.name,
          entry.username,
          entry.usernameLink,
          entry.category,
          entry.budget,
          new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
        ]]
      }
    });
    console.log("✔️ Lead Saved:", entry.username);
  } catch (err) {
    console.log("❌ Save Error:", err.message);
  }
}

// ================= SESSION =================
const userState = {};
const processingUsers = new Set();
const callbackProcessing = new Set();

// ================= /start =================
bot.onText(/\/start/, async (msg) => {
  const id = msg.chat.id;

  if (processingUsers.has(id)) return;
  processingUsers.add(id);

  userState[id] = { step: "category", locked: false, data: {} };

  const name = msg.chat.first_name || "User";
  const username = msg.chat.username ? `@${msg.chat.username}` : "No Username";
  const usernameLink = msg.chat.username
    ? `https://t.me/${msg.chat.username}`
    : "No Username";

  userState[id].data = { name, username, usernameLink };

  const greeting = `<b>🚀 Welcome to NEXGROWW</b>

We help <b>brands, traders & creators</b> grow using <b>Telegram Ads</b> 🚀

📌 <b>What we do:</b>
• ✅ Telegram Channel Ads setup
• ✅ Ad account & campaign structuring
• ✅ Policy-compliant ad creatives guidance
• ✅ Fixing ad rejection issues

👉 <b>Select an option below to continue ⬇️</b>`;

  try {
    await bot.sendMessage(id, greeting, {
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "🌐 Join Our Group", url: "https://t.me/+MzR2W56e7CkzMjhl" }],
          [{ text: "📞 Contact Admin", url: "https://t.me/nexgroww_admin" }]
        ]
      }
    });

    await sendCategoryButtons(id);
  } catch (err) {
    console.log("Start Error:", err.message);
  }

  setTimeout(() => processingUsers.delete(id), 2000);
});

// ================= CATEGORY BUTTONS =================
async function sendCategoryButtons(id) {
  await bot.sendMessage(id, "👇 <b>Select your category:</b>", {
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "📈 Trading", callback_data: "cat_trading" }],
        [{ text: "🎰 Bookie", callback_data: "cat_bookie" }],
        [{ text: "🎨 Colour Trading", callback_data: "cat_colour" }],
        [{ text: "🏏 Cricket Prediction", callback_data: "cat_cricket" }]
      ]
    }
  });
}

// ================= BUDGET BUTTONS =================
async function sendBudgetButtons(id) {
  await bot.sendMessage(id, "💰 <b>Select your budget:</b>", {
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: "0 – 30,000", callback_data: "b1" }],
        [{ text: "30,000 – 50,000", callback_data: "b2" }],
        [{ text: "50,000 – 1,00,000", callback_data: "b3" }],
        [{ text: "Above 1 Lakh", callback_data: "b4" }]
      ]
    }
  });
}

// ================= CALLBACK QUERY =================
bot.on("callback_query", async (query) => {
  const id = query.message.chat.id;
  const data = query.data;
  const callbackId = query.id;

  if (callbackProcessing.has(callbackId)) return;
  callbackProcessing.add(callbackId);
  setTimeout(() => callbackProcessing.delete(callbackId), 3000);

  bot.answerCallbackQuery(callbackId).catch(() => {});

  if (!userState[id]) {
    await bot.sendMessage(id, "⚠️ Please type /start to begin.");
    return;
  }

  if (userState[id].locked) return;

  // ===== TRADING =====
  if (data === "cat_trading") {
    userState[id].step = "subcategory";
    return bot.sendMessage(id, "📊 <b>Choose trading type:</b>", {
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "📉 Stock Market", callback_data: "sub_stock" }],
          [{ text: "📈 Binary", callback_data: "sub_binary" }],
          [{ text: "💱 Forex", callback_data: "sub_forex" }]
        ]
      }
    });
  }

  // ===== DIRECT CATEGORIES =====
  const directCats = {
    cat_bookie: "Bookie",
    cat_colour: "Colour Trading",
    cat_cricket: "Cricket Prediction"
  };

  if (directCats[data]) {
    userState[id].data.category = directCats[data];
    userState[id].step = "budget";
    return sendBudgetButtons(id);
  }

  // ===== TRADING SUBCATEGORIES =====
  const subCats = {
    sub_stock: "Stock Market",
    sub_binary: "Binary",
    sub_forex: "Forex"
  };

  if (subCats[data]) {
    userState[id].data.category = subCats[data];
    userState[id].step = "budget";
    return sendBudgetButtons(id);
  }

  // ===== BUDGET =====
  const budgets = {
    b1: "0 – 30,000",
    b2: "30,000 – 50,000",
    b3: "50,000 – 1,00,000",
    b4: "Above 1 Lakh"
  };

  if (budgets[data]) {
    userState[id].locked = true;
    userState[id].data.budget = budgets[data];

    await saveLead(userState[id].data);

    return bot.sendMessage(
      id,
      `🔥 <b>You're all set!</b>
✅ Your details have been submitted successfully!

📞 <b>Our team will contact you soon.</b>
👇 <b>Join our community & connect with admin:</b>`,
      {
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [{ text: "🌐 Join Our Community", url: "https://t.me/+MzR2W56e7CkzMjhl" }],
            [{ text: "📞 Contact Admin Now", url: "https://t.me/nexgroww_admin" }]
          ]
        }
      }
    );
  }
});

// ================= ERROR HANDLING =================
bot.on("polling_error", (err) => {
  console.log("⚠️ Polling Error:", err?.message);
});

process.on("unhandledRejection", (err) => {
  console.log("⚠️ Unhandled Error:", err?.message);
});

console.log("🚀 NEXGROWW BOT Running — Production Mode");
