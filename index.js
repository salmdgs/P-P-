 N/* ======================================================
   PART 1
   - Discord Client
   - تحميل الملفات
   - دوال الحفظ واللوق
====================================================== */
const CONFIG = {
  token: process.env.TOKEN,
  currency: process.env.CURRENCY || 'SAR',
  adminRole: process.env.ADMIN_ROLE_ID
};

const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require('discord.js');

const fs = require('fs');


/* ========= تحميل الإعدادات ========= */
/* ========= إنشاء العميل ========= */
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

/* ========= حفظ البيانات ========= */
function saveBank() {
  fs.writeFileSync('./bank.json', JSON.stringify(BANK, null, 2));
}

function saveLogs() {
  fs.writeFileSync('./logs.json', JSON.stringify(LOGS, null, 2));
}

/* ========= لوق موحد ========= */
function logAction(type, user, data = {}) {
  LOGS.actions.push({
    type,
    user,
    data,
    time: new Date().toISOString()
  });
  saveLogs();
}

/* ========= جاهزية ========= */
client.once('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

function generateIBAN() {
  let iban;
  do {
    iban = Math.floor(1000 + Math.random() * 9000).toString();
  } while (Object.values(BANK.users).some(u => u.iban === iban));
  return iban;
}

/* ========= أمر بنك ========= */
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;

  if (message.content === 'بنك') {
    const embed = new EmbedBuilder()
      .setTitle('🏦 البنك')
      .setDescription('اختر الخدمة')
      .setColor(0x2ecc71);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('create_account')
        .setLabel('🆕 إنشاء حساب')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('balance')
        .setLabel('💰 رصيدي')
        .setStyle(ButtonStyle.Primary)
    );

    message.reply({ embeds: [embed], components: [row] });
  }
});

/* ========= أزرار البنك ========= */
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  const userId = interaction.user.id;

  /* ===== إنشاء حساب ===== */
  if (interaction.customId === 'create_account') {
    if (BANK.users[userId]) {
      return interaction.reply({
        content: '❌ لديك حساب بنكي بالفعل',
        ephemeral: true
      });
    }

    const iban = generateIBAN();

    BANK.users[userId] = {
      iban,
      balance: config.startingBalance,
      cash: 0,
      transfers: 0,
      frozen: false,
      stocks: {}
    };

    saveBank();
    logAction('CREATE_ACCOUNT', userId, { iban });

    return interaction.reply({
      content: `✅ تم إنشاء حسابك\nIBAN: **${iban}**\nرصيد البداية: **${config.startingBalance}**`,
      ephemeral: true
    });
  }

  /* ===== عرض الرصيد ===== */
  if (interaction.customId === 'balance') {
    if (!BANK.users[userId]) {
      return interaction.reply({
        content: '❌ لا تملك حساب بنكي',
        ephemeral: true
      });
    }

    const user = BANK.users[userId];

    const embed = new EmbedBuilder()
      .setTitle('💰 رصيدك')
      .addFields(
        { name: '🏦 البنك', value: `${user.balance} ${config.currency}`, inline: true },
        { name: '💵 الكاش', value: `${user.cash} ${config.currency}`, inline: true },
        { name: '📌 IBAN', value: user.iban, inline: false }
      )
      .setColor(0x3498db);

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
});
/* ======================================================
   PART 3
   - إيداع
   - سحب
   - تحويل
====================================================== */

/* ========= أزرار إضافية للبنك ========= */
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;

  if (message.content === 'بنك') {
    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('deposit')
        .setLabel('➕ إيداع')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('withdraw')
        .setLabel('➖ سحب')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('transfer')
        .setLabel('🔁 تحويل')
        .setStyle(ButtonStyle.Primary)
    );

    message.channel.send({ components: [row2] });
  }
});

/* ========= المودلات ========= */
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  const userId = interaction.user.id;
  const user = BANK.users[userId];
  if (!user)
    return interaction.reply({ content: '❌ لا تملك حساب بنكي', ephemeral: true });
  if (user.frozen)
    return interaction.reply({ content: '⛔ حسابك موقوف', ephemeral: true });

  /* ===== إيداع ===== */
  if (interaction.customId === 'deposit') {
    const modal = new ModalBuilder()
      .setCustomId('deposit_modal')
      .setTitle('➕ إيداع');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('amount')
          .setLabel('المبلغ')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  /* ===== سحب ===== */
  if (interaction.customId === 'withdraw') {
    const modal = new ModalBuilder()
      .setCustomId('withdraw_modal')
      .setTitle('➖ سحب');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('amount')
          .setLabel('المبلغ')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }

  /* ===== تحويل ===== */
  if (interaction.customId === 'transfer') {
    const modal = new ModalBuilder()
      .setCustomId('transfer_modal')
      .setTitle('🔁 تحويل');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('iban')
          .setLabel('IBAN المستلم')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('amount')
          .setLabel('المبلغ')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );

    return interaction.showModal(modal);
  }
});

