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
    message.reply('Merhaba! Ben çalışıyorum 🎉');
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'ban') {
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
          .setColor(0xFF0000)
          .setTitle('🔨 Yasaklandın')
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
        .setColor(0x00FF00)
        .setDescription(`✅ **${kullanici.tag}** sunucudan yasaklandı.\n**Sebep:** ${sebep}`);

      await interaction.reply({ embeds: [successEmbed] });
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: 'Yasaklama sırasında bir hata oluştu.', ephemeral: true });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);
