import TelegramBot from 'node-telegram-bot-api';
import * as dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { obfuscateHtml, ObfuscationOptions } from './obfuscator.js';
import fetch from 'node-fetch';
import { db, handleFirestoreError, OperationType } from './lib/firebase.js';
import { doc, getDoc, setDoc, updateDoc, increment, runTransaction } from 'firebase/firestore';

dotenv.config();

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHANNEL_IDS = [
  process.env.CHANNEL_1,
  process.env.CHANNEL_2,
  process.env.CHANNEL_3,
  process.env.CHANNEL_4
].filter(Boolean) as string[];

const ADMIN_ID = process.env.ADMIN_ID;

if (!TOKEN) {
  console.error("TELEGRAM_BOT_TOKEN is missing in .env");
  process.exit(1);
}

const bot = new TelegramBot(TOKEN, { polling: true });

// Firestore data helpers
async function getUser(userId: number) {
  const userDoc = doc(db, 'users', userId.toString());
  try {
    const snap = await getDoc(userDoc);
    return snap.exists() ? snap.data() : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${userId}`);
  }
}

async function getStats() {
  const statsDoc = doc(db, 'stats', 'global');
  try {
    const snap = await getDoc(statsDoc);
    return snap.exists() ? snap.data() : { totalFiles: 0, totalUsers: 0 };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'stats/global');
  }
}

// Initializing user and incrementing global user count
async function registerUser(userId: number, username?: string) {
  const userRef = doc(db, 'users', userId.toString());
  const statsRef = doc(db, 'stats', 'global');

  try {
    await runTransaction(db, async (transaction) => {
      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists()) {
        transaction.set(userRef, {
          uid: userId.toString(),
          username: username || '',
          filesEncrypted: 0,
          joinedAt: new Date().toISOString()
        });
        
        const statsSnap = await transaction.get(statsRef);
        if (!statsSnap.exists()) {
          transaction.set(statsRef, { totalFiles: 0, totalUsers: 1 });
        } else {
          transaction.update(statsRef, { totalUsers: increment(1) });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'registration');
  }
}

// State management for users
const userStates: Record<string, { step: string, options: ObfuscationOptions, fileId?: string }> = {};

// Logo URL (placeholder for the user to replace)
const LOGO_URL = "https://picsum.photos/seed/protection/800/400"; 

async function checkSub(userId: number): Promise<boolean> {
  if (CHANNEL_IDS.length === 0) return true;
  
  for (const channelId of CHANNEL_IDS) {
    try {
      const member = await bot.getChatMember(channelId, userId);
      if (['creator', 'administrator', 'member'].indexOf(member.status) === -1) {
        return false;
      }
    } catch (e) {
      console.error(`Error checking sub for ${channelId}:`, e);
      // If bot is not admin, we might fail. For demo, we continue.
    }
  }
  return true;
}

bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;

  if (!userId) return;

  await registerUser(userId, msg.from?.username);

  const isSubscribed = await checkSub(userId);

  if (!isSubscribed) {
    const buttons: TelegramBot.InlineKeyboardButton[][] = CHANNEL_IDS.map((id, index) => [{ text: `Join Channel ${index + 1}`, url: `https://t.me/${id.replace('@', '')}` }]);
    buttons.push([{ text: "✅ Joined - Try Again", callback_data: "check_sub" }]);

    bot.sendPhoto(chatId, LOGO_URL, {
      caption: "🛡️ Welcome to HTML Protector Bot!\n\nYou must join our channels to use this bot.\n\nAfter joining, click the check button below.",
      reply_markup: {
        inline_keyboard: buttons
      }
    });
    return;
  }

  sendMainMenu(chatId);
});