/* ========= معالجة المودلات ========= */
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isModalSubmit()) return;

  const userId = interaction.user.id;
  const user = BANK.users[userId];
  if (!user)
    return interaction.reply({ content: '❌ لا تملك حساب بنكي', ephemeral: true });
  if (user.frozen)
    return interaction.reply({ content: '⛔ حسابك موقوف', ephemeral: true });

  /* ===== إيداع ===== */
  if (interaction.customId === 'deposit_modal') {
    const amount = parseInt(interaction.fields.getTextInputValue('amount'));
    if (isNaN(amount) || amount <= 0)
      return interaction.reply({ content: '❌ مبلغ غير صالح', ephemeral: true });

    user.cash += amount;
    saveBank();
    logAction('DEPOSIT', userId, amount);

    return interaction.reply({
      content: `✅ تم إيداع ${amount} ${config.currency}`,
      ephemeral: true
    });
  }

  /* ===== سحب ===== */
  if (interaction.customId === 'withdraw_modal') {
    const amount = parseInt(interaction.fields.getTextInputValue('amount'));
    if (amount > user.balance)
      return interaction.reply({ content: '❌ رصيد غير كافي', ephemeral: true });

    user.balance -= amount;
    user.cash += amount;
    saveBank();
    logAction('WITHDRAW', userId, amount);

    return interaction.reply({
      content: `✅ تم سحب ${amount} ${config.currency}`,
      ephemeral: true
    });
  }

  /* ===== تحويل ===== */
  if (interaction.customId === 'transfer_modal') {
    const targetIban = interaction.fields.getTextInputValue('iban');
    const amount = parseInt(interaction.fields.getTextInputValue('amount'));

    const targetEntry = Object.entries(BANK.users)
      .find(([_, u]) => u.iban === targetIban);

    if (!targetEntry)
      return interaction.reply({ content: '❌ IBAN غير موجود', ephemeral: true });

    if (amount > user.balance)
      return interaction.reply({ content: '❌ رصيد غير كافي', ephemeral: true });

    const [targetId, targetUser] = targetEntry;

    user.balance -= amount;
    targetUser.balance += amount;
    user.transfers++;

    saveBank();
    logAction('TRANSFER', userId, { to: targetId, amount });

    return interaction.reply({
      content: `✅ تم تحويل ${amount} ${config.currency}`,
      ephemeral: true
    });
  }
});
/* ======================================================
   PART 4
   - تحكم إداري
   - إيقاف / تفعيل حساب
   - إضافة / إزالة أموال
   - كشف تحويلات
====================================================== */

/* ========= تحقق إداري ========= */
function isAdmin(member) {
  if (!member) return false;
  return member.permissions.has('Administrator');
}

/* ========= أمر تحكم ========= */
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;
  if (message.content !== 'تحكم') return;
  if (!isAdmin(message.member)) return;

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('admin_freeze')
      .setLabel('⛔ إيقاف حساب')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('admin_unfreeze')
      .setLabel('✅ تفعيل حساب')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('admin_add')
      .setLabel('➕ إضافة أموال')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('admin_remove')
      .setLabel('➖ إزالة أموال')
      .setStyle(ButtonStyle.Secondary)
  );

  message.reply({
    content: '🛠️ لوحة التحكم البنكية',
    components: [row]
  });
});

/* ========= مودلات التحكم ========= */
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;
  if (!isAdmin(interaction.member)) return;

  const titles = {
    admin_freeze: '⛔ إيقاف حساب',
    admin_unfreeze: '✅ تفعيل حساب',
    admin_add: '➕ إضافة أموال',
    admin_remove: '➖ إزالة أموال'
  };

  if (!titles[interaction.customId]) return;

  const modal = new ModalBuilder()
    .setCustomId(interaction.customId + '_modal')
    .setTitle(titles[interaction.customId]);

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('user')
        .setLabel('ايدي المستخدم')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
    )
  );

  if (interaction.customId.includes('add') || interaction.customId.includes('remove')) {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('amount')
          .setLabel('المبلغ')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
      )
    );
  }

  interaction.showModal(modal);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isModalSubmit()) return;
  if (!isAdmin(interaction.member)) return;

  if (interaction.customId === 'admin_add_modal') {
    const userId = interaction.fields.getTextInputValue('user_id');
    const amount = parseInt(interaction.fields.getTextInputValue('amount'));

    if (!BANK.users[userId])
      return interaction.reply({ content: '❌ الحساب غير موجود', flags: 64 });

    BANK.users[userId].balance += amount;
    saveBank();

    return interaction.reply({
      content: `✅ تم إضافة ${amount}`,
      flags: 64
    });
  }
});
client.on('interactionCreate', async (interaction) => {

  /* ================= BUTTON ================= */
  if (interaction.isButton()) {

    // زر الأدمن يفتح مودال ← بدون أي فحص قبل
    if (interaction.customId === 'admin_add') {

      const modal = new ModalBuilder()
        .setCustomId('admin_add_modal')
        .setTitle('➕ إضافة أموال');

      modal.addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('user_id')
            .setLabel('🆔 آيدي المستخدم')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('amount')
            .setLabel('💰 المبلغ')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
        )
      );

      return interaction.showModal(modal); // 👈 لا شيء قبلها
    }

    // أي زر ثاني بعده
  }

  /* ================= MODAL ================= */
  if (interaction.isModalSubmit()) {

    if (interaction.customId === 'admin_add_modal') {

      const userId = interaction.fields.getTextInputValue('user_id');
      const amount = parseInt(interaction.fields.getTextInputValue('amount'));

      if (!BANK.users[userId])
        return interaction.reply({ content: '❌ الحساب غير موجود', flags: 64 });

      BANK.users[userId].balance += amount;
      saveBank();

      return interaction.reply({
        content: `✅ تم إضافة ${amount}`,
        flags: 64
      });
    }
  }


