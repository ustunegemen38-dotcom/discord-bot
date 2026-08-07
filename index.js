require('dotenv').config();
const { Client, GatewayIntentBits, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ]
});

client.once('ready', () => {
  console.log(`Bot aktif: ${client.user.tag}`);
});

client.on('messageCreate', (message) => {
  if (message.author.bot) return;
  if (message.content === '!merhaba') {
    message.reply('Merhaba! Ben çalışıyorum');
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'yasakla') {
    const kullanici = interaction.options.getUser('kullanici');
    const sebep = interaction.options.getString('sebep') || 'Sebep belirtilmedi';
    const member = interaction.guild.members.cache.get(kullanici.id);

    if (!member) {
      return interaction.reply({ content: 'Bu kullanıcı sunucuda bulunamadı.', ephemeral: true });
    }

    if (!member.bannable) {
      return interaction.reply({ content: 'Bu kullanıcıyı yasaklayamıyorum (yetkim yetersiz olabilir).', ephemeral: true });
    }

    try {
      try {
        const dmEmbed = new EmbedBuilder()
          .setColor('#000000')
          .setTitle('Yasaklandın')
          .setDescription(`**${interaction.guild.name}** sunucusundan yasaklandın.`)
          .addFields(
            { name: 'Sebep', value: sebep },
            { name: 'Yasaklayan', value: interaction.user.tag }
          )
          .setTimestamp();

        await kullanici.send({ embeds: [dmEmbed] });
      } catch (dmErr) {
        console.log('DM gönderilemedi (kullanıcı DM kapalı olabilir).');
      }

      await member.ban({ reason: sebep });

      const successEmbed = new EmbedBuilder()
        .setColor('#000000')
        .setDescription(`**${kullanici.tag}** sunucudan yasaklandı.\n**Sebep:** ${sebep}`);

      await interaction.reply({ embeds: [successEmbed] });
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: 'Yasaklama sırasında bir hata oluştu.', ephemeral: true });
    }
  }

  if (interaction.commandName === 'yasak-kaldir') {
    const kullaniciId = interaction.options.getString('kullanici_id');
    const sebep = interaction.options.getString('sebep') || 'Sebep belirtilmedi';

    try {
      await interaction.guild.members.unban(kullaniciId);

      try {
        const kullanici = await client.users.fetch(kullaniciId);
        const dmEmbed = new EmbedBuilder()
          .setColor('#000000')
          .setTitle('Yasağın Kaldırıldı')
          .setDescription(`**${interaction.guild.name}** sunucusundaki yasağın kaldırıldı, tekrar katılabilirsin.`)
          .addFields(
            { name: 'Sebep', value: sebep },
            { name: 'Kaldıran', value: interaction.user.tag }
          )
          .setTimestamp();

        await kullanici.send({ embeds: [dmEmbed] });
      } catch (dmErr) {
        console.log('DM gönderilemedi (kullanıcı DM kapalı olabilir).');
      }

      const unbanEmbed = new EmbedBuilder()
        .setColor('#000000')
        .setDescription(`Kullanıcı (ID: ${kullaniciId}) yasağı kaldırıldı.\n**Sebep:** ${sebep}`);

      await interaction.reply({ embeds: [unbanEmbed] });
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: 'Ban kaldırılamadı. ID doğru mu, kullanıcı gerçekten banlı mı kontrol et.', ephemeral: true });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);