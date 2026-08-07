const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bir kullanıcıyı sunucudan yasaklar')
    .addUserOption(option =>
      option.setName('kullanici')
        .setDescription('Yasaklanacak kullanıcı')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('sebep')
        .setDescription('Yasaklama sebebi')
        .setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .toJSON()
];

const rest = new REST().setToken('MTUzNTI0ODcxMTgxMzE2OTIwMg.G1JyYQ.8d_8TgCnmKemHKGLZaP9Y0l_R5d-YlsQXnKg5w');

(async () => {
  try {
    console.log('Komut yükleniyor...');

    await rest.put(
      Routes.applicationGuildCommands('1535248711813169202', '1535264709798793359'),
      { body: commands }
    );

    console.log('Başarılı! Komut yüklendi.');
  } catch (error) {
    console.error(error);
  }
})();