/* ========= تنفيذ أوامر التحكم ========= */
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isModalSubmit()) return;
  if (!isAdmin(interaction.member)) return;

  const userId = interaction.fields.getTextInputValue('user');
  const user = BANK.users[userId];
  if (!user)
    return interaction.reply({ content: '❌ الحساب غير موجود', ephemeral: true });

  if (interaction.customId === 'admin_freeze_modal') {
    user.frozen = true;
    logAction('ADMIN_FREEZE', userId);
  }

  if (interaction.customId === 'admin_unfreeze_modal') {
    user.frozen = false;
    logAction('ADMIN_UNFREEZE', userId);
  }

  if (interaction.customId === 'admin_add_modal') {
    const amount = Number(interaction.fields.getTextInputValue('amount'));
    user.balance += amount;
    logAction('ADMIN_ADD', userId, amount);
  }

  if (interaction.customId === 'admin_remove_modal') {
    const amount = Number(interaction.fields.getTextInputValue('amount'));
    user.balance -= amount;
    logAction('ADMIN_REMOVE', userId, amount);
  }

  saveBank();
  interaction.reply({ content: '✅ تم تنفيذ العملية', ephemeral: true });
});

/* ========= كشف التحويلات للإدارة ========= */
client.on('messageCreate', async (message) => {
  if (message.content !== 'تحويلات') return;
  if (!isAdmin(message.member)) return;

  const transfers = LOGS.actions.filter(a => a.type === 'TRANSFER').slice(-20);

  let text = transfers.length
    ? transfers.map(t =>
        `👤 ${t.user} ➜ ${t.data.to} | 💰 ${t.data.amount}`
      ).join('\n')
    : 'لا يوجد تحويلات';

  const embed = new EmbedBuilder()
    .setTitle('📜 سجل التحويلات')
    .setDescription(text)
    .setColor(0xe74c3c);

  message.reply({ embeds: [embed] });
});
/* ======================================================
   PART 5
   - كشف حساب لاعب
   - كشف حساب إداري
====================================================== */

/* ===== كشف حساب لاعب ===== */
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (message.content !== 'رصيدي') return;

  const user = BANK.users[message.author.id];
  if (!user)
    return message.reply('❌ لا تملك حساب بنكي');

  const embed = new EmbedBuilder()
    .setTitle('🏦 كشف حسابك')
    .addFields(
      { name: '🏦 البنك', value: `${user.balance} ${config.currency}`, inline: true },
      { name: '💵 الكاش', value: `${user.cash} ${config.currency}`, inline: true },
      { name: '🔁 التحويلات', value: `${user.transfers}`, inline: true },
      { name: '📌 IBAN', value: user.iban, inline: false },
      { name: '📌 الحالة', value: user.frozen ? '⛔ موقوف' : '✅ فعال', inline: true }
    )
    .setColor(0x1abc9c);

  message.reply({ embeds: [embed] });
});

/* ===== كشف حساب إداري ===== */
client.on('messageCreate', async (message) => {
  if (!message.content.startsWith('كشف')) return;
  if (!isAdmin(message.member)) return;

  const id = message.content.split(' ')[1];
  if (!id) return message.reply('❌ اكتب: كشف <ID>');

  const user = BANK.users[id];
  if (!user)
    return message.reply('❌ الحساب غير موجود');

  const embed = new EmbedBuilder()
    .setTitle('🛠️ كشف حساب إداري')
    .addFields(
      { name: '👤 المستخدم', value: `<@${id}>` },
      { name: '🏦 البنك', value: `${user.balance} ${config.currency}` },
      { name: '💵 الكاش', value: `${user.cash} ${config.currency}` },
      { name: '🔁 التحويلات', value: `${user.transfers}` },
      { name: '📌 IBAN', value: user.iban },
      { name: '📌 الحالة', value: user.frozen ? '⛔ موقوف' : '✅ فعال' }
    )
    .setColor(0xf39c12);

  message.reply({ embeds: [embed] });
});