function sendMainMenu(chatId: number) {
  bot.sendMessage(chatId, "🛡️ *HTML Protector Bot*\n\nChoose an option from the menu below:", {
    parse_mode: 'Markdown',
    reply_markup: {
      keyboard: [
        [{ text: "🔒 Encrypt HTML File" }],
        [{ text: "📊 Bot Stats" }, { text: "🌟 Gift Stars" }]
      ],
      resize_keyboard: true
    }
  });
}

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const text = msg.text;

  if (!userId || !text) return;

  // Global Check Sub for every message except /start
  if (text !== "/start" && !text.startsWith("/")) {
     const isSubscribed = await checkSub(userId);
     if (!isSubscribed) return; // Silent ignore or re-prompt
  }

  if (text === "🔒 Encrypt HTML File") {
    userStates[userId] = { step: "wait_file", options: {} };
    bot.sendMessage(chatId, "📁 Please upload the HTML file you want to protect.");
  } else if (text === "📊 Bot Stats") {
    const stats = await getStats();
    bot.sendMessage(chatId, `📈 *Bot Statistics*\n\n👤 Total Users: ${stats?.totalUsers || 0}\n📁 Files Encrypted: ${stats?.totalFiles || 0}\n\nThank you for using our service!`, { parse_mode: 'Markdown' });
  } else if (text === "🌟 Gift Stars") {
     bot.sendMessage(chatId, "🌟 *Gift Stars to Channel*\n\nYou can support the developer by sending Telegram Stars.", {
       parse_mode: 'Markdown',
       reply_markup: {
         inline_keyboard: [
           [{ text: "⭐ Send 3 Stars", callback_data: "stars_3" }],
           [{ text: "⭐ Send 5 Stars", callback_data: "stars_5" }]
         ]
       }
     });
  }
});

bot.on('document', async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const doc = msg.document;

  if (!userId || !doc || userStates[userId]?.step !== "wait_file") return;

  if (!doc.file_name?.endsWith('.html')) {
    bot.sendMessage(chatId, "⚠️ Please upload a valid .html file.");
    return;
  }

  userStates[userId].fileId = doc.file_id;
  userStates[userId].step = "select_options";

  sendOptions(chatId, userId);
});

function sendOptions(chatId: number, userId: number) {
  const opts = userStates[userId].options;
  const keyboard = [
    [{ text: `${opts.rightClickBlock ? '✅' : '❌'} Right Click Block`, callback_data: 'toggle_rc' }],
    [{ text: `${opts.keyboardBlock ? '✅' : '❌'} Keyboard Block`, callback_data: 'toggle_kb' }],
    [{ text: `${opts.devtoolsDetection ? '✅' : '❌'} DevTools Detection`, callback_data: 'toggle_dt' }],
    [{ text: `${opts.selectCopyBlock ? '✅' : '❌'} Select/Copy Block`, callback_data: 'toggle_sc' }],
    [{ text: `${opts.domainLock ? '✅' : '❌'} Domain Lock (${opts.domainLock || 'None'})`, callback_data: 'set_domain' }],
    [{ text: "🚀 Start Encryption", callback_data: 'start_enc' }]
  ];

  bot.sendMessage(chatId, "⚙️ *Choose Protection Features*\n\nToggle the options you want to enable:", {
    parse_mode: 'Markdown',
    reply_markup: {
      inline_keyboard: keyboard
    }
  });
}

