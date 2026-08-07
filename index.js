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
          .setColor(#23272A)
          .setTitle('YASAKLANDIN')
          .setDescription(`**${interaction.guild.name}** Sunucusundan yasaklandın.`)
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
        .setColor(#23272A)
        .setDescription(`**${kullanici.tag}** sunucudan yasaklandı.\n**Sebep:** ${sebep}`);

      await interaction.reply({ embeds: [successEmbed] });
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: 'Yasaklama sırasında bir hata oluştu.', ephemeral: true });
    }
  }  if (interaction.commandName === 'unban') {
    const kullaniciId = interaction.options.getString('kullanici_id');

    try {
      await interaction.guild.members.unban(kullaniciId);

      const unbanEmbed = new EmbedBuilder()
        .setColor(0x00FF00)
        .setDescription(`✅ Kullanıcı (ID: ${kullaniciId}) yasağı kaldırıldı.`);

      await interaction.reply({ embeds: [unbanEmbed] });
    } catch (err) {
      console.error(err);
      await interaction.reply({ content: 'Ban kaldırılamadı. ID doğru mu, kullanıcı gerçekten banlı mı kontrol et.', ephemeral: true });
    }
  }
});

client.login(process.env.DISCORD_TOKEN);