/* ======================================================
   PART 6
   - أسعار الأسهم
   - شراء / بيع
   - محفظة
   - تحديث تلقائي للأسعار
====================================================== */

const STOCK_UPDATE_INTERVAL = 3 * 60 * 1000; // 3 دقائق

/* ===== تهيئة محفظة المستخدم ===== */
function ensurePortfolio(userId) {
  if (!BANK.users[userId].stocks) {
    BANK.users[userId].stocks = {};
    Object.keys(BANK.stocks).forEach(k => {
      BANK.users[userId].stocks[k] = 0;
    });
  }
}

/* ===== تحديث الأسعار تلقائياً ===== */
setInterval(() => {
  Object.keys(BANK.stocks).forEach(key => {
    const stock = BANK.stocks[key];
    const change = Math.floor(Math.random() * 11) - 5; // -5 إلى +5
    stock.price = Math.max(1, stock.price + change);
    stock.history.push({ price: stock.price, time: Date.now() });
  });
  saveBank();
  console.log('📈 تم تحديث أسعار الأسهم');
}, STOCK_UPDATE_INTERVAL);
});

/* ===== عرض الأسعار ===== */
client.on('messageCreate', async (message) => {
  if (message.content !== 'اسعار') return;

  let text = '';
  Object.keys(BANK.stocks).forEach(k => {
    const s = BANK.stocks[k];
    text += `📊 **${s.name}** — ${s.price} ${config.currency}\n`;
  });

  const embed = new EmbedBuilder()
    .setTitle('📈 أسعار الأسهم')
    .setDescription(text)
    .setColor(0x3498db);

  message.reply({ embeds: [embed] });
});

/* ===== شراء ===== */
client.on('messageCreate', async (message) => {
  if (!message.content.startsWith('شراء')) return;

  const [_, stockKey, qtyStr] = message.content.split(' ');
  const qty = Number(qtyStr);

  const stock = BANK.stocks[stockKey];
  const user = BANK.users[message.author.id];

  if (!stock) return message.reply('❌ الشركة غير موجودة');
  if (!user) return message.reply('❌ لا تملك حساب بنكي');
  if (user.frozen) return message.reply('⛔ حسابك موقوف');

  ensurePortfolio(message.author.id);

  const cost = stock.price * qty;
  if (cost > user.balance)
    return message.reply('❌ رصيد غير كافي');

  user.balance -= cost;
  user.stocks[stockKey] += qty;

  logAction('BUY', message.author.id, { stock: stockKey, qty, cost });
  saveBank();

  message.reply(`✅ اشتريت ${qty} سهم من ${stock.name}`);
});

/* ===== بيع ===== */
client.on('messageCreate', async (message) => {
  if (!message.content.startsWith('بيع')) return;

  const [_, stockKey, qtyStr] = message.content.split(' ');
  const qty = Number(qtyStr);

  const stock = BANK.stocks[stockKey];
  const user = BANK.users[message.author.id];

  if (!stock) return message.reply('❌ الشركة غير موجودة');
  if (!user || !user.stocks) return message.reply('❌ لا تملك أسهم');

  if (user.stocks[stockKey] < qty)
    return message.reply('❌ عدد أسهم غير كافي');

  const income = stock.price * qty;
  user.stocks[stockKey] -= qty;
  user.balance += income;

  logAction('SELL', message.author.id, { stock: stockKey, qty, income });
  saveBank();

  message.reply(`✅ بعت ${qty} سهم من ${stock.name}`);
});

/* ===== محفظتي ===== */
client.on('messageCreate', async (message) => {
  if (message.content !== 'محفظتي') return;

  const user = BANK.users[message.author.id];
  if (!user || !user.stocks)
    return message.reply('❌ لا تملك محفظة');

  let text = '';
  Object.keys(user.stocks).forEach(k => {
    text += `📌 ${BANK.stocks[k].name}: ${user.stocks[k]} سهم\n`;
  });

  const embed = new EmbedBuilder()
    .setTitle('💼 محفظة الأسهم')
    .setDescription(text || 'لا يوجد أسهم')
    .setColor(0x2ecc71);

  message.reply({ embeds: [embed] });
});
client.login(config.token)
  .catch(err => {
    console.error('❌ خطأ في تسجيل الدخول:', err);
    process.exit(1);
});