bot.on('callback_query', async (query) => {
  const chatId = query.message?.chat.id;
  const userId = query.from.id;
  const data = query.data;

  if (!chatId || !data) return;

  if (data === "check_sub") {
    const isSubscribed = await checkSub(userId);
    if (!isSubscribed) {
      bot.answerCallbackQuery(query.id, { text: "❌ You haven't joined all channels!", show_alert: true });
    } else {
      bot.answerCallbackQuery(query.id, { text: "✅ Access Granted!" });
      sendMainMenu(chatId);
    }
    return;
  }

  const state = userStates[userId];
  if (!state) return;

  if (data === 'toggle_rc') {
    state.options.rightClickBlock = !state.options.rightClickBlock;
    bot.editMessageReplyMarkup({ inline_keyboard: getOptionsKeyboard(userId) }, { chat_id: chatId, message_id: query.message?.message_id });
  } else if (data === 'toggle_kb') {
    state.options.keyboardBlock = !state.options.keyboardBlock;
    bot.editMessageReplyMarkup({ inline_keyboard: getOptionsKeyboard(userId) }, { chat_id: chatId, message_id: query.message?.message_id });
  } else if (data === 'toggle_dt') {
    state.options.devtoolsDetection = !state.options.devtoolsDetection;
    bot.editMessageReplyMarkup({ inline_keyboard: getOptionsKeyboard(userId) }, { chat_id: chatId, message_id: query.message?.message_id });
  } else if (data === 'toggle_sc') {
    state.options.selectCopyBlock = !state.options.selectCopyBlock;
    bot.editMessageReplyMarkup({ inline_keyboard: getOptionsKeyboard(userId) }, { chat_id: chatId, message_id: query.message?.message_id });
  } else if (data === 'set_domain') {
    state.step = "wait_domain";
    bot.sendMessage(chatId, "🌐 Enter the domain name to lock (e.g., example.com):");
  } else if (data === 'start_enc') {
    processEncryption(chatId, userId);
  } else if (data.startsWith("stars_")) {
    const amount = parseInt(data.split("_")[1]);
    const invoiceUrl = await bot.createInvoiceLink(
      "Support HTML Protector",
      `Thank you for supporting the development with ${amount} stars.`,
      "payload_stars",
      "", // Currency is empty for Stars
      "XTR", // Currency code for Stars
      [{ label: "Support", amount: amount }]
    );
    bot.sendMessage(chatId, `🌟 Support us with ${amount} Stars:`, {
        reply_markup: {
            inline_keyboard: [[{ text: `⭐ Pay ${amount} Stars`, url: invoiceUrl }]]
        }
    });
  }
  
  bot.answerCallbackQuery(query.id);
});

// Helper for editing options keyboard
function getOptionsKeyboard(userId: number) {
  const opts = userStates[userId].options;
  return [
    [{ text: `${opts.rightClickBlock ? '✅' : '❌'} Right Click Block`, callback_data: 'toggle_rc' }],
    [{ text: `${opts.keyboardBlock ? '✅' : '❌'} Keyboard Block`, callback_data: 'toggle_kb' }],
    [{ text: `${opts.devtoolsDetection ? '✅' : '❌'} DevTools Detection`, callback_data: 'toggle_dt' }],
    [{ text: `${opts.selectCopyBlock ? '✅' : '❌'} Select/Copy Block`, callback_data: 'toggle_sc' }],
    [{ text: `${opts.domainLock ? '✅' : '❌'} Domain Lock (${opts.domainLock || 'None'})`, callback_data: 'set_domain' }],
    [{ text: "🚀 Start Encryption", callback_data: 'start_enc' }]
  ];
}

bot.on('message', (msg) => {
  const userId = msg.from?.id;
  const text = msg.text;
  if (!userId || !text || userStates[userId]?.step !== "wait_domain") return;

  userStates[userId].options.domainLock = text;
  userStates[userId].step = "select_options";
  sendOptions(msg.chat.id, userId);
});

async function processEncryption(chatId: number, userId: number) {
  const state = userStates[userId];
  if (!state.fileId) return;

  bot.sendMessage(chatId, "⏳ *Encrypting...*\nProcessing your file with advanced obfuscation.", { parse_mode: 'Markdown' });

  try {
    const fileLink = await bot.getFileLink(state.fileId);
    const response = await fetch(fileLink);
    const htmlContent = await response.text();

    const protectedHtml = obfuscateHtml(htmlContent, state.options);
    
    const outputPath = path.resolve(`protected_${userId}_${Date.now()}.html`);
    fs.writeFileSync(outputPath, protectedHtml);

    await bot.sendDocument(chatId, outputPath, {
      caption: "🔒 *File Protected Successfully!*\n\n⚠️ Disclaimer: Do not remove the credits header from the file or it might stop working.",
      parse_mode: 'Markdown'
    });

    // Cleanup
    fs.unlinkSync(outputPath);
    delete userStates[userId];
    
    // Stats update in Firestore
    const userRef = doc(db, 'users', userId.toString());
    const statsRef = doc(db, 'stats', 'global');

    try {
      await updateDoc(userRef, { filesEncrypted: increment(1) });
      await updateDoc(statsRef, { totalFiles: increment(1) });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `stats_update/${userId}`);
    }

  } catch (e) {
    console.error(e);
    bot.sendMessage(chatId, "❌ An error occurred during encryption.");
  }
}

console.log("Bot is running...");
